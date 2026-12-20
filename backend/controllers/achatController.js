const achatModel = require('../models/achatModel');

// ==================== CONTROLLER (achatController.js) ====================
exports.getAchats = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const offset = (page - 1) * 50;
        const etat = req.query.etat || null;
        const search = req.query.search || null;
        const fournisseur = req.query.fournisseur || null;
        const dateFrom = req.query.date_from || null;
        const dateTo = req.query.date_to || null;
        const prixMin = req.query.prix_min ? parseFloat(req.query.prix_min) : null;
        const prixMax = req.query.prix_max ? parseFloat(req.query.prix_max) : null;

        const achats = await achatModel.getAllAchats({
            offset,
            etat_paiement: etat,
            search,
            fournisseur_id: fournisseur,
            date_from: dateFrom,
            date_to: dateTo,
            prix_min: prixMin,
            prix_max: prixMax
        });

        res.json({
            page,
            per_page: 50,
            results: achats
        });
    } catch (err) {
        console.error('Error fetching achats:', err);
        res.status(500).json({ error: 'Failed to fetch achats' });
    }
};
// ---------------- GET ACHAT BY ID ----------------
exports.getAchatById = async (req, res) => {
    try {
        const id = req.params.id;
        const achat = await achatModel.getAchatById(id);
        if (!achat || !achat.achat) {
            return res.status(404).json({ error: 'Achat not found' });
        }
        res.json(achat);
    } catch (err) {
        console.error('Error fetching achat by ID:', err);
        res.status(500).json({ error: 'Failed to fetch achat' });
    }
};

// ---------------- CREATE ACHAT ----------------
exports.createAchat = async (req, res) => {
    try {
        const { achat, items } = req.body;

        if (!achat) return res.status(400).json({ error: 'Champ "achat" manquant' });
        if (!items || items.length === 0) return res.status(400).json({ error: 'Au moins un item est requis' });

        const { date_achat, etat_paiement, montant_paye, fournisseur_id, prix_total } = achat;

        if (!date_achat || !fournisseur_id) {
            return res.status(400).json({ error: 'Date et fournisseur requis' });
        }

        const achatId = await achatModel.createAchat({
            date_achat,
            etat_paiement,
            montant_paye,
            fournisseur_id,
            prix_total,
            items // Pass items here
        });

        res.status(201).json({
            success: true,
            message: 'Achat créé avec succès',
            achatId
        });

    } catch (err) {
        console.error('Error creating achat:', err);
        res.status(500).json({ error: 'Erreur lors de la création de l\'achat' });
    }
};

// ---------------- UPDATE ACHAT ----------------
// ---------------- UPDATE ACHAT ----------------
exports.updateAchat = async (req, res) => {
    try {
        const id = req.params.id;
        const { achat, items } = req.body;

        // Log the incoming data
        console.log("Data received from frontend:", JSON.stringify(req.body, null, 2));

        if (!achat) return res.status(400).json({ error: "Le champ 'achat' est requis." });

        const { date_achat, etat_paiement, montant_paye, fournisseur_id, prix_total } = achat;

        const existing = await achatModel.getAchatById(id);
        if (!existing || !existing.achat) {
            return res.status(404).json({ error: 'Achat non trouvé' });
        }

        // Use the prix_total from the request, not the existing one
        // Perform the update in a single atomic transaction via the model
        await achatModel.updateAchat(id, {
            date_achat,
            etat_paiement,
            montant_paye,
            fournisseur_id,
            prix_total,
            items // Pass items here to be handled inside the transaction
        });

        res.json({ message: 'Achat et items mis à jour avec succès' });

    } catch (err) {
        console.error('Error updating achat:', err);
        res.status(500).json({ error: 'Erreur lors de la mise à jour de l\'achat' });
    }
};
// ---------------- DELETE ACHAT ----------------
exports.deleteAchat = async (req, res) => {
    try {
        const id = req.params.id;

        // Check if achat exists
        const existing = await achatModel.getAchatById(id);
        if (!existing || !existing.achat) {
            return res.status(404).json({ error: 'Achat non trouvé' });
        }

        // Delete the achat
        await achatModel.deleteAchat(id);

        res.json({ message: 'Achat supprimé avec succès' });

    } catch (err) {
        console.error('Error deleting achat:', err);
        res.status(500).json({ error: 'Erreur lors de la suppression de l\'achat' });
    }
};