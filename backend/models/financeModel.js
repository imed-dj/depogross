const pool = require('../db');

const TYPES = Object.freeze(['encaissement', 'décaissement']);
const CATEGORIES = Object.freeze([
  'Achats', 'Ventes', 'Entretien', 'Salaires', 'Loyer', 'Factures', 'Autres',
  'Entrée stock', 'Sortie stock', 'Ajustement', 'Retour client', 'Retour fournisseur',
  'Transfert stock', 'Perte/Casse', 'Inventaire'
]);

// --- Utils ----------------------------------------------------
function assertEnum(value, allowed, label) {
  if (value == null) return;
  if (!allowed.includes(value))
    throw new Error(`"${label}" must be one of: ${allowed.join(', ')}`);
}

function num(n, label) {
  if (n == null) return null;
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0)
    throw new Error(`"${label}" must be a number >= 0`);
  return v;
}

function validatePageParams(page, pageSize) {
  const pageNum = Math.max(1, parseInt(page) || 1);
  const size = Math.min(Math.max(1, parseInt(pageSize) || 50), 100); // Max 100 per page
  return { page: pageNum, pageSize: size };
}

// --- Core Model -----------------------------------------------
async function createTransaction(tx) {
  assertEnum(tx.type, TYPES, 'type');
  assertEnum(tx.category, CATEGORIES, 'category');
  const amount = num(tx.amount, 'amount');
  if (!tx.date) throw new Error(`"date" is required (YYYY-MM-DD HH:MM:SS)`);

  const sql = `
    INSERT INTO transactions
      (amount, description, type, category, date, receipt, photo)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    amount,
    tx.description ?? null,
    tx.type,
    tx.category,
    tx.date,
    tx.receipt ?? null,
    tx.photo ?? null
  ];

  const [result] = await pool.execute(sql, params);
  return { id: result.insertId };
}

async function getTransactionById(id) {
  const [rows] = await pool.execute(
      `SELECT * FROM transactions WHERE id = ? LIMIT 1`,
      [id]
  );
  return rows[0] || null;
}

async function getTransactions(filters = {}, page = 1, pageSize = 50) {
  const { page: currentPage, pageSize: limit } = validatePageParams(page, pageSize);
  const offset = (currentPage - 1) * limit;

  let whereClause = `WHERE 1=1`;
  const params = [];
  const countParams = [];

  // Build WHERE clause for filters
  if (filters.type) {
    assertEnum(filters.type, TYPES, 'type');
    whereClause += ` AND type = ?`;
    params.push(filters.type);
    countParams.push(filters.type);
  }
  if (filters.category) {
    assertEnum(filters.category, CATEGORIES, 'category');
    whereClause += ` AND category = ?`;
    params.push(filters.category);
    countParams.push(filters.category);
  }
  if (filters.minAmount != null) {
    whereClause += ` AND amount >= ?`;
    params.push(num(filters.minAmount, 'minAmount'));
    countParams.push(num(filters.minAmount, 'minAmount'));
  }
  if (filters.maxAmount != null) {
    whereClause += ` AND amount <= ?`;
    params.push(num(filters.maxAmount, 'maxAmount'));
    countParams.push(num(filters.maxAmount, 'maxAmount'));
  }
  if (filters.startDate && filters.endDate) {
    whereClause += ` AND date BETWEEN ? AND ?`;
    params.push(filters.startDate, filters.endDate);
    countParams.push(filters.startDate, filters.endDate);
  }

  // Get total count for pagination info
  const countSql = `SELECT COUNT(*) as total FROM transactions ${whereClause}`;
  const [countRows] = await pool.execute(countSql, countParams);
  const total = countRows[0].total;
  const totalPages = Math.ceil(total / limit);

  // Get paginated data
  const dataSql = `
    SELECT id, amount, description, type, category, date, receipt, photo 
    FROM transactions 
    ${whereClause}
    ORDER BY date DESC 
    LIMIT ? OFFSET ?
  `;
  params.push(limit, offset);

  const [rows] = await pool.execute(dataSql, params);

  return {
    data: rows,
    pagination: {
      currentPage: currentPage,
      pageSize: limit,
      totalItems: total,
      totalPages: totalPages,
      hasNext: currentPage < totalPages,
      hasPrev: currentPage > 1
    }
  };
}

async function updateTransaction(id, fields = {}) {
  const sets = [];
  const params = [];

  if (fields.amount != null) {
    sets.push('amount = ?');
    params.push(num(fields.amount, 'amount'));
  }
  if (fields.description !== undefined) {
    sets.push('description = ?');
    params.push(fields.description ?? null);
  }
  if (fields.type !== undefined) {
    assertEnum(fields.type, TYPES, 'type');
    sets.push('type = ?');
    params.push(fields.type);
  }
  if (fields.category !== undefined) {
    assertEnum(fields.category, CATEGORIES, 'category');
    sets.push('category = ?');
    params.push(fields.category);
  }
  if (fields.date !== undefined) {
    if (!fields.date) throw new Error(`"date" must be non-empty`);
    sets.push('date = ?');
    params.push(fields.date);
  }
  if (fields.receipt !== undefined) {
    sets.push('receipt = ?');
    params.push(fields.receipt ?? null);
  }
  if (fields.photo !== undefined) {
    sets.push('photo = ?');
    params.push(fields.photo ?? null);
  }

  if (!sets.length) throw new Error('No updatable fields provided.');

  const sql = `UPDATE transactions SET ${sets.join(', ')} WHERE id = ?`;
  params.push(id);
  await pool.execute(sql, params);
  return await getTransactionById(id);
}

async function deleteTransaction(id) {
  const [result] = await pool.execute(`DELETE FROM transactions WHERE id = ?`, [id]);
  return { deleted: result.affectedRows > 0, affectedRows: result.affectedRows };
}

module.exports = {
  TYPES,
  CATEGORIES,
  createTransaction,
  getTransactionById,
  getTransactions, // Unified function for both filtering and pagination
  updateTransaction,
  deleteTransaction
};