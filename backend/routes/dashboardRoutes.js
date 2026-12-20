// backend/routes/stockAlertsRoutes.js

// routes/dashboardRoutes.js
const express = require('express');
const {
    zeroAlert,
    lowAlert,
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
} = require('../controllers/dashboardController');

const router = express.Router();

// Stock Alerts
router.get('/alerts/zero', zeroAlert);
router.get('/alerts/low', lowAlert);

// Ventes d'aujourd'hui
router.get('/today/sales', getTodaySales);
router.get('/today/stats', getTodayStats);
router.get('/today/top-products', getTodayTopProducts);
router.get('/today/hourly-sales', getTodayHourlySales);

// Bénéfices
router.get('/today/profit/products', getTodayProfitPerProduct);
router.get('/today/profit/total', getTodayProfitTotal);

// Stock global
router.get('/stock/overview', getStockOverview);

// Données de la semaine
router.get('/weekly/sales', getWeeklySales);
router.get('/weekly/top-products', getWeeklyTopProducts);

// Comparaisons
router.get('/comparison/yesterday', getYesterdayComparison);

// Données mensuelles
router.get('/monthly/revenue', getMonthlyRevenue);

module.exports = router;
