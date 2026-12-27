// routes.js
const express = require('express');
const router = express.Router();
const stockController = require('../controllers/stockController');

// Export to Excel MUST be before /:stockId
router.get('/export/excel', stockController.exportStockExcel);

router.get('/', stockController.getStocks);
router.patch('/:stockId', stockController.updateStock);
router.post('/:stockId/transfer', stockController.transferLocation);
router.patch('/taille/:tailleId', stockController.updateTaille);
router.post('/:stockId/taille', stockController.addTaille);
router.delete('/taille/:tailleId', stockController.deleteTaille);

router.delete('/:stockId', stockController.deleteStock);

module.exports = router;