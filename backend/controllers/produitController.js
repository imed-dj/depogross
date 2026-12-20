const produitModel = require('../models/produitModel');
const { generateUniqueCodeBarre } = require('../utils/codeBarre');
const upload = require('../middleware/upload');
const path = require('path'); // ⚡️ tu avais oublié d'importer path
const ExcelJS = require('exceljs'); // ✅ import exceljs
const fs = require('fs');

// ---------------- GET ALL (with search query) ----------------
exports.getAllProduits = async (req, res) => {
    try {
        const search = req.query.search || "";
        const category = req.query.category || "";
        const favorite = req.query.favorite || "";

        console.log("Request query params:", req.query);

        const produits = await produitModel.getAllProduits(search, category, favorite);
        res.json(produits);
    } catch (err) {
        console.error('❌ ERREUR SQL GET PRODUITS:', err);
        res.status(500).json({ error: err.message });
    }
};

// ---------------- GET PAGINATED (New quick route) ----------------
exports.getProduitsPaginated = async (req, res) => {
    try {
        const { page = 1, limit = 40, search = "", category = "", favorite = "" } = req.query;
        console.log("Paginated request params:", { page, limit, search, category, favorite });
        const result = await produitModel.getProduitsPaginated({ page, limit, search, category, favorite });
        res.json(result);
    } catch (err) {
        console.error('❌ ERREUR GET PAGINATED PRODUITS:', err);
        res.status(500).json({ error: err.message });
    }
};
// ---------------- GET BY ID or Code-barre or Reference ----------------
exports.getProduit = async (req, res) => {
    try {
        const produit = await produitModel.getProduitByIdOrCode(req.params.id);
        res.json(produit);
    } catch (err) {
        console.error('❌ ERREUR SQL GET PRODUIT:', err);
        res.status(404).json({ error: 'Produit introuvable' });
    }
};



// ---------------- SERVIR LES IMAGES ----------------
exports.serveImage = async (req, res) => {
    try {
        const filename = req.params.filename;
        const imagePath = path.join(upload.uploadDir, filename);



        // Vérifier si le fichier existe
        if (!fs.existsSync(imagePath)) {
            console.log('❌ Image not found:', imagePath);
            return res.status(404).json({ error: 'Image non trouvée' });
        }

        // Définir le type de contenu
        const ext = path.extname(filename).toLowerCase();
        const mimeTypes = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.webp': 'image/webp'
        };

        res.setHeader('Content-Type', mimeTypes[ext] || 'image/jpeg');
        res.sendFile(imagePath);

    } catch (err) {
        console.error('❌ SERVE IMAGE ERROR:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
};



// ---------------- CREATE ----------------
exports.createProduit = async (req, res) => {
    try {
        let { nom, prix_achat, prix_vente, prix_vente_2, code_barre, reference, favorite, category_id } = req.body;

        // Handle photo upload
        let photo = null;
        if (req.file) {
            // Stocker seulement le nom du fichier
            photo = req.file.filename;
        }

        // Convertir les valeurs vides
        prix_achat = prix_achat === '' ? 0 : parseFloat(prix_achat) || 0;
        prix_vente = prix_vente === '' ? 0 : parseFloat(prix_vente) || 0;
        prix_vente_2 = prix_vente_2 === '' ? 0 : parseFloat(prix_vente_2) || 0;
        reference = reference === '' ? null : reference;
        category_id = category_id === '' ? null : category_id;

        if (!code_barre) {
            code_barre = await generateUniqueCodeBarre();
        }

        const id = await produitModel.createProduit({
            nom,
            prix_achat,
            prix_vente,
            prix_vente_2,
            code_barre,
            reference,
            photo,
            favorite,
            category_id
        });

        res.status(201).json({
            id,
            nom,
            prix_achat,
            prix_vente,
            prix_vente_2,
            code_barre,
            reference,
            photo,
            favorite: favorite || 0,
            category_id: category_id || null
        });
    } catch (err) {
        console.error('❌ CREATE PRODUIT ERROR:', err);
        res.status(500).json({ error: 'Échec de la création du produit' });
    }
};

// ... (gardez le reste de votre code existant)
// ---------------- UPDATE ----------------
exports.updateProduit = async (req, res) => {
    try {
        let {
            nom,
            prix_achat,
            prix_vente,
            prix_vente_2,
            code_barre,
            reference,
            favorite,
            category_id
        } = req.body;

        // 🧹 Convertir les champs numériques correctement
        prix_achat = parseFloat(prix_achat) || 0;
        prix_vente = parseFloat(prix_vente) || 0;
        prix_vente_2 = parseFloat(prix_vente_2) || 0;

        // 🧩 Get existing product to preserve fields if not provided
        const existingProduct = await produitModel.getProduitByIdOrCode(req.params.id);
        if (!existingProduct) {
            return res.status(404).json({ error: 'Produit introuvable' });
        }

        // Si favorite n'est pas fourni, on garde l'ancien
        favorite = (favorite !== undefined && favorite !== null && favorite !== '')
            ? (parseInt(favorite) || 0)
            : existingProduct.favorite;

        // 🧩 Nettoyer le category_id (évite '' ou texte)
        if (category_id === '' || category_id === undefined || category_id === null) {
            category_id = null;
        } else {
            category_id = parseInt(category_id);
            if (isNaN(category_id)) category_id = null;
        }

        // 📸 Gestion de la photo (seulement le nom du fichier)
        let photo = null;
        if (req.file) {
            photo = req.file.filename;
        } else if (req.body.remove_photo === 'true' || req.body.remove_photo === true) {
            photo = null;
        } else {
            photo = existingProduct.photo;
        }

        // 🛠️ Mise à jour du produit
        const updated = await produitModel.updateProduit(req.params.id, {
            nom,
            prix_achat,
            prix_vente,
            prix_vente_2,
            code_barre,
            reference,
            photo,
            favorite,
            category_id
        });

        if (!updated) {
            return res.status(404).json({ error: 'Produit introuvable' });
        }

        res.json({ message: '✅ Produit mis à jour avec succès' });
    } catch (err) {
        console.error('❌ UPDATE PRODUIT ERROR:', err);
        res.status(500).json({ error: 'Échec de la mise à jour du produit' });
    }
};

// ---------------- UPDATE PHOTO ONLY ----------------
exports.updateProduitPhoto = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Aucune image fournie' });
        }

        const isSnapshot = __dirname.includes('snapshot');
        let photo = isSnapshot ? req.file.path : `/uploads/${req.file.filename}`;

        const updated = await produitModel.updateProduitPhoto(req.params.id, photo);

        if (!updated) return res.status(404).json({ error: 'Produit introuvable' });
        res.json({ message: 'Photo mise à jour avec succès', photo });
    } catch (err) {
        console.error('❌ UPDATE PRODUIT PHOTO ERROR:', err);
        res.status(500).json({ error: 'Échec de la mise à jour de la photo' });
    }
};

// ---------------- DELETE ----------------
exports.deleteProduit = async (req, res) => {
    try {
        const deleted = await produitModel.deleteProduit(req.params.id);

        if (!deleted) {
            return res.status(404).json({ error: 'Produit introuvable' });
        }

        res.json({ message: 'Produit supprimé avec succès' });
    } catch (err) {
        if (err.code === 'PRODUCT_IN_STOCK') {
            return res.status(400).json({ error: err.message });
        }

        console.error('❌ DELETE PRODUIT ERROR:', err);
        res.status(500).json({ error: 'Erreur lors de la suppression du produit' });
    }
};

// ✅ Nouvelle route : générer un code-barre unique
exports.generateCodeBarre = async (req, res) => {
    try {
        const code = await generateUniqueCodeBarre();
        res.json({ code_barre: code });
    } catch (err) {
        console.error("❌ ERROR GENERATE CODE BARRE:", err);
        res.status(500).json({ error: "Impossible de générer un code-barre" });
    }
};
exports.serveImage = async (req, res) => {
    try {
        const filename = req.params.filename;
        const imagePath = path.join(upload.uploadDir, filename);



        // Vérifier si le fichier existe
        if (!fs.existsSync(imagePath)) {
            console.log('❌ Image not found:', imagePath);
            return res.status(404).json({ error: 'Image non trouvée' });
        }

        // Définir le type de contenu
        const ext = path.extname(filename).toLowerCase();
        const mimeTypes = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.webp': 'image/webp'
        };

        res.setHeader('Content-Type', mimeTypes[ext] || 'image/jpeg');
        res.sendFile(imagePath);

    } catch (err) {
        console.error('❌ SERVE IMAGE ERROR:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
};
// ---------------- FAVORITES ----------------
exports.makeFavorite = async (req, res) => {
    try {
        const updated = await produitModel.makeFavorite(req.params.id);
        if (!updated) return res.status(404).json({ error: 'Produit introuvable' });
        res.json({ message: 'Produit marqué comme favori' });
    } catch (err) {
        console.error('❌ MAKE FAVORITE ERROR:', err);
        res.status(500).json({ error: 'Impossible de définir le favori' });
    }
};

exports.removeFavorite = async (req, res) => {
    try {
        const updated = await produitModel.removeFavorite(req.params.id);
        if (!updated) return res.status(404).json({ error: 'Produit introuvable' });
        res.json({ message: 'Produit retiré des favoris' });
    } catch (err) {
        console.error('❌ REMOVE FAVORITE ERROR:', err);
        res.status(500).json({ error: 'Impossible de retirer le favori' });
    }
};

exports.toggleFavorite = async (req, res) => {
    try {
        const newFavorite = await produitModel.toggleFavorite(req.params.id);
        if (newFavorite === null) return res.status(404).json({ error: 'Produit introuvable' });
        res.json({ favorite: newFavorite });
    } catch (err) {
        console.error('❌ TOGGLE FAVORITE ERROR:', err);
        res.status(500).json({ error: 'Impossible de modifier le favori' });
    }
};

// ---------------- CHANGE CATEGORY ----------------
exports.changeCategory = async (req, res) => {
    try {
        const { category_id } = req.body;
        const updated = await produitModel.changeCategory(req.params.id, category_id);
        if (!updated) return res.status(404).json({ error: 'Produit introuvable' });
        res.json({ message: 'Catégorie mise à jour avec succès' });
    } catch (err) {
        console.error('❌ CHANGE CATEGORY ERROR:', err);
        res.status(500).json({ error: 'Impossible de changer la catégorie' });
    }
};


exports.exportProduitsExcel = async (req, res) => {
    try {
        const produits = await produitModel.getAllProduits();

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Produits');

        // En-têtes
        worksheet.columns = [
            { header: 'ID', key: 'id', width: 10 },
            { header: 'Nom', key: 'nom', width: 30 },
            { header: 'Prix Achat', key: 'prix_achat', width: 15 },
            { header: 'Prix Vente', key: 'prix_vente', width: 15 },
            { header: 'Prix Vente 2', key: 'prix_vente_2', width: 15 },
            { header: 'Code Barre', key: 'code_barre', width: 20 },
            { header: 'Référence', key: 'reference', width: 20 },
            { header: 'Favorite', key: 'favorite', width: 10 },
            { header: 'Catégorie', key: 'category_name', width: 20 },
            { header: 'Stock', key: 'total_quantite', width: 15 }
        ];

        // Données
        produits.forEach(p => {
            worksheet.addRow(p);
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=produits.xlsx');

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error('❌ EXPORT EXCEL ERROR:', err);
        res.status(500).json({ error: 'Erreur lors de l’export Excel' });
    }
};
exports.importProduitsExcel = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Aucun fichier fourni' });
        }

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.readFile(req.file.path);

        const worksheet = workbook.worksheets[0];
        if (!worksheet) {
            return res.status(400).json({ error: 'Feuille Excel vide ou invalide' });
        }

        let importedCount = 0;
        let skippedCount = 0;
        const errors = [];

        // Commence à la 2e ligne (ignore l’en-tête)
        for (let i = 2; i <= worksheet.rowCount; i++) {
            const row = worksheet.getRow(i);

            // Lecture sécurisée (null si invalide)
            const nom = row.getCell(1).value?.toString().trim() || null;
            const prix_achat = Number(row.getCell(2).value) || 0;
            const prix_vente = Number(row.getCell(3).value) || 0;
            const prix_vente_2 = Number(row.getCell(4).value) || 0;
            const code_barre = row.getCell(5).value?.toString().trim() || null;
            const reference = row.getCell(6).value?.toString().trim() || null;
            const favorite = Number(row.getCell(7).value) || 0;
            const category_id = null; // tu peux mapper plus tard

            // Ignore les lignes sans nom
            if (!nom) {
                skippedCount++;
                errors.push({ row: i, message: "Nom manquant" });
                continue;
            }

            try {
                await produitModel.createProduit({
                    nom,
                    prix_achat,
                    prix_vente,
                    prix_vente_2,
                    code_barre,
                    reference,
                    favorite,
                    photo: null,
                    category_id,
                });
                importedCount++;
            } catch (err) {
                skippedCount++;
                errors.push({
                    row: i,
                    nom,
                    message: err.message,
                });
                continue;
            }
        }

        res.json({
            message: `✅ ${importedCount} produits importés, ❌ ${skippedCount} ignorés`,
            errors,
        });
    } catch (err) {
        console.error("❌ IMPORT EXCEL ERROR:", err);
        res.status(500).json({ error: "Erreur lors de l’import Excel" });
    }
};

// Dans produitController.js - AJOUTEZ CE TEST
exports.debugUploads = async (req, res) => {
    try {
        const fs = require('fs');
        const path = require('path');
        const uploadDir = require('../middleware/upload').uploadDir;

        console.log('🔍 DEBUG UPLOADS:');
        console.log('Upload Directory:', uploadDir);
        console.log('Directory exists:', fs.existsSync(uploadDir));

        let files = [];
        if (fs.existsSync(uploadDir)) {
            files = fs.readdirSync(uploadDir);
            console.log('Files found:', files);
        }

        // Vérifier le fichier spécifique
        const testFile = '1761327014782.jpg';
        const testFilePath = path.join(uploadDir, testFile);
        const fileExists = fs.existsSync(testFilePath);

        console.log('Testing file:', testFile);
        console.log('Full path:', testFilePath);
        console.log('File exists:', fileExists);

        res.json({
            uploadDir,
            directoryExists: fs.existsSync(uploadDir),
            filesInDirectory: files,
            testFile: {
                name: testFile,
                path: testFilePath,
                exists: fileExists
            }
        });

    } catch (err) {
        console.error('❌ DEBUG ERROR:', err);
        res.status(500).json({ error: err.message });
    }
};