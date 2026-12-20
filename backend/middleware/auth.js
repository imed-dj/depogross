const jwt = require('jsonwebtoken');
const JWT_SECRET = 'your-secret-key'; // Doit correspondre à celui dans authController

const auth = (req, res, next) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({ message: 'Accès non autorisé. Token manquant.' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { id, username, role }
        next();
    } catch (error) {
        res.status(401).json({ message: 'Token invalide.' });
    }
};
exports.authMiddleware = (req, res, next) => {
    const token = req.headers["authorization"];
    if (!token) return res.status(401).json({ error: "Accès refusé" });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "supersecret");
        req.user = decoded;
        next();
    } catch {
        res.status(401).json({ error: "Token invalide" });
    }
};

// Only vente/stock users
exports.requireVenteStock = (req, res, next) => {
    if (req.user.vente_stock) return next();
    return res.status(403).json({ error: "Accès refusé (vente/stock)" });
};

// Only achat/produit users
exports.requireAchatProduit = (req, res, next) => {
    if (req.user.achat_produit) return next();
    return res.status(403).json({ error: "Accès refusé (achat/produit)" });
};

module.exports = auth;