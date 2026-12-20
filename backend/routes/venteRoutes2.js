// routes/venteRoutes.js
const express = require("express");
const router = express.Router();
const venteController = require("../controllers/venteController");

// ✅ Custom/statistics routes FIRST
router.get("/items-sold", venteController.getItemsSold);

// ✅ CRUD ventes
router.post("/", venteController.createVente);
router.get("/", venteController.getAllVentes);
router.get("/:id", venteController.getVenteById);
router.put("/:id", venteController.updateVente);
router.delete("/:id", venteController.deleteVente);

// ✅ Vente items
router.post("/:id/items", venteController.addVenteItem);
router.delete("/items/:itemId", venteController.deleteVenteItem);

module.exports = router;
