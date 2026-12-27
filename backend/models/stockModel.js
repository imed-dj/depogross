// backend/models/stockModel.js
const db = require('../db');
const NodeCache = require("node-cache");

// Cache for stocks and stats
const stockCache = new NodeCache({ stdTTL: 60, checkperiod: 70 });

exports.getAllStocksWithDetails = async (filters = {}) => {
    const search = filters.search;
    const stockFilter = filters.stock_filter;
    const location = filters.location; // 'constantine' | 'sntp' | 'all'
    const sortBy = filters.sort_by;
    const getStats = filters.getStats === 'true' || filters.getStats === true;
    const perPage = filters.limit === 0 ? 0 : (parseInt(filters.limit) || 50);
    const offset = parseInt(filters.offset) || 0;

    const qtyCol =
        location === 'constantine'
            ? 's.quantite_constantine'
            : location === 'sntp'
            ? 's.quantite_sntp'
            : 's.total_quantite';

    let whereClause = 'WHERE 1=1';
    const whereParams = [];

    if (location === 'constantine') {
        whereClause += ' AND s.quantite_constantine > 0';
    } else if (location === 'sntp') {
        whereClause += ' AND s.quantite_sntp > 0';
    }

    if (filters.produit_id) {
        whereClause += ' AND s.produit_id = ?';
        whereParams.push(filters.produit_id);
    }

    if (search) {
        if (search.length >= 3) {
            whereClause += " AND (MATCH(p.nom, p.reference, p.code_barre) AGAINST(? IN BOOLEAN MODE) OR p.code_barre = ?)";
            whereParams.push(`${search}*`, search);
        } else {
            whereClause += " AND (p.nom LIKE ? OR p.code_barre LIKE ? OR p.reference LIKE ?)";
            const term = `%${search}%`;
            whereParams.push(term, term, term);
        }
    }

    if (stockFilter === 'out') {
        whereClause += ` AND ${qtyCol} = 0`;
    } else if (stockFilter === 'low') {
        whereClause += ` AND ${qtyCol} > 0 AND ${qtyCol} <= 10`;
    }

    // 1. Calculate Stats
    let stats = null;
    let totalCount = 0;

    if (getStats) {
        const [statsResult] = await db.query(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN ${qtyCol} = 0 THEN 1 ELSE 0 END) as ruptureCount,
                SUM(CASE WHEN ${qtyCol} > 0 AND ${qtyCol} <= 10 THEN 1 ELSE 0 END) as faibleCount,
                SUM(${qtyCol} * COALESCE(p.prix_achat, 0)) as totalValeurAchat,
                SUM(${qtyCol} * COALESCE(p.prix_vente, 0)) as totalValeurVente1,
                SUM(${qtyCol} * COALESCE(p.prix_vente_2, 0)) as totalValeurVente2
            FROM stocks s
            JOIN produits p ON s.produit_id = p.id
            ${whereClause}
        `, whereParams);

        // Fetch Total Credits to adjust stock values
        const [clientCreditResult] = await db.query('SELECT SUM(credit) as totalClientCredit FROM clients');
        const [fournisseurCreditResult] = await db.query('SELECT SUM(credit) as totalFournisseurCredit FROM fournisseurs');

        const totalClientCredit = Number(clientCreditResult[0].totalClientCredit) || 0;
        const totalFournisseurCredit = Number(fournisseurCreditResult[0].totalFournisseurCredit) || 0;
        const creditAdjustment = totalClientCredit - totalFournisseurCredit;

        const s = statsResult[0];
        totalCount = s.total || 0;
        stats = {
            totalProduits: totalCount,
            ruptureCount: s.ruptureCount || 0,
            faibleCount: s.faibleCount || 0,
            totalValeurAchat: Number(s.totalValeurAchat) || 0,
            totalValeurVente1: Number(s.totalValeurVente1) || 0,
            totalValeurVente2: Number(s.totalValeurVente2) || 0
        };
    } else {
        const [countResult] = await db.query(`
            SELECT COUNT(*) as total 
            FROM stocks s 
            JOIN produits p ON s.produit_id = p.id 
            ${whereClause}
        `, whereParams);
        totalCount = countResult[0].total;
    }

    // 2. Fetch Data
    let stocks = [];
    if (perPage > 0) {
        let orderBy = 'p.nom ASC';
        const orderParams = [];

        if (search) {
            orderBy = `(CASE 
                WHEN p.nom = ? THEN 1
                WHEN p.reference = ? THEN 1
                WHEN p.code_barre = ? THEN 1
                WHEN p.nom LIKE ? THEN 2
                WHEN p.reference LIKE ? THEN 2
                ELSE 3
            END) ASC, p.nom ASC`;

            const startsWith = `${search}%`;
            orderParams.push(search, search, search, startsWith, startsWith);
        } else if (sortBy === 'quantity') {
            orderBy = `${qtyCol} DESC`;
        } else if (sortBy === 'status') {
            orderBy = `${qtyCol} ASC`;
        }

        const query = `
            SELECT
                s.id, s.produit_id,
                ${qtyCol} AS total_quantite,
                s.total_quantite AS global_quantite,
                s.quantite_constantine,
                s.quantite_sntp,
                p.nom AS produit_nom, p.code_barre, p.reference, p.prix_achat, p.prix_vente
            FROM stocks s
            JOIN produits p ON s.produit_id = p.id
            ${whereClause}
            ORDER BY ${orderBy}
            LIMIT ? OFFSET ?
        `;

        const [rows] = await db.query(query, [...whereParams, ...orderParams, perPage, offset]);
        stocks = rows.map(r => ({ ...r, tailles: [] }));
    }

    return { stocks, total: totalCount, hasMore: (offset + perPage) < totalCount, stats };
};

exports.clearStockCache = () => { stockCache.flushAll(); };

exports.updateStockQuantite = async (stockId, totalQuantite) => {
    const [result] = await db.query('UPDATE stocks SET total_quantite = ? WHERE id = ?', [totalQuantite, stockId]);
    exports.clearStockCache();
    return result;
};

exports.deleteStock = async (stockId) => {
    // Verify quantity is 0 before deleting
    const [rows] = await db.query('SELECT total_quantite FROM stocks WHERE id = ?', [stockId]);
    if (rows.length === 0) throw new Error('Stock non trouvé');
    if (rows[0].total_quantite > 0) throw new Error('Impossible de supprimer un stock non vide');

    const [result] = await db.query('DELETE FROM stocks WHERE id = ?', [stockId]);
    exports.clearStockCache();
    return result;
};

exports.transferLocation = async (stockId, { from_location, to_location, quantite }) => {
    const qty = Number(quantite);
    if (!qty || qty <= 0) {
        throw new Error('La quantité à transférer doit être positive');
    }
    if (!['constantine', 'sntp'].includes(from_location) || !['constantine', 'sntp'].includes(to_location)) {
        throw new Error('Dépôt invalide (constantine ou sntp)');
    }
    if (from_location === to_location) {
        throw new Error('Les dépôts source et destination doivent être différents');
    }

    const fromCol = from_location === 'constantine' ? 'quantite_constantine' : 'quantite_sntp';
    const toCol = to_location === 'constantine' ? 'quantite_constantine' : 'quantite_sntp';

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [[stock]] = await connection.query('SELECT * FROM stocks WHERE id = ? FOR UPDATE', [stockId]);
        if (!stock) {
            throw new Error('Stock introuvable');
        }
        const available = Number(stock[fromCol] || 0);
        if (qty > available) {
            throw new Error(`Quantité insuffisante dans ${from_location} (Disponible: ${available})`);
        }

        await connection.query(
            `UPDATE stocks SET ${fromCol} = ${fromCol} - ?, ${toCol} = ${toCol} + ? WHERE id = ?`,
            [qty, qty, stockId]
        );

        const [[updated]] = await connection.query('SELECT * FROM stocks WHERE id = ?', [stockId]);
        await connection.commit();
        exports.clearStockCache();
        return updated;
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};

