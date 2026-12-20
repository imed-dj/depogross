const fournisseurModel = require('../models/fournisseurModel');

// Get all suppliers
exports.getAllFournisseurs = async (req, res) => {
    try {
        const fournisseurs = await fournisseurModel.getAllFournisseurs();
        res.json(fournisseurs);
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la récupération des fournisseurs' });
    }
};

// Get single supplier
exports.getFournisseurById = async (req, res) => {
    try {
        const fournisseur = await fournisseurModel.getFournisseurById(req.params.id);
        if (!fournisseur) {
            return res.status(404).json({ error: 'Fournisseur introuvable' });
        }
        res.json(fournisseur);
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la récupération du fournisseur' });
    }
};

// Create supplier
exports.createFournisseur = async (req, res) => {
    try {
        const id = await fournisseurModel.createFournisseur(req.body);
        res.status(201).json({ id, message: 'Fournisseur créé avec succès' });
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la création du fournisseur' });
    }
};

// Update supplier
exports.updateFournisseur = async (req, res) => {
    try {
        const updated = await fournisseurModel.updateFournisseur(req.params.id, req.body);
        if (!updated) {
            return res.status(404).json({ error: 'Fournisseur introuvable' });
        }
        res.json({ message: 'Fournisseur mis à jour avec succès' });
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la mise à jour du fournisseur' });
    }
};

// Delete supplier
exports.deleteFournisseur = async (req, res) => {
    try {
        const deleted = await fournisseurModel.deleteFournisseur(req.params.id);
        if (!deleted) {
            return res.status(404).json({ error: 'Fournisseur introuvable' });
        }
        res.json({ message: 'Fournisseur supprimé avec succès' });
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la suppression du fournisseur' });
    }
};

// Get supplier credit
exports.getFournisseurCredit = async (req, res) => {
    try {
        const credit = await fournisseurModel.getFournisseurCredit(req.params.id);
        if (credit === null) {
            return res.status(404).json({ error: 'Fournisseur introuvable' });
        }
        res.json({ fournisseurId: req.params.id, credit });
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la récupération du crédit' });
    }
};

// Update supplier credit
exports.updateFournisseurCredit = async (req, res) => {
    try {
        const { credit } = req.body;
        if (credit === undefined) {
            return res.status(400).json({ error: 'Le champ credit est requis' });
        }

        const updated = await fournisseurModel.updateFournisseurCredit(req.params.id, credit);
        if (!updated) {
            return res.status(404).json({ error: 'Fournisseur introuvable' });
        }

        res.json({ message: 'Crédit mis à jour avec succès', fournisseurId: req.params.id, credit });
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la mise à jour du crédit' });
    }
};
// Add versement for supplier
exports.addVersement = async (req, res) => {
    try {
        const { amount, description } = req.body;
        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'Le montant est requis et doit être positif' });
        }

        await fournisseurModel.addVersement(req.params.id, parseFloat(amount), description);
        const credit = await fournisseurModel.getFournisseurCredit(req.params.id);

        res.json({ message: 'Paiement enregistré avec succès', currentCredit: credit });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Get supplier with credit history
exports.getFournisseurWithHistory = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const fournisseur = await fournisseurModel.getFournisseurWithCreditHistory(req.params.id, startDate, endDate);
        if (!fournisseur) {
            return res.status(404).json({ error: 'Fournisseur introuvable' });
        }
        res.json(fournisseur);
    } catch (err) {
        res.status(500).json({ error: 'Erreur lors de la récupération de l\'historique' });
    }
};

// Delete history entry
exports.deleteHistoryEntry = async (req, res) => {
    try {
        await fournisseurModel.deleteCreditHistoryEntry(req.params.entryId);
        res.json({ success: true, message: 'Entrée supprimée avec succès' });
    } catch (err) {
        console.error('Error deleting history entry:', err);
        res.status(500).json({ error: err.message });
    }
};
