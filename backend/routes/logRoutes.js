const express = require('express');
const router = express.Router();
const logController = require('../controllers/logController');

router.get('/', logController.getLogs);
router.post('/create', logController.createLog);
router.delete('/:id', logController.deleteLog);
router.delete('/', logController.clearLogs);

module.exports = router;
