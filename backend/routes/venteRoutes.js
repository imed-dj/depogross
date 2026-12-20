// routes/venteRoutes.js
const express = require("express");
const router = express.Router();
const venteController = require("../controllers/venteController");

// ✅ Custom/statistics routes FIRST
router.get("/items-sold", venteController.getItemsSold);
router.get("/items-sold-details", venteController.getItemsSoldDetails);

// ✅ CRUD ventes
router.post("/", venteController.createVente);
router.get("/", venteController.getAllVentes);
router.get("/:id", venteController.getVenteById);
router.put("/:id", venteController.updateVente);
router.delete("/:id", venteController.deleteVente);
router.post("/:id/validate", venteController.validateVente);
router.post("/bulk", venteController.bulkProcessVentes);

// ✅ Vente items
router.post("/:id/items", venteController.addVenteItem);
router.delete("/items/:itemId", venteController.deleteVenteItem);

// Routes pour les bénéfices
router.get('/:id/benefice', venteController.getVenteBenefice);
router.get('/stats/benefice', venteController.getBeneficeByDate);
router.post('/profits-bulk', venteController.getBulkProfits);
module.exports = router;
