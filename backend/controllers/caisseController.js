const Caisse = require('../models/caisseModel');

exports.getCaisses = async (req, res) => {
    try {
        const caisses = await Caisse.getAll();
        res.json({ success: true, data: caisses });
    } catch (error) {
        console.error("❌ Error fetching caisses:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.createCaisse = async (req, res) => {
    try {
        const { nom, initialBalance } = req.body;
        if (!nom) return res.status(400).json({ success: false, message: "Le nom est obligatoire" });
        
        const newCaisse = await Caisse.create(nom, parseFloat(initialBalance) || 0);
        res.status(201).json({ success: true, data: newCaisse });
    } catch (error) {
        console.error("❌ Error creating caisse:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteCaisse = async (req, res) => {
    try {
        const { id } = req.params;
        await Caisse.delete(id);
        res.json({ success: true, message: "Caisse supprimée avec succès" });
    } catch (error) {
        console.error("❌ Error deleting caisse:", error);
        res.status(400).json({ success: false, message: error.message });
    }
};

exports.transfer = async (req, res) => {
    try {
        const { fromId, toId, amount, description } = req.body;
        if (!fromId || !toId || !amount) {
            return res.status(400).json({ success: false, message: "Données de transfert incomplètes" });
        }
        
        await Caisse.transfer(fromId, toId, parseFloat(amount), description);
        res.json({ success: true, message: "Transfert effectué avec succès" });
    } catch (error) {
        console.error("❌ Error during transfer:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getTransferHistory = async (req, res) => {
    try {
        const filters = {
            page: req.query.page,
            per_page: req.query.per_page,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
            fromCaisseId: req.query.fromCaisseId,
            toCaisseId: req.query.toCaisseId
        };
        const history = await Caisse.getTransferHistory(filters);
        res.json({ success: true, ...history });
    } catch (error) {
        console.error("❌ Error fetching transfer history:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteTransfer = async (req, res) => {
    try {
        const { id } = req.params;
        await Caisse.deleteTransfer(id);
        res.json({ success: true, message: "Transfert annulé et supprimé" });
    } catch (error) {
        console.error("❌ Error deleting transfer:", error);
        res.status(400).json({ success: false, message: error.message });
    }
};

exports.adjustBalance = async (req, res) => {
    try {
        const { id } = req.params;
        const { newBalance, reason } = req.body; // reason for logging if needed
        
        await Caisse.setBalance(id, parseFloat(newBalance));
        // We could log this in activity_logs too
        res.json({ success: true, message: "Solde mis à jour avec succès" });
    } catch (error) {
        console.error("❌ Error adjusting balance:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};
