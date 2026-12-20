const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const auth = require('../middleware/auth'); // Vous aurez besoin de ce middleware

router.post('/login', authController.login);
router.put('/admin/users/:id', authController.adminUpdateUser);
router.get('/admin/users/:id', authController.getUserById);
router.get('/me', auth, authController.getCurrentUser); // ← Ajoutez cette route

module.exports = router;