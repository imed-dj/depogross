const StoreInfo = require('../models/StoreInfo');
const upload = require('../middleware/upload'); // Importez votre configuration multer

exports.getStoreInfo = async (req, res) => {
    try {
        const storeInfo = await StoreInfo.get();
        res.json(storeInfo || {});
    } catch (error) {
        console.error('Error getting store info:', error);
        res.status(500).json({ error: 'Erreur lors de la récupération des informations du magasin' });
    }
};

exports.updateStoreInfo = async (req, res) => {
    try {
        const { 
            nom, adresse, numero, email, logo,
            show_tva, show_timbre, tva_percentage, timbre_amount,
            show_vendeur, show_vendeur_phone, ticket_footer, invoice_design
        } = req.body;

        await StoreInfo.update({ 
            nom, adresse, numero, email, logo,
            show_tva, show_timbre, tva_percentage, timbre_amount,
            show_vendeur, show_vendeur_phone, ticket_footer, invoice_design
        });

        res.json({ message: 'Informations du magasin mises à jour avec succès' });
    } catch (error) {
        console.error('Error updating store info:', error);
        res.status(500).json({ error: 'Erreur lors de la mise à jour des informations du magasin' });
    }
};

// Nouvelle fonction pour l'upload de logo
exports.uploadLogo = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Aucun fichier téléchargé' });
        }

        // Chemin relatif pour le frontend
        const logoPath = '/uploads/' + req.file.filename;

        res.json({
            logoPath,
            message: 'Logo téléchargé avec succès'
        });
    } catch (error) {
        console.error('Error uploading logo:', error);
        res.status(500).json({ error: 'Erreur lors du téléchargement du logo' });
    }
};