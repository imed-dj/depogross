const express = require('express');
const router = express.Router();
const depenseController = require('../controllers/depenseController');

// Currency rates (EUR / USD -> DZD)
router.get('/rates', depenseController.getRates);
router.put('/rates', depenseController.updateRates);

// Loyer magasin
router.get('/loyer', depenseController.getLoyer);
router.put('/loyer', depenseController.updateLoyer);
router.post('/loyer/payer', depenseController.payerLoyer);

// Personnel (Employés salariés, avances, primes, paye)
router.get('/personnel', depenseController.getPersonnel);
router.post('/personnel', depenseController.createPersonnel);
router.put('/personnel/:id', depenseController.updatePersonnel);
router.delete('/personnel/:id', depenseController.deletePersonnel);
router.get('/personnel/:id/paiements', depenseController.getPersonnelPaiements);
router.post('/personnel/:id/paiements', depenseController.addPersonnelPaiement);
router.delete('/personnel/paiements/:paiementId', depenseController.deletePersonnelPaiement);

// Dépenses / Décaissements
router.get('/', depenseController.getDepenses);
router.post('/', depenseController.createDepense);
router.delete('/:id', depenseController.deleteDepense);

module.exports = router;
