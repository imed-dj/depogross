const {
  getZeroStock,
  getLowStock,
  getTodaySales,
  getTodayStats,
  getTodayTopProducts,
  getTodayHourlySales,
  getStockOverview,
  getWeeklySales,
  getYesterdayComparison,
  getWeeklyTopProducts,
  getMonthlyRevenue,
  getTodayProfitPerProduct,
  getTodayProfitTotal
} = require('../models/dashboardModel');

// Simple cache implementation
const cache = new Map();
const CACHE_DURATION = 30000; // 30 seconds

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

// 🆕 Combined dashboard endpoint for better performance
exports.getDashboardData = async (req, res) => {
  try {
    const dashboardData = await getCachedData('dashboard', async () => {
      const [
        zeroStock,
        lowStock,
        todayStats,
        stockOverview,
        yesterdayComparison,
        todayProfitTotal
      ] = await Promise.all([
        getZeroStock(),
        getLowStock(5),
        getTodayStats(),
        getStockOverview(),
        getYesterdayComparison(),
        getTodayProfitTotal()
      ]);

      return {
        alerts: { zeroStock, lowStock },
        today: { stats: todayStats, profit: todayProfitTotal },
        overview: stockOverview,
        comparison: yesterdayComparison,
        timestamp: new Date().toISOString()
      };
    });

    res.json(dashboardData);
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: 'Failed to load dashboard data' });
  }
};

// Stock Alerts
exports.zeroAlert = async (_req, res) => {
  try {
    const rows = await getCachedData('zero_stock', getZeroStock);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

exports.lowAlert = async (req, res) => {
  try {
    const { threshold } = req.query;
    const rows = await getCachedData(`low_stock_${threshold}`, () => getLowStock(threshold));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Ventes d'aujourd'hui
exports.getTodaySales = async (_req, res) => {
  try {
    const sales = await getCachedData('today_sales', getTodaySales);
    res.json(sales);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Statistiques générales d'aujourd'hui
exports.getTodayStats = async (_req, res) => {
  try {
    const stats = await getCachedData('today_stats', getTodayStats);
    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Top produits d'aujourd'hui
exports.getTodayTopProducts = async (_req, res) => {
  try {
    const products = await getCachedData('today_top_products', getTodayTopProducts);
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Ventes par heure
exports.getTodayHourlySales = async (_req, res) => {
  try {
    const hourlySales = await getCachedData('hourly_sales', getTodayHourlySales);
    res.json(hourlySales);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Vue d'ensemble du stock
exports.getStockOverview = async (_req, res) => {
  try {
    const overview = await getCachedData('stock_overview', getStockOverview);
    res.json(overview);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Ventes de la semaine
exports.getWeeklySales = async (_req, res) => {
  try {
    const weeklySales = await getCachedData('weekly_sales', getWeeklySales);
    res.json(weeklySales);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Comparaison avec hier
exports.getYesterdayComparison = async (_req, res) => {
  try {
    const comparison = await getCachedData('yesterday_comparison', getYesterdayComparison);
    res.json(comparison);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Produits populaires de la semaine
exports.getWeeklyTopProducts = async (_req, res) => {
  try {
    const products = await getCachedData('weekly_top_products', getWeeklyTopProducts);
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Revenus mensuels
exports.getMonthlyRevenue = async (_req, res) => {
  try {
    const revenue = await getCachedData('monthly_revenue', getMonthlyRevenue);
    res.json(revenue);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

exports.getTodayProfitPerProduct = async (_req, res) => {
  try {
    const profit = await getCachedData('today_profit_per_product', getTodayProfitPerProduct);
    res.json(profit);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Bénéfice total aujourd'hui
exports.getTodayProfitTotal = async (_req, res) => {
  try {
    const profit = await getCachedData('today_profit_total', getTodayProfitTotal);
    res.json(profit);
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};

// Clear cache endpoint
exports.clearCache = async (_req, res) => {
  try {
    cache.clear();
    res.json({ message: 'Cache cleared successfully' });
  } catch (err) {
    res.status(500).json({ message: String(err.message || err) });
  }
};