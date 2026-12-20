const express = require('express');
const router = express.Router();
const produitController = require('../controllers/produitController');
const upload = require('../middleware/upload');

router.get('/', produitController.getAllProduits);
router.get('/paginated', produitController.getProduitsPaginated);
router.get('/:id', produitController.getProduit);
router.post('/', upload.single('photo'), produitController.createProduit);
router.put('/:id', upload.single('photo'), produitController.updateProduit);
router.delete('/:id', produitController.deleteProduit);

// favorites
router.post('/:id/favorite', produitController.toggleFavorite);
router.put('/:id/favorite', produitController.makeFavorite);
router.delete('/:id/favorite', produitController.removeFavorite);

// category
router.put('/:id/category', produitController.changeCategory);

router.get('/debug/uploads', produitController.debugUploads);

// code-barre & images
router.get('/generate/code-barre', produitController.generateCodeBarre);
router.get('/uploads/:filename', produitController.serveImage);

// ✅ Export Excel
router.get('/export/excel', produitController.exportProduitsExcel);

// ✅ Import Excel (upload fichier .xlsx)
router.post('/import/excel', upload.single('file'), produitController.importProduitsExcel);

module.exports = router;
