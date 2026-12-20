const db = require('../db');

// ==================== STOCK ALERTS ====================

// 🟥 Out-of-stock products - Added LIMIT for performance
exports.getZeroStock = async () => {
    const [rows] = await db.query(`
        SELECT
            p.id AS produit_id,
            p.nom AS name,
            s.total_quantite AS qty
        FROM stocks s
        JOIN produits p ON p.id = s.produit_id
        WHERE s.total_quantite <= 0
        ORDER BY p.nom ASC
        LIMIT 100
    `);
    return rows;
};

// 🟧 Low-stock products - Added LIMIT for performance
exports.getLowStock = async (threshold = 5) => {
    const [rows] = await db.query(`
        SELECT
            p.id AS produit_id,
            p.nom AS name,
            s.total_quantite AS qty
        FROM stocks s
        JOIN produits p ON p.id = s.produit_id
        WHERE s.total_quantite > 0
          AND s.total_quantite <= ?
        ORDER BY s.total_quantite ASC, p.nom ASC
        LIMIT 100
    `, [threshold]);
    return rows;
};

// ==================== SALES ====================

// 🟩 Today's sales - Optimized date comparison
exports.getTodaySales = async () => {
    const [rows] = await db.query(`
        SELECT
            v.id,
            v.date_vente,
            v.prix_total,
            v.type AS payment_type,
            COUNT(vi.id) AS items_count
        FROM ventes v
                 LEFT JOIN vente_items vi ON vi.vente_id = v.id
        WHERE v.date_vente >= CURDATE()
          AND v.date_vente < CURDATE() + INTERVAL 1 DAY
          AND v.status != 'supprime'
        GROUP BY v.id
        ORDER BY v.date_vente DESC
            LIMIT 50
    `);
    return rows;
};

// 🟦 Today's stats - Optimized date comparison
exports.getTodayStats = async () => {
    const connection = await require('../db').getConnection();
    try {
        const [[stats]] = await connection.query(`
            SELECT
                COUNT(*) AS total_sales,
                COALESCE(SUM(prix_total), 0) AS total_revenue,
                COALESCE(AVG(prix_total), 0) AS avg_sale,
                SUM(CASE WHEN type = 'cash' THEN prix_total ELSE versement END) AS cash_sales,
                SUM(CASE WHEN type = 'credit' THEN (prix_total - versement) ELSE 0 END) AS credit_sales
            FROM ventes
            WHERE date_vente >= CURDATE()
              AND date_vente < CURDATE() + INTERVAL 1 DAY
              AND status != 'supprime'
        `);

        // Get actual items sold (sum of quantities across all vente_items)
        const [[itemStats]] = await connection.query(`
            SELECT COALESCE(SUM(vi.quantite), 0) AS items_sold
            FROM vente_items vi
            JOIN ventes v ON vi.vente_id = v.id
            WHERE v.date_vente >= CURDATE()
              AND v.date_vente < CURDATE() + INTERVAL 1 DAY
              AND v.status != 'supprime'
        `);

        return { ...stats, items_sold: Number(itemStats.items_sold) };
    } finally {
        connection.release();
    }
};

// 🟨 Top 10 products sold today - Optimized date comparison
exports.getTodayTopProducts = async () => {
    const [rows] = await db.query(`
        SELECT
            p.nom,
            p.reference,
            p.prix_vente,
            SUM(vi.quantite) AS total_sold,
            SUM(vi.prix_total) AS revenue
        FROM vente_items vi
        JOIN produits p ON vi.produit_id = p.id
        JOIN ventes v ON vi.vente_id = v.id
        WHERE v.date_vente >= CURDATE() 
          AND v.date_vente < CURDATE() + INTERVAL 1 DAY
          AND v.status != 'supprime'
        GROUP BY p.id, p.nom, p.reference, p.prix_vente
        ORDER BY total_sold DESC
        LIMIT 10
    `);
    return rows;
};

// 🕓 Sales by hour (today) - Optimized date comparison
exports.getTodayHourlySales = async () => {
    const [rows] = await db.query(`
        SELECT
            HOUR(date_vente) AS hour,
            COUNT(*) AS sales_count,
            SUM(prix_total) AS revenue
        FROM ventes
        WHERE date_vente >= CURDATE()
          AND date_vente < CURDATE() + INTERVAL 1 DAY
          AND status != 'supprime'
        GROUP BY HOUR(date_vente)
        ORDER BY hour ASC
    `);
    return rows;
};

// ==================== STOCK OVERVIEW ====================

exports.getStockOverview = async () => {
    const [[stats]] = await db.query(`
        SELECT
            COUNT(*) AS total_products,
            COALESCE(SUM(s.total_quantite), 0) AS total_stock_qty,
            SUM(CASE WHEN s.total_quantite <= 0 THEN 1 ELSE 0 END) AS zero_stock_count,
            SUM(CASE WHEN s.total_quantite > 0 AND s.total_quantite <= 5 THEN 1 ELSE 0 END) AS low_stock_count,
            COALESCE(AVG(s.total_quantite), 0) AS avg_stock_per_product
        FROM produits p
                 LEFT JOIN stocks s ON p.id = s.produit_id
    `);
    return stats;
};

// ==================== WEEKLY STATS ====================

// 📆 Weekly sales (last 7 days) - Added LIMIT
exports.getWeeklySales = async () => {
    const [rows] = await db.query(`
        SELECT
            DATE(date_vente) AS sale_date,
            COUNT(*) AS sales_count,
            SUM(prix_total) AS revenue
        FROM ventes
        WHERE date_vente >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
          AND status != 'supprime'
        GROUP BY DATE(date_vente)
        ORDER BY sale_date DESC
            LIMIT 7
    `);
    return rows;
};

// 🧾 Today vs Yesterday - Same logic, more readable
exports.getYesterdayComparison = async () => {
    const [rows] = await db.query(`
        SELECT 'today' AS period,
               COUNT(*) AS sales_count,
               COALESCE(SUM(prix_total), 0) AS revenue
        FROM ventes
        WHERE date_vente >= CURDATE()
          AND date_vente < CURDATE() + INTERVAL 1 DAY
          AND status != 'supprime'
        UNION ALL
        SELECT 'yesterday' AS period,
               COUNT(*) AS sales_count,
               COALESCE(SUM(prix_total), 0) AS revenue
        FROM ventes
        WHERE date_vente >= DATE_SUB(CURDATE(), INTERVAL 1 DAY)
          AND date_vente < CURDATE()
          AND status != 'supprime'
    `);
    return rows;
};

// 🥇 Top 5 products (weekly) - Same logic
exports.getWeeklyTopProducts = async () => {
    const [rows] = await db.query(`
        SELECT
            p.nom,
            p.reference,
            c.name AS category_name,
            SUM(vi.quantite) AS total_sold,
            SUM(vi.prix_total) AS revenue
        FROM vente_items vi
                 JOIN produits p ON vi.produit_id = p.id
                 JOIN ventes v ON vi.vente_id = v.id
                 LEFT JOIN categories c ON p.category_id = c.id
        WHERE v.date_vente >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
          AND v.status != 'supprime'
        GROUP BY p.id, p.nom, p.reference, c.name
        ORDER BY total_sold DESC
            LIMIT 5
    `);
    return rows;
};

// ==================== MONTHLY STATS ====================

exports.getMonthlyRevenue = async () => {
    const [rows] = await db.query(`
        SELECT
            DATE_FORMAT(date_vente, '%Y-%m') AS month,
            COUNT(*) AS sales_count,
            SUM(prix_total) AS revenue
        FROM ventes
        WHERE date_vente >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
          AND status != 'supprime'
        GROUP BY DATE_FORMAT(date_vente, '%Y-%m')
        ORDER BY month DESC
        LIMIT 12
    `);
    return rows;
};

// ==================== PROFIT ====================

// 💰 Profit per product (today) - Optimized date comparison
exports.getTodayProfitPerProduct = async () => {
    const [rows] = await db.query(`
        SELECT
            vi.produit_id,
            COALESCE(p.nom, 'Produit supprimé') AS product_name,
            p.reference,
            SUM(vi.quantite) AS total_quantite,
            SUM(vi.prix_total) AS total_vente,
            AVG(vi.prix_achat) AS prix_achat_unitaire,
            SUM(vi.benefice) AS profit
        FROM vente_items vi
                 LEFT JOIN produits p ON vi.produit_id = p.id
                 JOIN ventes v ON vi.vente_id = v.id
        WHERE v.date_vente >= CURDATE()
          AND v.date_vente < CURDATE() + INTERVAL 1 DAY
          AND v.status != 'supprime'
        GROUP BY vi.produit_id, p.nom, p.reference
        ORDER BY profit DESC
            LIMIT 20
    `);
    return rows;
};

// 💵 Total profit (today) - uses vi.prix_total (actual sale price stored at time of sale)
exports.getTodayProfitTotal = async () => {
    const [[result]] = await db.query(`
        SELECT
            COALESCE(SUM(vi.prix_total), 0) AS total_revenue,
            COALESCE(SUM(vi.benefice), 0) AS total_profit
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        WHERE v.date_vente >= CURDATE()
          AND v.date_vente < CURDATE() + INTERVAL 1 DAY
          AND v.status != 'supprime'
    `);

    const revenue = Number(result.total_revenue);
    const profit = Number(result.total_profit);
    return {
        total_profit: profit,
        profit_margin: revenue > 0 ? Number(((profit / revenue) * 100).toFixed(1)) : 0
    };
};