// routes/statisticsRoutes.js
const express = require('express');
const {
    getDashboardCards,
    getSalesEvolution,
    getTransactionsEvolution,
    getRevenueEvolution,
    getTopProducts,
    getSalesByHour,
    getSalesByCategory,
    getAllStatistics,
    getSalesBySize,
    getUnsoldProducts,
    getYearlySummary,
    getMonthlySummary
} = require('../controllers/statisticsController');

const router = express.Router();

// Route principale - Toutes les statistiques
router.get('/all', getAllStatistics);

// Cartes statistiques
router.get('/cards', getDashboardCards);

// Évolution des ventes
router.get('/sales-evolution', getSalesEvolution);

// Évolution des transactions
router.get('/transactions-evolution', getTransactionsEvolution);

// Évolution des revenus
router.get('/revenue-evolution', getRevenueEvolution);

// Meilleurs produits
router.get('/top-products', getTopProducts);

// Ventes par heure
router.get('/sales-by-hour', getSalesByHour);

// Ventes par catégorie
router.get('/sales-by-category', getSalesByCategory);

router.get('/sales-by-size', getSalesBySize);
router.get('/unsold-products', getUnsoldProducts);

// Résumés Drill-down
router.get('/summary/yearly', getYearlySummary);
router.get('/summary/monthly', getMonthlySummary);

module.exports = router;