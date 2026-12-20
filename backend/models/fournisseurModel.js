// models/fournisseurModel.js

// Get all suppliers
exports.getAllFournisseurs = async () => {
    const [rows] = await global.db.query('SELECT * FROM fournisseurs ORDER BY nom');
    return rows;
};

// Get supplier by ID
exports.getFournisseurById = async (id) => {
    const [rows] = await global.db.query('SELECT * FROM fournisseurs WHERE id = ?', [id]);
    return rows[0] || null;
};

// Create supplier
exports.createFournisseur = async ({ nom, telephone, adresse, email, credit, notes }) => {
    const [result] = await global.db.query(`
        INSERT INTO fournisseurs (nom, telephone, adresse, email, credit, notes)
        VALUES (?, ?, ?, ?, 0, ?)
    `, [nom, telephone, adresse, email, notes]);
    const fournisseurId = result.insertId;

    // Add initial credit to history if it's not zero
    if (parseFloat(credit) !== 0) {
        await global.db.query(
            `INSERT INTO fournisseur_credit_history (fournisseur_id, type, amount, description, balance_after)
             VALUES (?, 'ajustement', ?, ?, ?)`,
            [fournisseurId, credit, 'Crédit initial', credit]
        );
    }

    return fournisseurId;
};

// Update supplier
exports.updateFournisseur = async (id, data) => {
    let connection;
    try {
        connection = await global.db.getConnection();
        await connection.beginTransaction();

        // Get old credit
        const [oldRows] = await connection.query('SELECT credit FROM fournisseurs WHERE id = ?', [id]);
        const oldCredit = oldRows[0]?.credit || 0;

        const [result] = await connection.query(`
            UPDATE fournisseurs
            SET nom = ?, telephone = ?, adresse = ?, email = ?, notes = ?
            WHERE id = ?
        `, [data.nom, data.telephone, data.adresse, data.email, data.notes, id]);

        if (parseFloat(data.credit) !== parseFloat(oldCredit)) {
            const diff = parseFloat(data.credit) - parseFloat(oldCredit);
            await connection.query(
                `INSERT INTO fournisseur_credit_history (fournisseur_id, type, amount, description, balance_after)
                 VALUES (?, 'ajustement', ?, ?, ?)`,
                [id, diff, `Modification manuelle (${oldCredit} -> ${data.credit})`, data.credit]
            );
            // Recalculate to sync history
            await exports.recalculateFournisseurHistory(id, connection);
        }

        await connection.commit();
        return result.affectedRows > 0;
    } catch (err) {
        if (connection) await connection.rollback();
        throw err;
    } finally {
        if (connection) connection.release();
    }
};

// Delete supplier
exports.deleteFournisseur = async (id) => {
    const [result] = await global.db.query('DELETE FROM fournisseurs WHERE id = ?', [id]);
    return result.affectedRows > 0;
};

// Get supplier credit
exports.getFournisseurCredit = async (id) => {
    const [rows] = await global.db.query(
        'SELECT credit FROM fournisseurs WHERE id = ?',
        [id]
    );
    return rows[0] ? rows[0].credit : null;
};

// Update supplier credit
exports.updateFournisseurCredit = async (id, newCredit, type = 'ajustement', amount = 0, description = 'Mise à jour crédit', ref_id = null) => {
    let connection;
    try {
        connection = await global.db.getConnection();
        await connection.beginTransaction();

        // No manual update needed, trigger handles it
        const historyId = await exports.addCreditHistory(id, type, amount, description, ref_id, connection, null);

        // 3. Record in transactions table (Décaissement)
        if (type === 'versement' && amount < 0) {
            await connection.query(
                `INSERT INTO transactions (amount, description, type, category, date, caisse_id)
                 VALUES (?, ?, 'décaissement', 'Achats', NOW(), 1)`,
                [Math.abs(amount), `Versement Fournisseur #${historyId}`]
            );
        }

        // ⚡ Recalculate history to ensure total consistency
        await exports.recalculateFournisseurHistory(id, connection);

        await connection.commit();
        return true;
    } catch (err) {
        console.error(`❌ Error updating credit for supplier ${id}:`, err);
        if (connection) await connection.rollback();
        throw err;
    } finally {
        if (connection) connection.release();
    }
};

exports.addVersement = async (id, amount, description = 'Paiement fournisseur', ref_id = null) => {
    const currentCredit = await exports.getFournisseurCredit(id);
    const newCredit = (currentCredit || 0) - amount;
    return exports.updateFournisseurCredit(id, newCredit, 'versement', -amount, description, ref_id);
};

exports.addCreditHistory = async (fournisseurId, type, amount, description, ref_id = null, connection = null, balanceAfter = null) => {
    const db = connection || global.db;

    let finalBalance = balanceAfter;
    if (finalBalance === null) {
        const [rows] = await db.query('SELECT credit FROM fournisseurs WHERE id = ?', [fournisseurId]);
        finalBalance = rows[0]?.credit || 0;
    }

    try {
        const [result] = await db.query(
            `INSERT INTO fournisseur_credit_history (fournisseur_id, type, amount, description, ref_id, balance_after)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [fournisseurId, type, amount, description, ref_id, finalBalance]
        );
        console.log(`✅ Credit history added for supplier ${fournisseurId}`);
        return result.insertId;
    } catch (err) {
        console.error("❌ Error in addCreditHistory:", err);
        throw err;
    }
};

exports.getFournisseurWithCreditHistory = async (id, startDate = null, endDate = null) => {
    const fournisseur = await exports.getFournisseurById(id);
    if (!fournisseur) return null;

    let query = 'SELECT * FROM fournisseur_credit_history WHERE fournisseur_id = ?';
    const params = [id];

    if (startDate) {
        query += ' AND date >= ?';
        params.push(startDate);
    }
    if (endDate) {
        query += ' AND date <= ?';
        params.push(endDate + ' 23:59:59');
    }

    query += ' ORDER BY date DESC';

    const [historyRows] = await global.db.query(query, params);

    return {
        ...fournisseur,
        credit_history: historyRows
    };
};

// Recalculate all balances for a supplier's history
exports.recalculateFournisseurHistory = async (fournisseurId, connection = null) => {
    const db = connection || global.db;

    // 1. Get all history in chronological order
    const [rows] = await db.query(
        'SELECT * FROM fournisseur_credit_history WHERE fournisseur_id = ? ORDER BY date ASC, id ASC',
        [fournisseurId]
    );

    // 2. Recalculate everything
    let runningBalance = 0;
    for (const row of rows) {
        runningBalance = Math.round((runningBalance + Number(row.amount)) * 100) / 100;
        await db.query(
            'UPDATE fournisseur_credit_history SET balance_after = ? WHERE id = ?',
            [runningBalance, row.id]
        );
    }

    // 3. Update main credit to match the latest balance
    await db.query('UPDATE fournisseurs SET credit = ? WHERE id = ?', [runningBalance, fournisseurId]);

    return runningBalance;
};

// Delete a credit history entry
exports.deleteCreditHistoryEntry = async (entryId) => {
    let connection;
    try {
        connection = await global.db.getConnection();
        await connection.beginTransaction();

        // 1. Get entry details
        const [rows] = await connection.query('SELECT * FROM fournisseur_credit_history WHERE id = ?', [entryId]);
        if (!rows.length) throw new Error('Entry not found');
        const entry = rows[0];

        // 2b. Delete corresponding transaction in finance
        await connection.query(
            'DELETE FROM transactions WHERE description = ?',
            [`Versement Fournisseur #${entryId}`]
        );

        // 3. Delete the history record
        await connection.query('DELETE FROM fournisseur_credit_history WHERE id = ?', [entryId]);

        // 3. Recalculate everything for this supplier
        await exports.recalculateFournisseurHistory(entry.fournisseur_id, connection);

        await connection.commit();
        return true;
    } catch (err) {
        if (connection) await connection.rollback();
        throw err;
    } finally {
        if (connection) connection.release();
    }
};
