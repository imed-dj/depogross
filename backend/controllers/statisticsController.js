const {
    getDashboardCards,
    getSalesEvolution,
    getTransactionsEvolution,
    getRevenueEvolution,
    getSalesByHour,
    getUnsoldProducts,
    getSalesBySize,
    getYearlySummary,
    getMonthlySummary,
    getTopProducts,
    getSalesByCategory
} = require('../models/statisticsModel');

// Simple cache implementation
const cache = new Map();
const CACHE_DURATION = 15000; // 15 seconds

const getCachedData = async (key, fetchFunction) => {
    const cached = cache.get(key);
    const now = Date.now();

    if (cached && (now - cached.timestamp < CACHE_DURATION)) {
        return cached.data;
    }

    const data = await fetchFunction();
    cache.set(key, { data, timestamp: now });
    return data;
};

// Extrait les dates ou retourne les dates par défaut (30 derniers jours)
const getDateRange = (req) => {
    let { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - 30);
        endDate = end.toISOString().split('T')[0];
        startDate = start.toISOString().split('T')[0];
    }
    
    // S'assurer que les dates couvrent toute la journée (00:00:00 à 23:59:59)
    const finalStart = startDate.includes(':') ? startDate : `${startDate} 00:00:00`;
    const finalEnd = endDate.includes(':') ? endDate : `${endDate} 23:59:59`;
    
    return { startDate: finalStart, endDate: finalEnd };
};

// 🆕 Combined statistics endpoint for better performance
exports.getAllStatistics = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const cacheKey = `all_stats_${startDate}_${endDate}`;

        const stats = await getCachedData(cacheKey, async () => {
            const [
                cards,
                sales_evolution,
                revenue_evolution,
                salesByHour
            ] = await Promise.all([
                getDashboardCards(startDate, endDate),
                getSalesEvolution(startDate, endDate),
                getRevenueEvolution(startDate, endDate),
                getSalesByHour(startDate, endDate)
            ]);

            // Load secondary data in background
            const secondaryData = Promise.allSettled([
                getTransactionsEvolution(startDate, endDate),
                getUnsoldProducts(startDate, endDate),
                getSalesBySize(startDate, endDate)
            ]).then(results => ({
                transactions_evolution: results[0].status === 'fulfilled' ? results[0].value : [],
                unsold_products: results[1].status === 'fulfilled' ? results[1].value : [],
                sales_by_size: results[2].status === 'fulfilled' ? results[2].value : []
            }));

            const {
                transactions_evolution,
                unsold_products,
                sales_by_size
            } = await secondaryData;

            console.log(`📊 Stats Summary (${startDate} to ${endDate}):`, {
                cards: !!cards,
                sales_evo: sales_evolution?.length,
                transactions_evo: transactions_evolution?.length
            });

            return {
                cards,
                sales_evolution,
                revenue_evolution,
                transactions_evolution,
                sales_by_hour: salesByHour,
                unsold_products,
                sales_by_size,
                startDate,
                endDate,
                timestamp: new Date().toISOString()
            };
        });

        res.json(stats);
    } catch (err) {
        console.error('Statistics error:', err);
        res.status(500).json({ message: 'Failed to load statistics' });
    }
};

exports.getDashboardCards = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const cards = await getCachedData(`dash_${startDate}_${endDate}`, () => getDashboardCards(startDate, endDate));
        res.json(cards);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getSalesEvolution = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const sales = await getCachedData(`sales_evo_${startDate}_${endDate}`, () => getSalesEvolution(startDate, endDate));
        res.json(sales);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getTransactionsEvolution = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const transactions = await getCachedData(`trans_evo_${startDate}_${endDate}`, () => getTransactionsEvolution(startDate, endDate));
        res.json(transactions);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getRevenueEvolution = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const revenue = await getCachedData(`rev_evo_${startDate}_${endDate}`, () => getRevenueEvolution(startDate, endDate));
        res.json(revenue);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};



exports.getSalesByHour = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const sales = await getCachedData(`sales_hour_${startDate}_${endDate}`, () => getSalesByHour(startDate, endDate));
        res.json(sales);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};



exports.getDetailedStats = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const stats = await getCachedData(`detailed_${startDate}_${endDate}`, () => getDetailedStats(startDate, endDate));
        res.json(stats);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getUnsoldProducts = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const data = await getCachedData(`unsold_${startDate}_${endDate}`, () => getUnsoldProducts(startDate, endDate));
        res.json(data);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getSalesBySize = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const data = await getCachedData(`sales_size_${startDate}_${endDate}`, () => getSalesBySize(startDate, endDate));
        res.json(data);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getTopProducts = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const data = await getCachedData(`top_products_${startDate}_${endDate}`, () => getTopProducts(startDate, endDate));
        res.json(data);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getSalesByCategory = async (req, res) => {
    try {
        const { startDate, endDate } = getDateRange(req);
        const data = await getCachedData(`sales_cat_${startDate}_${endDate}`, () => getSalesByCategory(startDate, endDate));
        res.json(data);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getYearlySummary = async (req, res) => {
    try {
        const { year = new Date().getFullYear() } = req.query;
        const data = await getCachedData(`yearly_${year}`, () => getYearlySummary(year));
        res.json(data);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.getMonthlySummary = async (req, res) => {
    try {
        const { year = new Date().getFullYear(), month = new Date().getMonth() + 1 } = req.query;
        const data = await getCachedData(`monthly_${year}_${month}`, () => getMonthlySummary(year, month));
        res.json(data);
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};

exports.clearCache = async (req, res) => {
    try {
        cache.clear();
        res.json({ message: 'Cache cleared successfully' });
    } catch (err) {
        res.status(500).json({ message: String(err.message || err) });
    }
};
