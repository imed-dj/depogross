const db = require('../db');

class CaisseModel {
    static async getAll() {
        const [rows] = await db.execute('SELECT * FROM caisses ORDER BY is_default DESC, nom ASC');
        return rows;
    }

    static async getById(id) {
        const [rows] = await db.execute('SELECT * FROM caisses WHERE id = ?', [id]);
        return rows[0];
    }

    static async create(nom, initialBalance = 0) {
        const [result] = await db.execute(
            'INSERT INTO caisses (nom, balance) VALUES (?, ?)',
            [nom, initialBalance]
        );
        return this.getById(result.insertId);
    }

    static async updateBalance(id, amount, connection = null) {
        const query = 'UPDATE caisses SET balance = balance + ? WHERE id = ?';
        if (connection) {
            await connection.execute(query, [amount, id]);
        } else {
            await db.execute(query, [amount, id]);
        }
    }

    static async setBalance(id, newBalance, connection = null) {
        const query = 'UPDATE caisses SET balance = ? WHERE id = ?';
        if (connection) {
            await connection.execute(query, [newBalance, id]);
        } else {
            await db.execute(query, [newBalance, id]);
        }
    }

    static async delete(id) {
        // Check if it's default
        const caisse = await this.getById(id);
        if (!caisse) throw new Error('Caisse non trouvée');
        if (caisse.is_default) throw new Error('La caisse principale ne peut pas être supprimée');

        // Check if has transfers
        const [transfers] = await db.execute(
            'SELECT id FROM caisse_transfers WHERE from_caisse_id = ? OR to_caisse_id = ? LIMIT 1',
            [id, id]
        );
        if (transfers.length > 0) {
            throw new Error('Impossible de supprimer cette caisse : elle possède un historique de transferts');
        }

        // Check if balance is not 0
        if (parseFloat(caisse.balance) !== 0) {
            throw new Error('Impossible de supprimer une caisse dont le solde n\'est pas à zéro');
        }

        const [result] = await db.execute('DELETE FROM caisses WHERE id = ?', [id]);
        return result.affectedRows > 0;
    }

    static async transfer(fromId, toId, amount, description) {
        let connection;
        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            // 1. Check source caisse balance
            const [fromRows] = await connection.execute('SELECT balance FROM caisses WHERE id = ?', [fromId]);
            if (!fromRows.length) throw new Error('Caisse source non trouvée');
            
            // Note: We allow negative balance if the user wants, but maybe show warning in UX.
            // For now, just proceed.

            // 2. Update balances
            await connection.execute('UPDATE caisses SET balance = balance - ? WHERE id = ?', [amount, fromId]);
            await connection.execute('UPDATE caisses SET balance = balance + ? WHERE id = ?', [amount, toId]);

            // 3. Record transfer
            await connection.execute(
                'INSERT INTO caisse_transfers (from_caisse_id, to_caisse_id, amount, description) VALUES (?, ?, ?, ?)',
                [fromId, toId, amount, description]
            );

            await connection.commit();
            return true;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    }

    static async getTransferHistory(filters = {}) {
        const { startDate, endDate, fromCaisseId, toCaisseId } = filters;
        const page = parseInt(filters.page) || 1;
        const perPage = parseInt(filters.per_page) || 50;
        const offset = (page - 1) * perPage;

        let whereClause = 'WHERE 1=1';
        const params = [];

        if (startDate) {
            whereClause += ' AND t.date >= ?';
            params.push(startDate);
        }
        if (endDate) {
            whereClause += ' AND t.date <= ?';
            params.push(endDate + ' 23:59:59');
        }
        if (fromCaisseId) {
            whereClause += ' AND t.from_caisse_id = ?';
            params.push(fromCaisseId);
        }
        if (toCaisseId) {
            whereClause += ' AND t.to_caisse_id = ?';
            params.push(toCaisseId);
        }

        // Get total count for pagination
        const countQuery = `SELECT COUNT(*) as total FROM caisse_transfers t ${whereClause}`;
        const [countRows] = await db.execute(countQuery, params);
        const total = countRows[0].total;

        // Get paginated data
        const dataQuery = `
            SELECT t.*, f.nom as from_nom, tn.nom as to_nom
            FROM caisse_transfers t
            JOIN caisses f ON t.from_caisse_id = f.id
            JOIN caisses tn ON t.to_caisse_id = tn.id
            ${whereClause}
            ORDER BY t.date DESC
            LIMIT ? OFFSET ?
        `;
        
        const [rows] = await db.execute(dataQuery, [...params, perPage, offset]);
        
        return {
            results: rows,
            total,
            page,
            per_page: perPage,
            total_pages: Math.ceil(total / perPage)
        };
    }
    
    static async deleteTransfer(transferId) {
        let connection;
        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            // 1. Get transfer details
            const [transRows] = await connection.execute('SELECT * FROM caisse_transfers WHERE id = ?', [transferId]);
            if (!transRows.length) throw new Error('Transfert non trouvé');
            const trans = transRows[0];

            // 2. Reverse balances
            await connection.execute('UPDATE caisses SET balance = balance + ? WHERE id = ?', [trans.amount, trans.from_caisse_id]);
            await connection.execute('UPDATE caisses SET balance = balance - ? WHERE id = ?', [trans.amount, trans.to_caisse_id]);

            // 3. Delete transfer
            await connection.execute('DELETE FROM caisse_transfers WHERE id = ?', [transferId]);

            await connection.commit();
            return true;
        } catch (err) {
            if (connection) await connection.rollback();
            throw err;
        } finally {
            if (connection) connection.release();
        }
    }
}

module.exports = CaisseModel;
