const express = require('express');
const router = express.Router();
const clientController = require('../controllers/clientController');

// Basic CRUD routes
router.get('/', clientController.getClients);
router.get('/total-credit', clientController.getTotalCredit);
router.get('/high-credit', clientController.getHighCreditClients);
router.get('/:id', clientController.getClientById);
router.get('/:id/history', clientController.getClientWithHistory);
router.post('/', clientController.createClient);
router.put('/:id', clientController.updateClient);
router.delete('/:id', clientController.deleteClient);

// Credit management routes
router.post('/:id/add-credit', clientController.addCredit);
router.post('/:id/deduct-credit', clientController.deductCredit);
router.post('/:id/set-credit', clientController.setCredit);
router.post('/:id/verssment', clientController.addVersement);
router.delete('/history/:historyId', clientController.deleteHistoryEntry);

module.exports = router;