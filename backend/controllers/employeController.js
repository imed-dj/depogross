const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db"); // your DB connection
const EmployeModel = require("../models/employeModel");

const JWT_SECRET = "secret123"; // ⚠️ use .env in production

// Register new employee
exports.register = async (req, res) => {
    try {
        const { username, password, vente_stock, achat_produit, hide_benefit, telephone } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: "Username & password required" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await db.query(
            "INSERT INTO employes (username, password, vente_stock, achat_produit, hide_benefit, telephone) VALUES (?, ?, ?, ?, ?, ?)",
            [username, hashedPassword, vente_stock || 0, achat_produit || 0, hide_benefit || 0, telephone || null]
        );

        res.json({ message: "Employé créé avec succès", id: result.insertId });
    } catch (err) {
        console.error("Register error:", err);
        res.status(500).json({ message: "Erreur lors de l'inscription" });
    }
};

// Login
exports.login = async (req, res) => {
    try {
        const { username, password } = req.body;

        const [rows] = await db.query("SELECT * FROM employes WHERE username = ?", [username]);

        if (rows.length === 0) {
            return res.status(400).json({ message: "Utilisateur introuvable" });
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(400).json({ message: "Mot de passe incorrect" });
        }

        const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET);

        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                vente_stock: user.vente_stock,
                achat_produit: user.achat_produit,
                hide_benefit: user.hide_benefit,
                telephone: user.telephone,
            }
        });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ message: "Erreur lors de la connexion" });
    }
};

// Get all employees
exports.getEmployes = async (req, res) => {
    try {
        const [rows] = await db.query("SELECT id, username, vente_stock, achat_produit, hide_benefit, telephone, credit FROM employes");
        res.json(rows);
    } catch (err) {
        console.error("Get employes error:", err);
        res.status(500).json({ message: "Erreur lors de la récupération" });
    }
};

// Update
exports.updateEmploye = async (req, res) => {
    try {
        const { id } = req.params;
        const { username, password, vente_stock, achat_produit, hide_benefit, telephone } = req.body;

        let query = "UPDATE employes SET username=?, vente_stock=?, achat_produit=?, hide_benefit=?, telephone=?";
        let values = [username, vente_stock, achat_produit, hide_benefit, telephone];

        if (password) {
            const hashedPassword = await bcrypt.hash(password, 10);
            query += ", password=?";
            values.push(hashedPassword);
        }

        query += " WHERE id=?";
        values.push(id);

        await db.query(query, values);

        res.json({ message: "Employé mis à jour avec succès" });
    } catch (err) {
        console.error("Update error:", err);
        res.status(500).json({ message: "Erreur lors de la mise à jour" });
    }
};

// Delete
exports.deleteEmploye = async (req, res) => {
    try {
        const { id } = req.params;
        await db.query("DELETE FROM employes WHERE id = ?", [id]);
        res.json({ message: "Employé supprimé avec succès" });
    } catch (err) {
        console.error("Delete error:", err);
        res.status(500).json({ message: "Erreur lors de la suppression" });
    }
};

// Credit & History
exports.getEmployeCreditHistory = async (req, res) => {
    try {
        const { id } = req.params;
        const { startDate, endDate } = req.query;
        const history = await EmployeModel.getHistory(id, startDate, endDate);
        const employe = await EmployeModel.getById(id);
        res.json({
            history,
            current_credit: employe ? employe.credit : 0
        });
    } catch (err) {
        console.error("Get history error:", err);
        res.status(500).json({ message: "Erreur lors de la récupération de l'historique" });
    }
};

exports.addEmployePayment = async (req, res) => {
    try {
        const { id } = req.params;
        const { amount, description } = req.body;
        
        if (!amount || amount <= 0) {
            return res.status(400).json({ message: "Montant invalide" });
        }

        await EmployeModel.addVersement(id, amount, description);
        res.json({ message: "Versement enregistré avec succès" });
    } catch (err) {
        console.error("Add payment error:", err);
        res.status(500).json({ message: "Erreur lors de l'enregistrement du versement" });
    }
};

exports.updateEmployeCredit = async (req, res) => {
    try {
        const { id } = req.params;
        const { amount: rawAmount, action, description } = req.body;
        const amount = Number(rawAmount) || 0;
        
        if (action === 'add') {
            await EmployeModel.addCredit(id, amount, description, null, 'ajustement');
        } else if (action === 'deduct') {
            await EmployeModel.addVersement(id, amount, description, 'ajustement');
        } else if (action === 'verssment') {
            await EmployeModel.addVersement(id, amount, description, 'verssment');
        } else {
            await EmployeModel.setCredit(id, amount, description);
        }
        
        res.json({ message: "Crédit mis à jour avec succès" });
    } catch (err) {
        console.error("Update credit error:", err);
        res.status(500).json({ message: "Erreur lors de la mise à jour du crédit" });
    }
};

exports.deleteHistoryRecord = async (req, res) => {
    try {
        const { id } = req.params; // history item id
        await EmployeModel.deleteHistoryRecord(id);
        res.json({ message: "Opération annulée avec succès" });
    } catch (err) {
        console.error("Delete history error:", err);
        res.status(500).json({ message: "Erreur lors de l'annulation" });
    }
};
