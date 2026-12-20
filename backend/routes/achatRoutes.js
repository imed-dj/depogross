const express = require('express');
const router = express.Router();
const achatController = require('../controllers/achatController');

router.get('/', achatController.getAchats);
router.get('/:id', achatController.getAchatById);
router.post('/', achatController.createAchat);
router.patch('/:id', achatController.updateAchat);
router.delete('/:id', achatController.deleteAchat); // Add this line

module.exports = router;