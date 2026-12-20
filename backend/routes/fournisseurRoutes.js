const express = require('express');
const router = express.Router();
const fournisseurController = require('../controllers/fournisseurController');

// CRUD routes
router.get('/', fournisseurController.getAllFournisseurs);
router.get('/:id', fournisseurController.getFournisseurById);
router.post('/', fournisseurController.createFournisseur);
router.put('/:id', fournisseurController.updateFournisseur);
router.delete('/:id', fournisseurController.deleteFournisseur);
// Routes crédit
router.get('/:id/credit', fournisseurController.getFournisseurCredit);
router.put('/:id/credit', fournisseurController.updateFournisseurCredit);
router.post('/:id/versement', fournisseurController.addVersement);
router.get('/:id/history', fournisseurController.getFournisseurWithHistory);
router.delete('/history/:entryId', fournisseurController.deleteHistoryEntry);


module.exports = router;
