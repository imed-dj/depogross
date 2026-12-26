// achatService.js
const db = require('../db'); // shared pool
const { addCreditHistory, recalculateFournisseurHistory } = require('./fournisseurModel');

// -------------------- Helpers --------------------
function formatDateForFrontend(date) {
    if (!date) return null;
    if (typeof date === 'string' && date.match(/^\d{4}-\d{2}-\d{2}$/)) return date;
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    return d.toISOString().split('T')[0];
}

// -------------------- UPDATE STOCK --------------------
// -------------------- UPDATE STOCK --------------------
async function updateStock(connection, produit_id, quantite, quantiteConstantine = 0, quantiteSntp = 0) {
    const [stockRows] = await connection.query('SELECT id FROM stocks WHERE produit_id = ?', [produit_id]);

    if (stockRows.length === 0) {
        await connection.query(
            'INSERT INTO stocks (produit_id, total_quantite, quantite_constantine, quantite_sntp) VALUES (?, ?, ?, ?)',
            [produit_id, quantite, quantiteConstantine, quantiteSntp]
        );
    } else {
        await connection.query(
            'UPDATE stocks SET total_quantite = total_quantite + ?, quantite_constantine = quantite_constantine + ?, quantite_sntp = quantite_sntp + ? WHERE id = ?',
            [quantite, quantiteConstantine, quantiteSntp, stockRows[0].id]
        );
    }
}

// -------------------- CREATE ACHAT --------------------
exports.createAchat = async ({ date_achat, etat_paiement, montant_paye, fournisseur_id, prix_total, items = [] }) => {
    if (!fournisseur_id) throw new Error('Fournisseur ID is required');

    const purchaseData = {
        date_achat: date_achat ? (new Date(date_achat).toDateString() === new Date().toDateString() ? new Date() : date_achat) : new Date(),
        etat_paiement: etat_paiement || 'non payé',
        montant_paye: montant_paye || 0,
        fournisseur_id,
        prix_total: prix_total || 0
    };

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Insert achat
        const [result] = await connection.query(`
                    INSERT INTO achats (date_achat, etat_paiement, montant_paye, fournisseur_id, prix_total)
                    VALUES (?, ?, ?, ?, ?)`,
            [
                purchaseData.date_achat,
                purchaseData.etat_paiement,
                purchaseData.montant_paye,
                purchaseData.fournisseur_id,
                purchaseData.prix_total
            ]
        );
        const achatId = result.insertId;

        // 2. Handle items atomically
        for (const item of items) {
            const produit_id = parseInt(item.produit_id);
            const hasSplit = item.quantite_constantine !== undefined || item.quantite_sntp !== undefined;
            const quantiteConstantine = hasSplit ? (parseFloat(item.quantite_constantine) || 0) : (parseInt(item.quantite_totale || item.quantite) || 0);
            const quantiteSntp = hasSplit ? (parseFloat(item.quantite_sntp) || 0) : 0;
            const quantite = hasSplit ? (quantiteConstantine + quantiteSntp) : (parseInt(item.quantite_totale || item.quantite) || 0);
            const prixUnitaire = parseFloat(item.prix_achat || item.prix_unitaire) || 0;
            const prixTotalItem = quantite * prixUnitaire;

            await updateStock(connection, produit_id, quantite, quantiteConstantine, quantiteSntp);

            // Insert item
            await connection.query(
                `INSERT INTO achat_items (achat_id, produit_id, prix_unitaire_achat, quantite_totale, quantite_constantine, quantite_sntp, prix_total)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [achatId, produit_id, prixUnitaire, quantite, quantiteConstantine, quantiteSntp, prixTotalItem]
            );
        }

        // 3. Update fournisseur.credit (Handled entirely by history trigger)
        const creditDiff = (purchaseData.prix_total - purchaseData.montant_paye);

        // 3b. Log history
        if (creditDiff !== 0) {
            const historyDesc = `Achat #${achatId} - Total: ${purchaseData.prix_total} DA, Versé: ${purchaseData.montant_paye} DA. Dette ajoutée: ${creditDiff} DA`;

            await addCreditHistory(
                purchaseData.fournisseur_id,
                'achat',
                creditDiff,
                historyDesc,
                achatId,
                connection,
                null // balanceAfter will be handled by trigger
            );
            // No more recalculateFournisseurHistory loop!
        }

        // 4. Insert transaction (décaissement - Achats)
        const decaissement = purchaseData.etat_paiement === 'non payé' ? 0 : purchaseData.montant_paye;
        if (decaissement > 0) {
            await connection.query(
                `INSERT INTO transactions (amount, description, type, category, date, caisse_id)
                 VALUES (?, ?, 'décaissement', 'Achats', ?, ?)`,
                [decaissement, `Achat #${achatId}`, purchaseData.date_achat, 1]
            );
        }

        await connection.commit();
        return achatId;
    } catch (err) {
        if (connection) await connection.rollback();
        console.error('Database error (createAchat):', err);
        throw err;
    } finally {
        if (connection) connection.release();
    }
};

// -------------------- ADD ACHAT ITEM --------------------
exports.addAchatItem = async (itemData) => {
    let { achat_id, produit_id, quantite_totale, prix_total, _connection } = itemData;

    if (achat_id == null || produit_id == null) {
        throw new Error(`Invalid achat item data: achat_id=${achat_id}, produit_id=${produit_id}`);
    }

    let connection = _connection;
    let shouldRelease = false;

    try {
        if (!connection) {
            connection = await db.getConnection();
            await connection.beginTransaction();
            shouldRelease = true;
        }

        // ✅ 1. Get product prix_achat
        const [prodRows] = await connection.query(
            `SELECT prix_achat FROM produits WHERE id = ?`,
            [produit_id]
        );
        if (!prodRows.length) throw new Error(`Produit avec id=${produit_id} introuvable`);
        const prixUnitaire = prodRows[0].prix_achat;

        // ✅ 2. Fallback pour quantite_totale

        // ✅ 3. Calcul du prix_total (si pas fourni ou = 0)
        if (prix_total == null || prix_total <= 0) {
            prix_total = prixUnitaire * (quantite_totale || 0);
        }

        const prixUnitaireCalculated = (quantite_totale > 0) ? (prix_total / quantite_totale) : prixUnitaire;

        // 4. Insérer l'achat_item
        const [itemResult] = await connection.query(
            `INSERT INTO achat_items (achat_id, produit_id, prix_unitaire_achat, quantite_totale, prix_total)
             VALUES (?, ?, ?, ?, ?)`,
            [achat_id, produit_id, prixUnitaireCalculated, quantite_totale, prix_total]
        );
        const achat_item_id = itemResult.insertId;

        // NOTE: Stock update is now handled by trg_achat_sync_stock trigger

        if (shouldRelease) {
            await connection.commit();
        }
        return achat_item_id;

    } catch (err) {
        if (connection && shouldRelease) await connection.rollback();
        console.error('❌ Error adding achat item:', err);
        throw new Error('Failed to add achat item');
    } finally {
        if (connection && shouldRelease) connection.release();
    }
};

// -------------------- UPDATE ACHAT --------------------
exports.updateAchat = async (id, { date_achat, etat_paiement, montant_paye, fournisseur_id, prix_total, items = [] }) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Load old achat
        const [oldRows] = await connection.query('SELECT * FROM achats WHERE id = ?', [id]);
        if (!oldRows.length) throw new Error('Achat not found');
        const oldAchat = oldRows[0];



        // 3. Delete old items
        // NOTE: Stock rollback is handled by trg_achat_items_delete trigger
        await connection.query('DELETE FROM achat_items WHERE achat_id = ?', [id]);

        // 4. Use the new values
        fournisseur_id = fournisseur_id || oldAchat.fournisseur_id;
        montant_paye = Number(montant_paye ?? oldAchat.montant_paye) || 0;
        prix_total = Number(prix_total) || 0;
        date_achat = date_achat || oldAchat.date_achat;
        etat_paiement = etat_paiement || oldAchat.etat_paiement;

        // 5. Update achat with the new prix_total
        await connection.query(
            `UPDATE achats
             SET date_achat = ?, etat_paiement = ?, montant_paye = ?, fournisseur_id = ?, prix_total = ?
             WHERE id = ?`,
            [date_achat, etat_paiement, montant_paye, fournisseur_id, prix_total, id]
        );

        // 2. Rollback fournisseur credit
        if (oldAchat.fournisseur_id) {
            // 2b. Delete history
            await connection.query(
                "DELETE FROM fournisseur_credit_history WHERE ref_id = ? AND type = 'achat' AND fournisseur_id = ?",
                [id, oldAchat.fournisseur_id]
            );
        }

        // Insert new history
        const newCreditDiff = prix_total - montant_paye;
        if (fournisseur_id && newCreditDiff !== 0) {
            const historyDesc = `Achat #${id} - Total: ${prix_total} DA, Versé: ${montant_paye} DA. Dette ajoutée: ${newCreditDiff} DA${fournisseur_id === oldAchat.fournisseur_id ? ' (Modifié)' : ''}`;
            await addCreditHistory(fournisseur_id, 'achat', newCreditDiff, historyDesc, id, connection);
        }

        // Recalculate for involved suppliers
        if (oldAchat.fournisseur_id) await recalculateFournisseurHistory(oldAchat.fournisseur_id, connection);
        if (fournisseur_id && fournisseur_id !== oldAchat.fournisseur_id) {
            await recalculateFournisseurHistory(fournisseur_id, connection);
        }

        // 7. Re-insert new items using the current transaction
        for (const item of items) {
            await exports.addAchatItem({
                achat_id: id,
                produit_id: item.produit_id,
                quantite_totale: Number(item.quantite_totale) || 0,
                prix_total: Number(item.prix_total) || 0,
                _connection: connection // pass connection to avoid nested transactions
            });
        }

        // 8. Update transaction
        const decaissement = etat_paiement === 'non payé' ? 0 : montant_paye;
        const [trans] = await connection.query(
            `SELECT id FROM transactions WHERE category = 'Achats' AND description = ?`,
            [`Achat #${id}`]
        );

        if (trans.length > 0) {
            if (decaissement > 0) {
                await connection.query(
                    `UPDATE transactions SET amount = ?, date = ?, caisse_id = ? WHERE id = ?`,
                    [decaissement, date_achat, 1, trans[0].id]
                );
            } else {
                await connection.query(`DELETE FROM transactions WHERE id = ?`, [trans[0].id]);
            }
        } else if (decaissement > 0) {
            await connection.query(
                `INSERT INTO transactions (amount, description, type, category, date, caisse_id)
                 VALUES (?, ?, 'décaissement', 'Achats', ?, ?)`,
                [decaissement, `Achat #${id}`, date_achat, 1]
            );
        }

        await connection.commit();
        return true;
    } catch (err) {
        if (connection) await connection.rollback();
        console.error('❌ Error updating achat:', err);
        throw new Error('Failed to update achat');
    } finally {
        if (connection) connection.release();
    }
};

// -------------------- DELETE ACHAT --------------------
exports.deleteAchat = async (id) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Load achat details
        const [achatRows] = await connection.query('SELECT * FROM achats WHERE id = ?', [id]);
        if (!achatRows.length) throw new Error('Achat not found');
        const achat = achatRows[0];

        // 2. Rollback fournisseur credit (Handled by history deletion & recalculation)
        // No manual update needed here

        // 3. Delete achat items
        // NOTE: Stock rollback is handled by trg_achat_items_delete trigger
        await connection.query('DELETE FROM achat_items WHERE achat_id = ?', [id]);

        // 5. Delete associated transaction (safe - may not exist if already deleted)
        try {
            await connection.query(
                `DELETE FROM transactions WHERE category = 'Achats' AND description = ?`,
                [`Achat #${id}`]
            );
        } catch (txErr) {
            console.warn(`⚠️ Could not delete transaction for Achat #${id}:`, txErr.message);
        }

        // 6. Delete related credit history (Achat and its corrections)
        try {
            await connection.query(
                `DELETE FROM fournisseur_credit_history WHERE ref_id = ? AND (type = 'achat' OR type = 'ajustement')`,
                [id]
            );
        } catch (histErr) {
            console.warn(`⚠️ Could not delete credit history for Achat #${id}:`, histErr.message);
        }

        // 6b. Recalculate remaining history to keep balance_after consistent
        if (achat.fournisseur_id) {
            await recalculateFournisseurHistory(achat.fournisseur_id, connection);
        }

        // 7. Delete the achat
        await connection.query('DELETE FROM achats WHERE id = ?', [id]);

        await connection.commit();
        return true;
    } catch (err) {
        if (connection) await connection.rollback();
        console.error('❌ Error deleting achat:', err);
        throw new Error('Failed to delete achat');
    } finally {
        if (connection) connection.release();
    }
};

// -------------------- RESTE DU CODE (inchangé) --------------------
exports.deleteAchatItems = async (achat_id) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [items] = await connection.query('SELECT * FROM achat_items WHERE achat_id = ?', [achat_id]);

        for (const item of items) {
            // Trigger trg_achat_items_delete handles stock
            await connection.query('DELETE FROM achat_items WHERE id = ?', [item.id]);
        }

        await connection.commit();
    } catch (err) {
        if (connection) await connection.rollback();
        console.error('Error deleting achat items:', err);
        throw new Error('Failed to delete achat items');
    } finally {
        if (connection) connection.release();
    }
};
// -------------------- GET ALL ACHATS (optimized, limit 1000) --------------------
exports.getAllAchats = async (filters = {}) => {
    const {
        etat_paiement,
        search,
        fournisseur_id,
        date_from,
        date_to,
        prix_min,
        prix_max,
        limit = 50,      // Add limit
        offset = 0       // Add offset
    } = filters;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (etat_paiement) {
        whereClause += ' AND a.etat_paiement = ?';
        params.push(etat_paiement);
    }

    if (search) {
        whereClause += ' AND (f.nom LIKE ? OR a.numero LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
    }

    if (fournisseur_id) {
        whereClause += ' AND a.fournisseur_id = ?';
        params.push(fournisseur_id);
    }

    if (date_from) {
        whereClause += ' AND a.date_achat >= ?';
        params.push(date_from);
    }

    if (date_to) {
        whereClause += ' AND a.date_achat <= ?';
        params.push(date_to);
    }

    if (prix_min !== null) {
        whereClause += ' AND a.prix_total >= ?';
        params.push(prix_min);
    }

    if (prix_max !== null) {
        whereClause += ' AND a.prix_total <= ?';
        params.push(prix_max);
    }

    // Add pagination parameters
    params.push(parseInt(limit), parseInt(offset));

    const [achats] = await db.query(`
        SELECT
            a.*,
            f.nom AS fournisseur_nom,
            f.telephone AS fournisseur_telephone,
            f.adresse AS fournisseur_adresse,
            f.id AS fournisseur_id
        FROM achats a
        JOIN fournisseurs f ON a.fournisseur_id = f.id
        ${whereClause}
        ORDER BY a.date_achat DESC
        LIMIT ? OFFSET ?
    `, params);

    // Get total count for pagination
    const [countResult] = await db.query(`
        SELECT COUNT(*) as total
        FROM achats a
        JOIN fournisseurs f ON a.fournisseur_id = f.id
        ${whereClause}
    `, params.slice(0, -2)); // Remove limit and offset for count query

    return {
        achats,
        total: countResult[0].total,
        hasMore: (offset + achats.length) < countResult[0].total
    };
};

exports.getAchatById = async (id) => {
    const [achatRows] = await db.query(`SELECT * FROM achats WHERE id = ?`, [id]);
    if (!achatRows.length) return null;

    const achat = achatRows[0];
    achat.date_achat = formatDateForFrontend(achat.date_achat);

    const [itemRows] = await db.query(
        `SELECT ai.id, ai.achat_id, ai.produit_id, ai.quantite_totale, ai.prix_total,
                p.nom AS produit_nom, p.prix_achat, p.prix_vente
         FROM achat_items ai
         LEFT JOIN produits p ON ai.produit_id = p.id
         WHERE ai.achat_id = ?`,
        [id]
    );

    for (const item of itemRows) {
        item.tailles = [];
    }

    return { achat, items: itemRows };
};