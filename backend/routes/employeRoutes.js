const express = require("express");
const router = express.Router();
const employeController = require("../controllers/employeController");

// Auth
router.post("/register", employeController.register);
router.post("/login", employeController.login);

// CRUD
router.get("/", employeController.getEmployes);
router.put("/:id", employeController.updateEmploye);
router.delete("/:id", employeController.deleteEmploye);

// Credit & History
router.get("/:id/history", employeController.getEmployeCreditHistory);
router.post("/:id/payment", employeController.addEmployePayment);
router.put("/:id/credit", employeController.updateEmployeCredit);
router.delete("/history/:id", employeController.deleteHistoryRecord);

module.exports = router;
