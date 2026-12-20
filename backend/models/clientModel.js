const pool = require('../db');

const ClientModel = {
    async getAll(search = '') {
        let query = 'SELECT * FROM clients';
        let params = [];

        if (search) {
            query += ' WHERE nom LIKE ? OR telephone LIKE ?';
            const like = `%${search}%`;
            params = [like, like];
        }

        query += ' ORDER BY nom ASC'; // Order by name for better UX

        const [rows] = await pool.query(query, params);
        return rows;
    },

    async getById(id) {
        const [rows] = await pool.query('SELECT * FROM clients WHERE id = ?', [id]);
        return rows[0];
    },

    async create({ nom, telephone, credit = 0.00 }) {
        // We set credit = 0 initially because the trigger on client_credit_history will add the initial amount
        const [result] = await pool.query(
            'INSERT INTO clients (nom, telephone, credit) VALUES (?, ?, 0)',
            [nom, telephone]
        );
        const clientId = result.insertId;

        // Add initial credit to history if it's not zerox
        if (parseFloat(credit) !== 0) {
            await pool.query(
                `INSERT INTO client_credit_history (client_id, type, amount, description, balance_after)
                 VALUES (?, 'ajustement', ?, ?, ?)`,
                [clientId, credit, 'Crédit initial', credit]
            );
        }

        return { id: clientId, nom, telephone, credit };
    },

    async update(id, data) {
        const { nom, telephone, credit } = data;
        
        let connection;
        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            // Get old credit for adjustment log
            const [oldRows] = await connection.query('SELECT credit FROM clients WHERE id = ?', [id]);
            const oldCredit = oldRows[0]?.credit || 0;

            // Only update nom and telephone directly. Credit is handled by the trigger if it changed.
            const [result] = await connection.query(
                'UPDATE clients SET nom = ?, telephone = ? WHERE id = ?',
                [nom, telephone, id]
            );

            if (parseFloat(credit) !== parseFloat(oldCredit)) {
                const diff = parseFloat(credit) - parseFloat(oldCredit);
                await connection.query(
                    `INSERT INTO client_credit_history (client_id, type, amount, description, balance_after)
                     VALUES (?, 'ajustement', ?, ?, ?)`,
                    [id, diff, `Modification manuelle (${oldCredit} -> ${credit})`, credit]
                );
                // Sync history balances handled by trigger
            }

            await connection.commit();
            return result.affectedRows > 0;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    },

    async delete(id) {
        const [result] = await pool.query('DELETE FROM clients WHERE id = ?', [id]);
        return result.affectedRows > 0;
    },

    // Credit Management Functions
    async addCredit(id, amount, description = null, ref_id = null) {
        let connection;
        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            // No manual update needed, trigger trg_client_credit_fast handles it
            const [clientRows] = await connection.query('SELECT credit FROM clients WHERE id = ?', [id]);
            const currentBalance = clientRows[0]?.credit || 0;
            const balanceAfter = currentBalance + amount; 

            const finalDesc = description || `Crédit ajouté: ${amount} DA. Nouveau solde: ${balanceAfter} DA`;

            await connection.query(
                `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id, balance_after)
                 VALUES (?, 'vente', ?, ?, ?, ?)`,
                [id, amount, finalDesc, ref_id, balanceAfter]
            );

            // ⚡ Recalculate history now handled by trigger

            await connection.commit();
            return true;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    },

    async deductCredit(id, amount, description = null, ref_id = null) {
        let connection;
        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            // No manual update needed, trigger handles it
            const [clientRows] = await connection.query('SELECT credit FROM clients WHERE id = ?', [id]);
            const currentBalance = clientRows[0]?.credit || 0;
            const balanceAfter = Math.max(0, currentBalance - amount);

            const finalDesc = description || `Versement reçu: ${amount} DA. Reste: ${balanceAfter} DA`;

            const [historyResult] = await connection.query(
                `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id, balance_after)
                 VALUES (?, 'verssment', ?, ?, ?, ?)`,
                [id, -amount, finalDesc, ref_id, balanceAfter]
            );
            const historyId = historyResult.insertId;

            // 3. Record in transactions table (Encaissement)
            if (amount > 0) {
                await connection.query(
                    `INSERT INTO transactions (amount, description, type, category, date, caisse_id)
                     VALUES (?, ?, 'encaissement', 'Ventes', NOW(), 1)`,
                    [amount, `Versement Client #${historyId}`]
                );
            }

            // ⚡ Recalculate history now handled by trigger

            await connection.commit();
            return true;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    },

    async setCredit(id, amount, description = 'Ajustement de crédit') {
        let connection;
        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [clientRows] = await connection.query('SELECT credit FROM clients WHERE id = ?', [id]);
            const oldCredit = clientRows[0]?.credit || 0;
            const diff = amount - oldCredit;

            if (diff !== 0) {
                // No manual UPDATE clients. Inserting history will trigger the update.
                const finalDesc = `${description} (${oldCredit} DA → ${amount} DA)`;
                await connection.query(
                    `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id, balance_after)
                     VALUES (?, 'ajustement', ?, ?, ?, ?)`,
                    [id, diff, finalDesc, null, amount]
                );
            }

            // ⚡ Recalculate history now handled by trigger

            await connection.commit();
            return true;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    },

    async addVersement(id, amount, description = null, ref_id = null) {
        return this.deductCredit(id, amount, description, ref_id);
    },

    async addCreditHistory(clientId, type, amount, description, ref_id = null, connection = null) {
        const db = connection || pool;

        // Get current balance
        const [clientRows] = await db.query('SELECT credit FROM clients WHERE id = ?', [clientId]);
        const balanceAfter = clientRows[0]?.credit || 0;

        await db.query(
            `INSERT INTO client_credit_history (client_id, type, amount, description, ref_id, balance_after)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [clientId, type, amount, description, ref_id, balanceAfter]
        );
    },

    async getClientWithCreditHistory(id, startDate = null, endDate = null) {
        const [clientRows] = await pool.query('SELECT * FROM clients WHERE id = ?', [id]);
        const client = clientRows[0];

        if (!client) return null;

        let query = 'SELECT * FROM client_credit_history WHERE client_id = ?';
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

        const [historyRows] = await pool.query(query, params);

        return {
            ...client,
            credit_history: historyRows
        };
    },

    // Get clients with high credit (for monitoring)
    async getClientsWithHighCredit(threshold = 1000) {
        const [rows] = await pool.query(
            'SELECT * FROM clients WHERE credit > ? ORDER BY credit DESC',
            [threshold]
        );
        return rows;
    },

    // Get total credit amount across all clients
    async getTotalCredit() {
        const [rows] = await pool.query('SELECT SUM(credit) as total_credit FROM clients');
        return rows[0].total_credit || 0;
    },

    async deleteCreditHistory(historyId) {
        let connection;
        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            // 1. Get the history record details
            const [historyRows] = await connection.query(
                'SELECT client_id, amount FROM client_credit_history WHERE id = ?',
                [historyId]
            );

            if (historyRows.length === 0) {
                throw new Error('History record not found');
            }

            const { client_id, amount } = historyRows[0];

            // 2. Rollback client balance
            // If we delete a payment (amount < 0 for clients in some contexts, but let's check addVersement)
            // In addVersement: calls deductCredit which adds history with -amount.
            // So if amount was -500 (payment), minus -500 becomes +500 (balance goes back up). Correct.
            // If amount was 1000 (sale), minus 1000 becomes balance goes down. Correct.
            await connection.query(
                'UPDATE clients SET credit = credit - ? WHERE id = ?',
                [amount, client_id]
            );

            // 2b. Delete corresponding transaction in finance
            await connection.query(
                'DELETE FROM transactions WHERE description = ?',
                [`Versement Client #${historyId}`]
            );

            // 3. Delete the history record
            await connection.query('DELETE FROM client_credit_history WHERE id = ?', [historyId]);

            // ⚡ 4. Recalculate history to keep balances consistent and sync main credit
            await this.recalculateHistory(client_id, connection);

            await connection.commit();
            return true;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    },



    // Recalculate all balances for a client's history
    async recalculateHistory(clientId, connection = null) {
        const db = connection || pool;

        // 1. Get all history in chronological order
        const [rows] = await db.query(
            'SELECT * FROM client_credit_history WHERE client_id = ? ORDER BY date ASC, id ASC',
            [clientId]
        );

        // 2. Recalculate everything
        let runningBalance = 0;
        for (const row of rows) {
            runningBalance = Math.round((runningBalance + Number(row.amount)) * 100) / 100;
            await db.query(
                'UPDATE client_credit_history SET balance_after = ? WHERE id = ?',
                [runningBalance, row.id]
            );
        }

        // 3. Update main credit to match the latest balance
        await db.query('UPDATE clients SET credit = ? WHERE id = ?', [runningBalance, clientId]);

        return runningBalance;
    }
};

module.exports = ClientModel;