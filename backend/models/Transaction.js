const db = require('../db');

class Transaction {
  static async findAll(options = {}) {
    const {
      page = 1,
      limit = 10,
      type,
      category,
      minAmount,
      maxAmount,
      startDate,
      endDate
    } = options;

    let query = `
      SELECT id, amount, description, type, category, date, receipt, photo, caisse_id
      FROM transactions
      WHERE 1=1
    `;
    let countQuery = `SELECT COUNT(*) as total FROM transactions WHERE 1=1`;
    const params = [];

    if (type) {
      query += ` AND type = ?`;
      countQuery += ` AND type = ?`;
      params.push(type);
    }

    if (category) {
      query += ` AND category = ?`;
      countQuery += ` AND category = ?`;
      params.push(category);
    }

    if (minAmount) {
      query += ` AND amount >= ?`;
      countQuery += ` AND amount >= ?`;
      params.push(parseFloat(minAmount));
    }

    if (maxAmount) {
      query += ` AND amount <= ?`;
      countQuery += ` AND amount <= ?`;
      params.push(parseFloat(maxAmount));
    }

    if (startDate) {
      query += ` AND DATE(date) >= ?`;
      countQuery += ` AND DATE(date) >= ?`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND DATE(date) <= ?`;
      countQuery += ` AND DATE(date) <= ?`;
      params.push(endDate);
    }

    query += ` ORDER BY date DESC, id DESC`;

    const offset = (page - 1) * limit;
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    try {
      const [transactions] = await db.query(query, params);
      const countParams = params.slice(0, params.length - 2);
      const [countResult] = await db.query(countQuery, countParams);

      const total = countResult[0].total;
      const totalPages = Math.ceil(total / limit);

      return {
        transactions,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalItems: total,
          itemsPerPage: parseInt(limit),
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      };
    } catch (error) {
      console.error('❌ Erreur SQL:', error);
      throw new Error(`Erreur lors de la récupération des transactions: ${error.message}`);
    }
  }

  static async findById(id) {
    const [rows] = await db.execute('SELECT * FROM transactions WHERE id = ?', [id]);
    return rows[0];
  }

  static async create({ amount, description, type, category, date, receipt = null, photo = null, caisse_id = 1 }) {
    const targetCaisseId = parseInt(caisse_id) || 1;
    const numAmount = parseFloat(amount) || 0;
    const [result] = await db.execute(
        `INSERT INTO transactions (amount, description, type, category, date, receipt, photo, caisse_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [numAmount, description, type, category, date, receipt, photo, targetCaisseId]
    );

    // Sync caisse balance
    if (type === 'encaissement' || type === 'entree') {
      await db.execute('UPDATE caisses SET balance = balance + ? WHERE id = ?', [numAmount, targetCaisseId]);
    } else if (type === 'décaissement' || type === 'decaissement' || type === 'sortie' || type === 'expense') {
      await db.execute('UPDATE caisses SET balance = balance - ? WHERE id = ?', [numAmount, targetCaisseId]);
    }

    return this.findById(result.insertId);
  }

  static async update(id, { amount, description, type, category, date, receipt = null, caisse_id = 1 }) {
    await db.execute(
        `UPDATE transactions
       SET amount = ?, description = ?, type = ?, category = ?, date = ?, receipt = ?, caisse_id = ?
       WHERE id = ?`,
        [parseFloat(amount), description, type, category, date, receipt, caisse_id || 1, id]
    );
    return this.findById(id);
  }

  static async delete(id) {
    const existing = await this.findById(id);
    if (!existing) return false;

    const [result] = await db.execute('DELETE FROM transactions WHERE id = ?', [id]);
    if (result.affectedRows > 0) {
      const targetCaisseId = parseInt(existing.caisse_id) || 1;
      const numAmount = parseFloat(existing.amount) || 0;
      if (existing.type === 'encaissement' || existing.type === 'entree') {
        await db.execute('UPDATE caisses SET balance = balance - ? WHERE id = ?', [numAmount, targetCaisseId]);
      } else if (existing.type === 'décaissement' || existing.type === 'decaissement' || existing.type === 'sortie' || existing.type === 'expense') {
        await db.execute('UPDATE caisses SET balance = balance + ? WHERE id = ?', [numAmount, targetCaisseId]);
      }
    }
    return result.affectedRows > 0;
  }

  static async getStats(filters = {}) {
    const { type, category, minAmount, maxAmount, startDate, endDate } = filters;

    let query = `
      SELECT type, COUNT(*) as count, SUM(amount) as total
      FROM transactions
      WHERE 1=1
    `;
    const params = [];

    if (type) { query += ` AND type = ?`; params.push(type); }
    if (category) { query += ` AND category = ?`; params.push(category); }
    if (minAmount) { query += ` AND amount >= ?`; params.push(parseFloat(minAmount)); }
    if (maxAmount) { query += ` AND amount <= ?`; params.push(parseFloat(maxAmount)); }
    if (startDate) { query += ` AND DATE(date) >= ?`; params.push(startDate); }
    if (endDate) { query += ` AND DATE(date) <= ?`; params.push(endDate); }

    query += ` GROUP BY type`;
    const [rows] = await db.execute(query, params);
    return rows;
  }
}

module.exports = Transaction;
