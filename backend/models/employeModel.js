const pool = require('../db');

const EmployeModel = {
    async getAll(search = '') {
        let query = 'SELECT id, username, telephone, credit, vente_stock, achat_produit, hide_benefit FROM employes';
        let params = [];

        if (search) {
            query += ' WHERE username LIKE ? OR telephone LIKE ?';
            const like = `%${search}%`;
            params = [like, like];
        }

        query += ' ORDER BY username ASC';

        const [rows] = await pool.query(query, params);
        return rows;
    },

    async getById(id) {
        const [rows] = await pool.query('SELECT id, username, telephone, credit, vente_stock, achat_produit, hide_benefit FROM employes WHERE id = ?', [id]);
        return rows[0];
    },

    // Credit Management Functions
    async addCredit(id, amount, description = null, ref_id = null, type = 'vente', connection = null) {
        const db = connection || pool;
        
        // Get current balance
        const [empRows] = await db.query('SELECT credit FROM employes WHERE id = ?', [id]);
        if (empRows.length === 0) return false;

        const currentBalance = Number(empRows[0].credit) || 0;
        const balanceAfter = currentBalance + amount;

        const finalDesc = description || `Crédit ajouté: ${amount} DA. Nouveau solde: ${balanceAfter} DA`;

        await db.query(
            `INSERT INTO employe_credit_history (employe_id, type, amount, description, ref_id, balance_after)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [id, type, amount, finalDesc, ref_id, balanceAfter]
        );

        return true;
    },

    async addVersement(id, amount, description = null, type = 'verssment', connection = null) {
        const db = connection || pool;
        
        // Get current balance
        const [empRows] = await db.query('SELECT credit FROM employes WHERE id = ?', [id]);
        if (empRows.length === 0) return false;

        const currentBalance = Number(empRows[0].credit) || 0;
        const balanceAfter = currentBalance - amount;

        const finalDesc = description || `Versement reçu: ${amount} DA. Reste: ${balanceAfter} DA`;

        const [historyResult] = await db.query(
            `INSERT INTO employe_credit_history (employe_id, type, amount, description, balance_after)
             VALUES (?, ?, ?, ?, ?)`,
            [id, type, -amount, finalDesc, balanceAfter]
        );
        
        // No finance added as per user request: "no finance added"
        // So we don't insert into transactions table here.

        return historyResult.insertId;
    },

    async setCredit(id, amount, description = 'Ajustement de crédit', connection = null) {
        const db = connection || pool;

        const [empRows] = await db.query('SELECT credit FROM employes WHERE id = ?', [id]);
        if (empRows.length === 0) return false;

        const oldCredit = Number(empRows[0].credit) || 0;
        const diff = amount - oldCredit;

        if (diff !== 0) {
            const finalDesc = `${description} (${oldCredit} DA → ${amount} DA)`;
            await db.query(
                `INSERT INTO employe_credit_history (employe_id, type, amount, description, balance_after)
                 VALUES (?, 'ajustement', ?, ?, ?)`,
                [id, diff, finalDesc, amount]
            );
        }

        return true;
    },

    async getHistory(id, startDate = null, endDate = null) {
        let query = 'SELECT * FROM employe_credit_history WHERE employe_id = ?';
        const params = [id];

        if (startDate) {
            query += ' AND date >= ?';
            params.push(startDate);
        }
        if (endDate) {
            query += ' AND date <= ?';
            params.push(endDate + ' 23:59:59');
        }

        query += ' ORDER BY date DESC, id DESC';

        const [rows] = await pool.query(query, params);
        return rows;
    },

    async deleteHistoryRecord(historyId) {
        let connection;
        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [historyRows] = await connection.query(
                'SELECT employe_id, amount FROM employe_credit_history WHERE id = ?',
                [historyId]
            );

            if (historyRows.length === 0) {
                throw new Error('Record not found');
            }

            const { employe_id, amount } = historyRows[0];

            // Rollback balance
            await connection.query(
                'UPDATE employes SET credit = credit - ? WHERE id = ?',
                [amount, employe_id]
            );

            // Delete record
            await connection.query('DELETE FROM employe_credit_history WHERE id = ?', [historyId]);

            // Recalculate to be sure
            await this.recalculateHistory(employe_id, connection);

            await connection.commit();
            return true;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    },

    async recalculateHistory(employeId, connection = null) {
        const db = connection || pool;

        const [rows] = await db.query(
            'SELECT * FROM employe_credit_history WHERE employe_id = ? ORDER BY date ASC, id ASC',
            [employeId]
        );

        let runningBalance = 0;
        for (const row of rows) {
            runningBalance = Math.round((runningBalance + Number(row.amount)) * 100) / 100;
            await db.query(
                'UPDATE employe_credit_history SET balance_after = ? WHERE id = ?',
                [runningBalance, row.id]
            );
        }

        await db.query('UPDATE employes SET credit = ? WHERE id = ?', [runningBalance, employeId]);

        return runningBalance;
    }
};

module.exports = EmployeModel;
