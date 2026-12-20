const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel'); // ← the one we created earlier

const JWT_SECRET = 'your-secret-key';

exports.login = async (req, res) => {
    const { username, password } = req.body;

    try {
        const user = await userModel.getUserByUsername(username);

        if (!user) {
            return res.status(401).json({ message: 'Invalid username or password' });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid username or password' });
        }

        // Generate JWT including user info
        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                role: user.role
            },
            JWT_SECRET
        );

        return res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                username: user.username,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};


exports.adminUpdateUser = async (req, res) => {
    const { id } = req.params;
    let { username, password } = req.body;

    try {
        if (password) {
            password = await bcrypt.hash(password, 10);
        }

        const success = await userModel.adminUpdateUser(id, { username, password });

        if (!success) {
            return res.status(404).json({ message: 'User not found or update failed' });
        }

        res.json({ message: 'User updated successfully' });
    } catch (error) {
        console.error('Admin update error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};
exports.getUserById = async (req, res) => {
    const { id } = req.params;

    try {
        const user = await userModel.getUserById(id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json(user);
    } catch (error) {
        console.error('Get user by ID error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Dans authController.js
exports.getCurrentUser = async (req, res) => {
    try {
        // req.user est défini par le middleware auth après vérification du token
        const user = await userModel.getUserById(req.user.id);

        if (!user) {
            return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }

        // Ne renvoyez pas le mot de passe
        const { password, ...userWithoutPassword } = user;
        res.json(userWithoutPassword);
    } catch (error) {
        console.error('Get current user error:', error);
        res.status(500).json({ message: 'Erreur serveur interne' });
    }
};