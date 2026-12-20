const express = require('express');
const router = express.Router();
const storeInfoController = require('../controllers/storeInfoController');
const upload = require('../middleware/upload'); // Importez votre configuration multer

// GET store info
router.get('/', storeInfoController.getStoreInfo);

// UPDATE store info
router.put('/', storeInfoController.updateStoreInfo);

// UPLOAD logo
router.post('/upload-logo', upload.single('logo'), storeInfoController.uploadLogo);

module.exports = router;