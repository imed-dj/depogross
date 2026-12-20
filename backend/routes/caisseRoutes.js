const express = require('express');
const router = express.Router();
const caisseController = require('../controllers/caisseController');

router.get('/', caisseController.getCaisses);
router.post('/', caisseController.createCaisse);
router.delete('/:id', caisseController.deleteCaisse);
router.post('/transfer', caisseController.transfer);
router.get('/history', caisseController.getTransferHistory);
router.delete('/transfer/:id', caisseController.deleteTransfer);
router.put('/:id/adjust', caisseController.adjustBalance);

module.exports = router;
