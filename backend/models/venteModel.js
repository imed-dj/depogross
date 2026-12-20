// venteService.js
const db = require('../db'); // shared pool
const ClientModel = require('./clientModel');
const EmployeModel = require('./employeModel');
const { invalidateProductCache } = require('./produitModel');

// -------------------- Helpers --------------------
function parseSmartDate(dateInput) {
    if (!dateInput) return new Date();

    // If it's already a Date object, return it
    if (dateInput instanceof Date) return dateInput;

    // If it's a string matching YYYY-MM-DD exactly
    if (typeof dateInput === 'string' && dateInput.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const todayStr = new Date().toISOString().split('T')[0];
        if (dateInput === todayStr) {
            // It's today, use current time
            return new Date();
        } else {
            // It's a different day, use the start of that day
            return new Date(dateInput + 'T00:00:00');
        }
    }

    // Otherwise try to parse as-is (might be an ISO string)
    const d = new Date(dateInput);
    return isNaN(d.getTime()) ? new Date() : d;
}

function formatDateForFrontend(date) {
    if (!date) return null;
    // If it's already just a date string, keep it (backward compatibility for bad data if any)
    if (typeof date === 'string' && date.match(/^\d{4}-\d{2}-\d{2}$/)) return date;
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    // Return full ISO string to preserve time info
    return d.toISOString();
}

// -------------------- CREATE VENTE --------------------
exports.createVente = async ({ date_vente, client_id, user_id, prix_total, type, versement = 0, reste = 0, credit_used = 0, status = 'en_attente', description = null, items = [] }) => {
    const venteData = {
        date_vente: parseSmartDate(date_vente),
        client_id: client_id || null,
        user_id: user_id || null,
        prix_total: prix_total || 0,
        type: type || 'cash',
        versement: versement || 0,
        reste: reste || 0,
        credit_used: credit_used || 0,
        status: status || 'en_attente',
        description: description || null
    };

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1️⃣ Insert vente
        const [result] = await connection.query(
            `INSERT INTO ventes (date_vente, client_id, user_id, prix_total, type, versement, credit_used, status, description)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                venteData.date_vente,
                venteData.client_id || null,
                venteData.user_id,
                venteData.prix_total,
                venteData.type,
                venteData.versement,
                venteData.credit_used || 0,
                venteData.status || 'en_attente',
                venteData.description
            ]
        );
        const venteId = result.insertId;

        // 2️⃣ Handle items atomically
        for (const item of items) {
            const { produit_id, quantite, prix_unitaire } = item;

            // Validate stock (Still needed for clear error messages)
            const [[stockRecord]] = await connection.query('SELECT total_quantite FROM stocks WHERE produit_id = ?', [produit_id]);
            const available = stockRecord ? (Number(stockRecord.total_quantite) || 0) : 0;

            if (quantite > available) {
                const [[prodInfo]] = await connection.query('SELECT nom FROM produits WHERE id = ?', [produit_id]);
                const prodName = prodInfo ? prodInfo.nom : `ID: ${produit_id}`;
                throw new Error(`Stock insuffisant pour "${prodName}". Demandé: ${quantite}, Disponible: ${available}`);
            }

            // NOTE: Stock deduction is now handled by trg_vente_sync_stock trigger on vente_items INSERT

            // Get last purchase price (Now a simple lookup on produits table)
            const [[prodData]] = await connection.query('SELECT last_prix_achat FROM produits WHERE id = ?', [produit_id]);
            const currentPrixAchat = Number(prodData?.last_prix_achat) || 0;

            // Insert item (prix_total and benefice are now generated PERSISTENT columns)
            await connection.query(
                `INSERT INTO vente_items (vente_id, produit_id, quantite, prix_unitaire, prix_achat)
                 VALUES (?, ?, ?, ?, ?)`,
                [venteId, produit_id, quantite, prix_unitaire, currentPrixAchat]
            );
        }

        // 2.5️⃣ Update employee credit (Vendeur credit)
        if (venteData.user_id && venteData.status === 'valide') {
            const versementAmount = Number(venteData.type === 'cash' ? venteData.prix_total : venteData.versement) || 0;
            if (versementAmount > 0) {
                // Check if user_id belongs to an employee
                const [empRows] = await connection.query('SELECT id FROM employes WHERE id = ?', [venteData.user_id]);
                if (empRows.length > 0) {
                    await EmployeModel.addCredit(venteData.user_id, versementAmount, `Vente #${venteId}`, venteId, 'vente', connection);
                }
            }
        }

        // 3️⃣ Update client credit (History insert triggers main credit update)
        if (venteData.client_id && venteData.status === 'valide') {
            if (venteData.type === 'credit' && venteData.reste > 0) {
                const description = `Vente #${venteId} - Total: ${venteData.prix_total} DA, Versement: ${venteData.versement} DA. Crédit ajouté: ${venteData.reste} DA`;

                await connection.query(
                    `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id)
                     VALUES (?, 'vente', ?, ?, ?)`,
                    [venteData.client_id, venteData.reste, description, venteId]
                );
                // Trigger trg_client_credit_fast handles balance_after and main credit update
            }
        }

        // 4️⃣ Transaction automation
        // Handled by trg_vente_auto_transaction_insert or trg_vente_auto_transaction triggers

        await connection.commit();
        invalidateProductCache();
        return venteId;
    } catch (err) {
        if (connection) await connection.rollback();
        console.error('❌ Database error (createVente):', err);
        throw err; // Preserve original error for cleaner message
    } finally {
        if (connection) connection.release();
    }
};
// -------------------- ADD VENTE ITEM --------------------
exports.addVenteItem = async (itemData) => {
    let { vente_id, produit_id, quantite, prix_total, _connection } = itemData;
    vente_id = vente_id?.id || vente_id;
    if (!vente_id || !produit_id) throw new Error('Invalid vente item data');

    let connection;
    try {
        connection = _connection || await db.getConnection();
        if (!_connection) await connection.beginTransaction();

        let prixUnitaire = itemData.prix_unitaire;
        if (prixUnitaire === undefined || prixUnitaire === null || prixUnitaire === '') {
            const [[prod]] = await connection.query(`SELECT prix_vente FROM produits WHERE id = ?`, [produit_id]);
            if (!prod) throw new Error(`Produit introuvable: id=${produit_id}`);
            prixUnitaire = prod.prix_vente;
        } else {
            prixUnitaire = Number(prixUnitaire);
        }

        quantite = Number(quantite) || 0;

        // ⚠️ Check if stock exists
        const [[stockRecord]] = await connection.query('SELECT total_quantite FROM stocks WHERE produit_id = ?', [produit_id]);

        // ✅ STOCK VALIDATION
        if (stockRecord) {
            const available = Number(stockRecord.total_quantite) || 0;
            if (quantite > available) {
                const err = new Error(`Stock insuffisant. Demandé: ${quantite}, Disponible: ${available}`);
                err.code = 'INSUFFICIENT_STOCK';
                throw err;
            }
        }

        // NOTE: Stock deduction is now handled by trigger


        // Get last purchase price
        const [[prodData]] = await connection.query('SELECT last_prix_achat FROM produits WHERE id = ?', [produit_id]);
        const currentPrixAchat = Number(prodData?.last_prix_achat) || 0;

        const [itemResult] = await connection.execute(
            `INSERT INTO vente_items (vente_id, produit_id, quantite, prix_unitaire, prix_achat)
             VALUES (?, ?, ?, ?, ?)`,
            [vente_id, produit_id, quantite, prixUnitaire, currentPrixAchat]
        );
        const vente_item_id = itemResult.insertId;


        if (!_connection) await connection.commit();
        return vente_item_id;

    } catch (err) {
        if (connection && !_connection) await connection.rollback();
        console.error('❌ Error adding vente item:', err);
        throw new Error('Failed to add vente item: ' + err.message);
    } finally {
        if (connection && !_connection) connection.release();
    }
};

// -------------------- UPDATE STOCK --------------------
async function updateStock(connection, produit_id, quantite, isVente = false) {
    const q = Number(quantite) || 0;
    const delta = isVente ? -q : q;

    await connection.query(
        'UPDATE stocks SET total_quantite = total_quantite + ? WHERE produit_id = ?',
        [delta, produit_id]
    );
}


// -------------------- INTERNAL HELPERS --------------------
async function _rollbackVenteEffects(connection, id) {
    // 1️⃣ Fetch vente
    const [[vente]] = await connection.query('SELECT * FROM ventes WHERE id = ?', [id]);
    if (!vente) return null;

    // 2️⃣ Fetch items and rollback Stock
    const [items] = await connection.query(`
        SELECT vi.*, p.nom as produit_nom 
        FROM vente_items vi 
        LEFT JOIN produits p ON vi.produit_id = p.id 
        WHERE vi.vente_id = ?`, [id]);

    for (const item of items) {
        // NOTE: Stock restoration is now handled by trg_vente_items_delete trigger
        await connection.query('DELETE FROM vente_items WHERE id = ?', [item.id]);
    }

    // 3️⃣ Rollback Client Credit
    if (vente.client_id) {
        await connection.query(
            'DELETE FROM client_credit_history WHERE client_id = ? AND ref_id = ?',
            [vente.client_id, id]
        );
        // Trigger trg_client_credit_fast handles balance sync
    }

    // 3.5️⃣ Rollback Employe Credit
    if (vente.user_id) {
        await connection.query(
            'DELETE FROM employe_credit_history WHERE employe_id = ? AND ref_id = ?',
            [vente.user_id, id]
        );
    }

    // 4️⃣ Delete transactions
    await connection.query('DELETE FROM transactions WHERE category = "Ventes" AND description = ?', [`Vente #${id}`]);

    return { vente, items };
}

// -------------------- UPDATE VENTE --------------------
exports.updateVente = async (id, { date_vente, client_id, prix_total, type, versement = 0, reste = 0, credit_used = 0, description = null, items = [] }) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1️⃣ Rollback old state
        const oldData = await _rollbackVenteEffects(connection, id);
        const oldVente = oldData?.vente;
        const oldItems = oldData?.items || [];

        // 2️⃣ Delete old items
        await connection.query('DELETE FROM vente_items WHERE vente_id = ?', [id]);

        // 3️⃣ Update vente row
        const smartDate = parseSmartDate(date_vente);
        await connection.query(
            `UPDATE ventes 
             SET date_vente = ?, client_id = ?, prix_total = ?, type = ?, versement = ?, credit_used = ?, description = ?
             WHERE id = ?`,
            [smartDate, client_id, prix_total, type, versement, credit_used, description, id]
        );

        // 4️⃣ Re-apply new items and stock
        if (Array.isArray(items)) {
            for (const item of items) {
                await exports.addVenteItem({
                    vente_id: id,
                    produit_id: item.produit_id,
                    quantite: item.quantite,
                    prix_unitaire: item.prix_unitaire,
                    _connection: connection
                });

                // Fetch product name for history description
                const [[p]] = await connection.query('SELECT nom FROM produits WHERE id = ?', [item.produit_id]);
                item.produit_nom = p?.nom || `Produit#${item.produit_id}`;
            }
        }

        // 5️⃣ Re-apply financial side effects (ONLY if status is valide)
        const [[updatedVente]] = await connection.query('SELECT status FROM ventes WHERE id = ?', [id]);

        if (updatedVente && updatedVente.status === 'valide') {
            // Apply Client Credit
            if (client_id) {
                if (type === 'credit' && reste > 0) {
                    const now = new Date().toLocaleString('fr-FR');
                    const historyDesc = `Mise à jour Vente #${id} le ${now}.\n` +
                        `Total: ${prix_total} DA, Vers: ${versement} DA.\nCrédit ajouté: ${reste} DA`;

                    await connection.query(
                        `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id)
                         VALUES (?, 'vente', ?, ?, ?)`,
                        [client_id, reste, historyDesc, id]
                    );
                }
                // Trigger trg_client_credit_fast handles consistency
            }

            // 5b️⃣ Recreate the Transaction for Ventes
            // Since we deleted the old transaction during rollback, and the trigger ONLY handles status
            // transitions (en_attente -> valide), we MUST manually recreate the transaction if it stays valide.
            const amt = type === 'cash' ? prix_total : versement;
            if (amt > 0) {
                await connection.query(
                    `INSERT INTO transactions (amount, description, type, category, date, caisse_id)
                     VALUES (?, ?, 'encaissement', 'Ventes', ?, 1)`,
                    [amt, `Vente #${id}`, smartDate || new Date()]
                );
            }
        }

        // 5c️⃣ Re-apply employee credit (Vendeur credit)
        if (updatedVente && updatedVente.status === 'valide') {
            const versementAmount = Number(type === 'cash' ? prix_total : versement) || 0;
            if (versementAmount > 0) {
                const [[currentVente]] = await connection.query('SELECT user_id FROM ventes WHERE id = ?', [id]);
                if (currentVente && currentVente.user_id) {
                    const [empCheck] = await connection.query('SELECT id FROM employes WHERE id = ?', [currentVente.user_id]);
                    if (empCheck.length > 0) {
                        await EmployeModel.addCredit(currentVente.user_id, versementAmount, `Mise à jour Vente #${id}`, id, 'vente', connection);
                    }
                }
            }
        }

        // 6️⃣ Recalculate credit history to ensure absolute consistency after update
        if (oldVente && oldVente.client_id) {
            await ClientModel.recalculateHistory(oldVente.client_id, connection);
        }
        if (client_id && (!oldVente || oldVente.client_id !== client_id)) {
            await ClientModel.recalculateHistory(client_id, connection);
        }

        await connection.commit();
        invalidateProductCache(); // refresh stock on frontend
        return true;
    } catch (err) {
        if (connection) await connection.rollback();
        console.error('❌ Error updating vente:', err);
        throw new Error('Failed to update vente: ' + err.message);
    } finally {
        if (connection) connection.release();
    }
};

// -------------------- DELETE VENTE --------------------
exports.deleteVente = async (id) => {
    let connection;
    try {
        console.log(`[DELETE VENTE] Starting deletion process for vente #${id}`);
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1️⃣ Fetch vente details
        const [[vente]] = await connection.query('SELECT * FROM ventes WHERE id = ?', [id]);
        if (!vente) {
            console.error(`[DELETE VENTE] Vente #${id} not found in DB`);
            throw new Error(`Vente #${id} introuvable`);
        }
        console.log(`[DELETE VENTE] Found vente: status=${vente.status}, client_id=${vente.client_id}`);

        // 🎯 SaaS Logic Verification:
        if (vente.status === 'supprime') {
            console.log(`[DELETE VENTE] Vente #${id} is already marked as supprime. Doing nothing.`);
            await connection.rollback();
            return true;
        }

        // 2️⃣ Rollback Stock
        console.log(`[DELETE VENTE] Rolling back stock for vente #${id}`);
        const [items] = await connection.query('SELECT produit_id, quantite FROM vente_items WHERE vente_id = ?', [id]);
        for (const item of items) {
            await connection.query(
                'UPDATE stocks SET total_quantite = total_quantite + ? WHERE produit_id = ?',
                [item.quantite, item.produit_id]
            );
        }
        // NOTE: Stock restoration is handled by trg_vente_items_delete trigger when vente_items are deleted below.

        // 3️⃣ Rollback Financials
        if (vente.status === 'valide') {
            console.log(`[DELETE VENTE] Status is valide. Rolling back transactions and credit.`);
            await connection.query('DELETE FROM transactions WHERE description = ? AND category = "Ventes"', [`Vente #${id}`]);

            if (vente.client_id) {
                console.log(`[DELETE VENTE] Recalculating credit history for client ${vente.client_id}`);
                await connection.query('DELETE FROM client_credit_history WHERE ref_id = ? AND (type = "vente" OR type = "verssment")', [id]);
                await ClientModel.recalculateHistory(vente.client_id, connection);
            }

            // Employee Credit Rollback
            if (vente.user_id) {
                const [empCheck] = await connection.query('SELECT id FROM employes WHERE id = ?', [vente.user_id]);
                if (empCheck.length > 0) {
                    await connection.query('DELETE FROM employe_credit_history WHERE ref_id = ? AND type = "vente"', [id]);
                    await EmployeModel.recalculateHistory(vente.user_id, connection);
                }
            }
        }

        // 4️⃣ Mark as deleted & Clear items
        console.log(`[DELETE VENTE] Marking vente #${id} as supprime and deleting items in DB.`);
        await connection.query('UPDATE ventes SET status = "supprime" WHERE id = ?', [id]);
        await connection.query('DELETE FROM vente_items WHERE vente_id = ?', [id]);

        await connection.commit();
        console.log(`[DELETE VENTE] Commit successful for vente #${id}`);
        invalidateProductCache();
        return true;
    } catch (err) {
        if (connection) await connection.rollback();
        console.error(`[DELETE VENTE] ❌ Error during deletion of vente #${id}:`, err);
        throw err;
    } finally {
        if (connection) connection.release();
    }
};

// -------------------- GET VENTE BY ID --------------------
exports.getVenteById = async (id) => {
    try {
        const [[vente]] = await db.query(
            `SELECT v.*, c.nom AS client_nom, 
                    COALESCE(e.username, u.username, 'Inconnu') AS vendeur,
                    COALESCE(e.telephone, '') AS vendeur_telephone
             FROM ventes v
             LEFT JOIN clients c ON v.client_id = c.id
             LEFT JOIN employes e ON v.user_id = e.id
             LEFT JOIN users u ON v.user_id = u.id
             WHERE v.id = ?`,
            [id]
        );

        if (!vente) return null;

        // Ensure date is formatted correctly for frontend
        vente.date_vente = formatDateForFrontend(vente.date_vente);

        const [items] = await db.query(
            `SELECT vi.*, p.nom AS produit_nom
             FROM vente_items vi
             LEFT JOIN produits p ON vi.produit_id = p.id
             WHERE vi.vente_id = ?`,
            [id]
        );

        return { vente, items };
    } catch (err) {
        console.error('❌ Database error (getVenteById):', err);
        throw err;
    }
};

// -------------------- GET ALL VENTES --------------------
exports.getAllVentes = async ({
    page = 1,
    pageSize = 20,
    search,
    client_id,
    user_id,
    date_from,
    date_to,
    periodDays,
    prix_min,
    prix_max,
    type,
    status,
    getStats = false // New parameter to optionally return stats
}) => {
    const params = [];
    const where = [];

    // Default to excluding 'supprime' unless specifically requested
    if (!status) {
        where.push('v.status != "supprime"');
    } else {
        where.push('v.status = ?');
        params.push(status);
    }

    if (user_id) {
        where.push('v.user_id = ?');
        params.push(user_id);
    }

    if (search) {
        where.push('(c.nom LIKE ? OR v.id LIKE ?)');
        const s = `%${search}%`;
        params.push(s, s);
    }

    if (client_id) {
        where.push('v.client_id = ?');
        params.push(client_id);
    }

    if (periodDays) {
        where.push('v.date_vente >= DATE_SUB(CURDATE(), INTERVAL ? DAY)');
        params.push(periodDays);
    }

    if (date_from) {
        where.push('v.date_vente >= ?');
        params.push(date_from);
    }

    if (date_to) {
        where.push('v.date_vente <= ?');
        params.push(date_to);
    }

    if (prix_min != null && prix_min !== '') {
        where.push('v.prix_total >= ?');
        params.push(prix_min);
    }

    if (prix_max != null && prix_max !== '') {
        where.push('v.prix_total <= ?');
        params.push(prix_max);
    }

    if (type) {
        where.push('v.type = ?');
        params.push(type);
    }

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const parsedLimit = parseInt(pageSize, 10);
    const limit = Number.isNaN(parsedLimit) ? 20 : Math.max(0, parsedLimit);
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const offset = (parsedPage - 1) * limit;

    // 1. Fetch Sales List (Join clients only when filtering/searching on client)
    const [rows] = await db.query(
        `SELECT 
            v.id, v.date_vente, v.prix_total, v.type, v.status, v.versement,
            v.client_id, v.user_id, v.description
        FROM ventes v
        ${client_id || search ? 'LEFT JOIN clients c ON v.client_id = c.id' : ''}
        ${whereClause}
        ORDER BY v.date_vente DESC, v.id DESC
        LIMIT ? OFFSET ?
        `,
        [...params, limit, offset]
    );

    // ✅ Parallel Name Mapping (Much faster than Joins)
    const [clientRows] = await db.query("SELECT id, nom FROM clients");
    const [userRows] = await db.query("SELECT id, username FROM employes UNION SELECT id, username FROM users");

    const clientMap = Object.fromEntries(clientRows.map(c => [c.id, c.nom]));
    const userMap = Object.fromEntries(userRows.map(u => [u.id, u.username]));

    const enrichedRows = rows.map(v => ({
        ...v,
        client_nom: clientMap[v.client_id] || '',
        vendeur: userMap[v.user_id] || 'Inconnu',
        benefice: 0 // Removed per-row profit for speed
    }));

    // 2. Fetch total count
    let totalCount = 0;
    const hasFilters = search || client_id || user_id || date_from || date_to || periodDays || prix_min || prix_max || type;

    if (!hasFilters) {
        // ✅ OPTIMIZATION: Get total count from live stats table
        let countQuery = `SELECT SUM(count_sales) as total FROM ventes_stats_live`;
        const countParams = [];
        if (status) {
            countQuery += " WHERE status = ?";
            countParams.push(status);
        } else {
            countQuery += " WHERE status != 'supprime'";
        }
        const [liveCountRows] = await db.query(countQuery, countParams);
        totalCount = liveCountRows[0].total || 0;
    } else {
        // Fallback to dynamic count for filtered results
        const [countRows] = await db.query(
            `
            SELECT COUNT(*) AS total
            FROM ventes v
            ${client_id || search ? 'LEFT JOIN clients c ON v.client_id = c.id' : ''}
            ${whereClause}
            `,
            params
        );
        totalCount = countRows[0].total;
    }

    // 3. Fetch Aggregate Stats (only if requested)
    let stats = null;
    if (getStats === 'true' || getStats === true) {
        if (!hasFilters) {
            // ✅ OPTIMIZATION: Use live stats table for maximum speed when no filters
            let statsQuery = `
                SELECT 
                    SUM(count_sales) as totalSales,
                    SUM(total_revenue) as totalRevenue,
                    SUM(cash_payments) as cashSales,
                    (SUM(total_revenue) - SUM(cash_payments)) as creditSales,
                    SUM(total_benefice) as totalProfit
                FROM ventes_stats_live
            `;
            const statsParams = [];

            if (status) {
                statsQuery += " WHERE status = ?";
                statsParams.push(status);
            } else {
                statsQuery += " WHERE status != 'supprime'";
            }

            const [liveRows] = await db.query(statsQuery, statsParams);
            stats = liveRows[0];
        } else {
            // ⚠️ Fallback: Dynamic statistics calculation when filters are active
            // Optimized: Split into two queries to avoid massive derived tables and duplicate counting.
            
            // Query 1: Base Sales Stats
            const [salesStats] = await db.query(`
                SELECT 
                    COUNT(v.id) as totalSales,
                    COALESCE(SUM(v.prix_total), 0) as totalRevenue,
                    COALESCE(SUM(CASE WHEN v.type = 'cash' THEN v.prix_total ELSE v.versement END), 0) as cashSales
                FROM ventes v
                ${client_id || search ? 'LEFT JOIN clients c ON v.client_id = c.id' : ''}
                ${whereClause}
            `, params);

            // Query 2: Profit Calculation
            const [profitStats] = await db.query(`
                SELECT COALESCE(SUM(vi.benefice), 0) as totalProfit
                FROM vente_items vi
                JOIN ventes v ON vi.vente_id = v.id
                ${client_id || search ? 'LEFT JOIN clients c ON v.client_id = c.id' : ''}
                ${whereClause}
            `, params);

            const rev = Number(salesStats[0].totalRevenue);
            const cash = Number(salesStats[0].cashSales);

            stats = {
                totalSales: salesStats[0].totalSales,
                totalRevenue: rev,
                cashSales: cash,
                creditSales: rev - cash,
                totalProfit: profitStats[0].totalProfit
            };
        }
    }

    return {
        data: enrichedRows,
        pagination: {
            page: parseInt(page),
            pageSize: limit,
            total: totalCount,
            totalPages: limit > 0 ? Math.ceil(totalCount / limit) : 1
        },
        stats
    };
};

// -------------------- VALIDATE VENTE --------------------
exports.validateVente = async (id, connectionOverride = null) => {
    let connection = connectionOverride;
    const shouldRelease = !connectionOverride;

    try {
        if (!connection) {
            connection = await db.getConnection();
            await connection.beginTransaction();
        }

        // 1️⃣ Fetch vente details
        const [[vente]] = await connection.query('SELECT * FROM ventes WHERE id = ?', [id]);
        if (!vente) throw new Error(`Vente #${id} introuvable`);
        if (vente.status === 'valide') return true; // Already validated

        // 2️⃣ Update status to 'valide'
        await connection.query('UPDATE ventes SET status = "valide" WHERE id = ?', [id]);

        // 3️⃣ Apply Financial Effects (Client Credit)
        if (vente.client_id) {
            let creditChanged = false;
            if (vente.type === 'credit' && vente.reste > 0) {
                const description = `Validation Vente #${id} - Total: ${vente.prix_total} DA, Versement: ${vente.versement} DA. Crédit ajouté: ${vente.reste} DA`;
                await connection.query(
                    `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id)
                     VALUES (?, 'vente', ?, ?, ?)`,
                    [vente.client_id, vente.reste, description, id]
                );
                creditChanged = true;
            }

            if (vente.credit_used > 0) {
                const description = `Validation Vente #${id} - Total: ${vente.prix_total} DA. Crédit utilisé: ${vente.credit_used} DA`;
                await connection.query(
                    `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id)
                     VALUES (?, 'verssment', ?, ?, ?)`,
                    [vente.client_id, -vente.credit_used, description, id]
                );
                creditChanged = true;
            }

            if (creditChanged) {
                await ClientModel.recalculateHistory(vente.client_id, connection);
            }
        }

        // 3.5️⃣ Apply Financial Effects (Employe Credit)
        if (vente.user_id) {
            const versementAmount = Number(vente.type === 'cash' ? vente.prix_total : vente.versement) || 0;
            if (versementAmount > 0) {
                const [empRows] = await connection.query('SELECT id FROM employes WHERE id = ?', [vente.user_id]);
                if (empRows.length > 0) {
                    await EmployeModel.addCredit(vente.user_id, versementAmount, `Validation Vente #${id}`, id, 'vente', connection);
                }
            }
        }

        // NOTE: Transaction automation is handled by trg_vente_auto_transaction trigger
        if (!connectionOverride) await connection.commit();
        return true;
    } catch (err) {
        if (connection && !connectionOverride) await connection.rollback();
        console.error('❌ Error validating vente:', err);
        throw err;
    } finally {
        if (connection && shouldRelease) connection.release();
    }
};

// -------------------- CANCEL VENTE (Retour Stock) --------------------
exports.cancelVente = async (id, connectionOverride = null) => {
    let connection = connectionOverride;
    const shouldRelease = !connectionOverride;

    try {
        if (!connection) {
            connection = await db.getConnection();
            await connection.beginTransaction();
        }

        // 1️⃣ Fetch items to rollback stock
        const [items] = await connection.query('SELECT produit_id, quantite FROM vente_items WHERE vente_id = ?', [id]);

        for (const item of items) {
            await connection.query(
                'UPDATE stocks SET total_quantite = total_quantite + ? WHERE produit_id = ?',
                [item.quantite, item.produit_id]
            );
        }

        // 2️⃣ Update status to 'supprime'
        await connection.query('UPDATE ventes SET status = "supprime" WHERE id = ?', [id]);

        if (!connectionOverride) await connection.commit();
        invalidateProductCache();
        return true;
    } catch (err) {
        if (connection && !connectionOverride) await connection.rollback();
        console.error('❌ Error cancelling vente:', err);
        throw err;
    } finally {
        if (connection && shouldRelease) connection.release();
    }
};

// -------------------- BULK PROCESS VENTES --------------------
exports.bulkProcessVentes = async (actions) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        for (const { id, action } of actions) {
            if (action === 'validate') {
                await exports.validateVente(id, connection);
            } else if (action === 'cancel') {
                await exports.cancelVente(id, connection);
            }
        }

        await connection.commit();
        invalidateProductCache();
        return true;
    } catch (err) {
        if (connection) await connection.rollback();
        throw err;
    } finally {
        if (connection) connection.release();
    }
};


// -------------------- GET ITEMS SOLD BY DATE RANGE --------------------
exports.getItemsSoldByDate = async (startDate, endDate) => {
    // Validate dates loosely
    let sql = `
        SELECT
            p.id AS produit_id,
            p.nom AS produit_nom,
            SUM(vi.quantite) AS total_quantite,
            SUM(vi.prix_total) AS total_prix,
            COUNT(DISTINCT v.id) AS nombre_ventes
        FROM vente_items vi
                 INNER JOIN ventes v ON vi.vente_id = v.id
                 INNER JOIN produits p ON vi.produit_id = p.id
        WHERE v.status != 'supprime'
    `;

    const params = [];

    if (startDate && endDate) {
        sql += ` AND DATE(v.date_vente) >= ? AND DATE(v.date_vente) <= ?`;
        params.push(startDate, endDate);
    } else if (startDate) {
        sql += ` AND DATE(v.date_vente) = ?`;
        params.push(startDate);
    }

    sql += `
        GROUP BY p.id, p.nom
        HAVING total_quantite > 0
        ORDER BY total_quantite DESC
    `;

    const [rows] = await db.query(sql, params);
    return rows;
};

// -------------------- GET ITEMS SOLD DETAILS --------------------
exports.getItemsSoldDetails = async (productId, startDate, endDate) => {
    let sql = `
        SELECT
            v.id AS vente_id,
            v.date_vente,
            vi.quantite,
            vi.prix_unitaire,
            vi.prix_total,
            COALESCE(e.username, u.username, 'Inconnu') AS vendeur
        FROM vente_items vi
        INNER JOIN ventes v ON vi.vente_id = v.id
        LEFT JOIN employes e ON v.user_id = e.id
        LEFT JOIN users u ON v.user_id = u.id
        WHERE vi.produit_id = ? AND v.status != 'supprime'
    `;

    const params = [productId];

    if (startDate && endDate) {
        sql += ` AND DATE(v.date_vente) >= ? AND DATE(v.date_vente) <= ?`;
        params.push(startDate, endDate);
    } else if (startDate) {
        sql += ` AND DATE(v.date_vente) = ?`;
        params.push(startDate);
    }

    sql += ` ORDER BY v.date_vente DESC`;

    const [rows] = await db.query(sql, params);
    return rows;
};
// -------------------- GET VENTE BENEFICE --------------------
exports.getVenteBenefice = async (vente_id) => {
    try {
        const [results] = await db.query(
            `SELECT 
                vi.vente_id,
                SUM(vi.benefice) as benefice_brut,
                SUM(vi.prix_total) as chiffre_affaire,
                SUM(vi.prix_achat * vi.quantite) as cout_achat_total
             FROM vente_items vi
             WHERE vi.vente_id = ?
             GROUP BY vi.vente_id`,
            [vente_id]
        );

        if (results.length === 0) {
            return {
                benefice_brut: 0,
                chiffre_affaire: 0,
                cout_achat_total: 0
            };
        }

        return results[0];
    } catch (err) {
        console.error('❌ Error calculating benefice:', err);
        throw new Error('Failed to calculate benefice');
    }
};

// -------------------- GET BENEFICE BY DATE RANGE --------------------
exports.getBeneficeByDate = async (date_from, date_to = null) => {
    try {
        let whereClause = 'WHERE v.date_vente >= ?';
        const params = [date_from];

        if (date_to) {
            whereClause += ' AND v.date_vente <= ?';
            params.push(date_to);
        }

        const [results] = await db.query(
            `SELECT 
                DATE(v.date_vente) as date,
                COUNT(DISTINCT v.id) as nombre_ventes,
                SUM(vi.prix_total) as chiffre_affaire,
                SUM(vi.prix_achat * vi.quantite) as cout_achat_total,
                SUM(vi.benefice) as benefice_brut
             FROM ventes v
             INNER JOIN vente_items vi ON v.id = vi.vente_id
             ${whereClause}
             GROUP BY DATE(v.date_vente)
             ORDER BY date DESC`,
            params
        );

        return results;
    } catch (err) {
        console.error('❌ Error calculating benefice by date:', err);
        throw new Error('Failed to calculate benefice by date');
    }
};

// -------------------- BULK PROFITS --------------------
exports.getBulkProfits = async (venteIds) => {
    if (!venteIds || venteIds.length === 0) return {};

    const [rows] = await db.query(
        `SELECT vente_id, SUM(benefice) as total_benefice
         FROM vente_items
         WHERE vente_id IN (?)
         GROUP BY vente_id`,
        [venteIds]
    );

    const profitMap = {};
    rows.forEach(r => {
        profitMap[r.vente_id] = r.total_benefice;
    });
    return profitMap;
};