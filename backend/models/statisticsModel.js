const db = require('../db');

/**
 * HIGH-PERFORMANCE DRILL-DOWN STATISTICS
 */

// 1. YEARLY SUMMARY (Jan to Dec)
exports.getYearlySummary = async (year) => {
    const query = `
        SELECT 
            m.month,
            COALESCE(SUM(fs.total_income), 0) as income,
            COALESCE(SUM(COALESCE(fs.total_expense_achat, 0) + COALESCE(fs.total_expense_charge_achat, 0) + COALESCE(fs.total_expense_others, 0)), 0) as expense,
            COALESCE(SUM(fs.total_expense_achat), 0) as expense_achat,
            COALESCE(SUM(fs.total_expense_charge_achat), 0) as expense_charge_achat,
            COALESCE(SUM(fs.total_expense_others), 0) as expense_others,
            COALESCE(SUM(vs.total_revenue), 0) as revenue,
            COALESCE(SUM(vs.total_profit), 0) as profit
        FROM (
            SELECT 1 as month UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
            UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 
            UNION SELECT 9 UNION SELECT 10 UNION SELECT 11 UNION SELECT 12
        ) m
        LEFT JOIN finance_stats_daily fs ON MONTH(fs.date) = m.month AND YEAR(fs.date) = ?
        LEFT JOIN ventes_stats_daily vs ON MONTH(vs.date) = m.month AND YEAR(vs.date) = ?
        GROUP BY m.month
        ORDER BY m.month ASC
    `;
    const [rows] = await db.query(query, [year, year]);
    return rows;
};

// 2. MONTHLY SUMMARY (Daily breakdown for a month)
exports.getMonthlySummary = async (year, month) => {
    const query = `
        SELECT 
            fs.date,
            COALESCE(fs.total_income, 0) as income,
            (COALESCE(fs.total_expense_achat, 0) + COALESCE(fs.total_expense_charge_achat, 0) + COALESCE(fs.total_expense_others, 0)) as expense,
            COALESCE(fs.total_expense_achat, 0) as expense_achat,
            COALESCE(fs.total_expense_charge_achat, 0) as expense_charge_achat,
            COALESCE(fs.total_expense_others, 0) as expense_others,
            COALESCE(vs.total_revenue, 0) as revenue,
            COALESCE(vs.total_profit, 0) as profit
        FROM finance_stats_daily fs
        LEFT JOIN ventes_stats_daily vs ON fs.date = vs.date
        WHERE YEAR(fs.date) = ? AND MONTH(fs.date) = ?
        ORDER BY fs.date ASC
    `;
    const [rows] = await db.query(query, [year, month]);
    return rows;
};

// 3. OPTIMIZED DASHBOARD CARDS (Uses summary tables for speed)
exports.getDashboardCards = async (startDate, endDate) => {
    const query = `
        WITH 
        finance_totals AS (
            SELECT 
                COALESCE(SUM(total_income), 0) as total_income,
                COALESCE(SUM(total_expense_achat), 0) as total_expense_achat,
                COALESCE(SUM(total_expense_charge_achat), 0) as total_expense_charge_achat,
                COALESCE(SUM(total_expense_others), 0) as total_expense_others
            FROM finance_stats_daily
            WHERE date >= ? AND date <= ?
        ),
        sales_totals AS (
            SELECT 
                COALESCE(SUM(total_revenue), 0) as billed_revenue,
                COALESCE(SUM(total_profit), 0) as total_profit,
                COALESCE(SUM(count_sales), 0) as sales_count
            FROM ventes_stats_daily
            WHERE date >= ? AND date <= ?
        ),
        inventory_stats AS (
            SELECT 
                COUNT(p.id) as total_products,
                COALESCE(SUM(s.total_quantite), 0) as total_stock,
                SUM(CASE WHEN s.total_quantite <= 0 THEN 1 ELSE 0 END) as out_of_stock,
                SUM(CASE WHEN s.total_quantite > 0 AND p.id NOT IN (
                    SELECT vi.produit_id 
                    FROM vente_items vi 
                    JOIN ventes v ON vi.vente_id = v.id 
                    WHERE v.date_vente >= ? AND v.date_vente <= ?
                ) THEN 1 ELSE 0 END) as stagnant_products
            FROM produits p
            LEFT JOIN stocks s ON p.id = s.produit_id
        )
        SELECT * FROM finance_totals, sales_totals, inventory_stats;
    `;

    const [rows] = await db.query(query, [startDate, endDate, startDate, endDate, startDate, endDate]);
    const data = rows[0] || {};

    const income = Number(data.total_income || 0);
    const exp_achat = Number(data.total_expense_achat || 0);
    const exp_charge = Number(data.total_expense_charge_achat || 0);
    const exp_others = Number(data.total_expense_others || 0);
    const billed_revenue = Number(data.billed_revenue || 0);
    const total_profit = Number(data.total_profit || 0);
    
    const total_expense = exp_achat + exp_charge + exp_others;
    const operating_expenses = exp_charge + exp_others;

    return {
        finance: {
            income,
            expense: total_expense,
            expense_achat: exp_achat,
            expense_charge_achat: exp_charge,
            expense_others: exp_others,
            net_cash: income - total_expense,
            operating_expenses
        },
        sales: {
            billed: billed_revenue,
            profit: total_profit,
            net_result: total_profit - operating_expenses,
            count: data.sales_count || 0,
            margin: billed_revenue > 0 ? ((total_profit / billed_revenue) * 100).toFixed(1) : 0
        },
        inventory: {
            products: data.total_products || 0,
            stock: data.total_stock || 0,
            alerts: data.out_of_stock || 0,
            stagnant: data.stagnant_products || 0
        }
    };
};

// 4. CATEGORY BREAKDOWN (Finance & Sales)
exports.getFinanceByCategory = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT 
            category,
            SUM(amount) as total
        FROM transactions
        WHERE date >= ? AND date <= ? AND type = 'décaissement'
        GROUP BY category
        ORDER BY total DESC
    `, [startDate, endDate]);
    return rows;
};

// RESTORE OLD FUNCTIONS BUT OPTIMIZED
exports.getSalesEvolution = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT date, count_sales as sales_count, total_revenue as revenue
        FROM ventes_stats_daily
        WHERE date >= ? AND date <= ?
        ORDER BY date ASC
    `, [startDate, endDate]);
    return rows;
};

exports.getRevenueEvolution = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT date, total_revenue as revenue, total_profit as profit
        FROM ventes_stats_daily
        WHERE date >= ? AND date <= ?
        ORDER BY date ASC
    `, [startDate, endDate]);
    return rows;
};

exports.getTransactionsEvolution = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT date, total_income as income, (total_expense_achat + total_expense_charge_achat + total_expense_others) as expense
        FROM finance_stats_daily
        WHERE date >= ? AND date <= ?
        ORDER BY date ASC
    `, [startDate, endDate]);
    return rows;
};



exports.getUnsoldProducts = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT 
            p.nom as product_name,
            p.reference,
            COALESCE(s.total_quantite, 0) as stock,
            DATEDIFF(NOW(), COALESCE((SELECT MAX(v.date_vente) FROM vente_items vi JOIN ventes v ON vi.vente_id = v.id WHERE vi.produit_id = p.id), p.created_at)) as days_idle
        FROM produits p
        LEFT JOIN stocks s ON p.id = s.produit_id
        WHERE COALESCE(s.total_quantite, 0) > 0
        AND p.id NOT IN (
            SELECT DISTINCT vi.produit_id 
            FROM vente_items vi 
            JOIN ventes v ON vi.vente_id = v.id
            WHERE DATE(v.date_vente) >= DATE(?) AND DATE(v.date_vente) <= DATE(?)
        )
        ORDER BY days_idle DESC
        LIMIT 10
    `, [startDate, endDate]);
    return rows;
};

exports.getSalesByHour = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT HOUR(v.date_vente) as hour, COUNT(*) as count, SUM(vi.prix_total) as revenue
        FROM ventes v
        JOIN vente_items vi ON v.id = vi.vente_id
        WHERE DATE(v.date_vente) >= DATE(?) AND DATE(v.date_vente) <= DATE(?) AND v.status != 'supprime'
        GROUP BY hour
        ORDER BY hour ASC
    `, [startDate, endDate]);
    return rows;
};

exports.getSalesBySize = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT vit.taille, SUM(vit.quantite) as count
        FROM vente_item_tailles vit
        JOIN vente_items vi ON vit.vente_item_id = vi.id
        JOIN ventes v ON vi.vente_id = v.id
        WHERE DATE(v.date_vente) >= DATE(?) AND DATE(v.date_vente) <= DATE(?) AND v.status != 'supprime'
        GROUP BY vit.taille
        ORDER BY count DESC
    `, [startDate, endDate]);
    return rows;
};

exports.getTopProducts = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT p.nom, SUM(vi.quantite) as total_sold
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN produits p ON vi.produit_id = p.id
        WHERE DATE(v.date_vente) >= DATE(?) AND DATE(v.date_vente) <= DATE(?) AND v.status != 'supprime'
        GROUP BY p.id
        ORDER BY total_sold DESC
        LIMIT 10
    `, [startDate, endDate]);
    return rows;
};

exports.getSalesByCategory = async (startDate, endDate) => {
    const [rows] = await db.query(`
        SELECT c.name as category, SUM(vi.quantite) as total_sold
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN produits p ON vi.produit_id = p.id
        JOIN categories c ON p.category_id = c.id
        WHERE DATE(v.date_vente) >= DATE(?) AND DATE(v.date_vente) <= DATE(?) AND v.status != 'supprime'
        GROUP BY c.id
        ORDER BY total_sold DESC
    `, [startDate, endDate]);
    return rows;
};
