const express = require('express');
const router = express.Router();
const financeController = require('../controllers/financeController');
const upload = require('../middleware/upload');

// Routes pour les transactions
router.get('/transactions', financeController.getTransactions);
router.get('/transactions/:id', financeController.getTransactionById);
router.post('/transactions', upload.single('receipt'), financeController.createTransaction);
router.put('/transactions/:id', upload.single('receipt'), financeController.updateTransaction);
router.delete('/transactions/:id', financeController.deleteTransaction);

// Routes pour les statistiques
router.get('/stats', financeController.getStats);

// Route pour servir les fichiers uploadés
router.get('/uploads/:filename', financeController.serveFile);

// Route de débogage (optionnelle)
router.get('/debug/categories', (req, res) => {
    const testCategories = [
        'Sales', 'المبيعات', 'Ventes',
        'Purchases', 'المشتريات', 'Achats',
        'Test Inconnue'
    ];

    const results = testCategories.map(cat => ({
        input: cat,
        output: financeController.anyLanguageToDatabase ?
            financeController.anyLanguageToDatabase(cat) : 'Function not available'
    }));

    res.json({ success: true, tests: results });
});

module.exports = router;