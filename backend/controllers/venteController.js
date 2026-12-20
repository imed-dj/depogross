const venteService = require("../models/venteModel");
const logger = require("../utils/logger");

// -------------------- CREATE VENTE --------------------
exports.createVente = async (req, res) => {
    try {
        const id = await venteService.createVente(req.body);
        res.status(201).json({ success: true, id });
    } catch (err) {
        console.error("❌ Error creating vente:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- GET ALL VENTES --------------------
exports.getAllVentes = async (req, res) => {
    try {
        const query = {
            ...req.query,
            getStats: req.query.getStats === 'true' // Convert string to boolean
        };
        const ventes = await venteService.getAllVentes(query);
        res.json(ventes);
    } catch (err) {
        console.error("❌ Error fetching ventes:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- GET ONE VENTE --------------------
exports.getVenteById = async (req, res) => {
    try {
        const vente = await venteService.getVenteById(req.params.id);
        if (!vente) return res.status(404).json({ success: false, message: "Vente not found" });
        res.json(vente);
    } catch (err) {
        console.error("❌ Error fetching vente:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- UPDATE VENTE --------------------
exports.updateVente = async (req, res) => {
    try {
        const { id } = req.params;
        const { user_id, user_name } = req.query;
        
        // Fetch OLD sale details BEFORE updating
        let oldVente = null;
        if (user_id) {
            try {
                oldVente = await venteService.getVenteById(id);
            } catch (e) {
                console.warn("Could not fetch old vente for logging:", e.message);
            }
        }
        
        await venteService.updateVente(id, req.body);
        
        // Build detailed comparison log
        if (user_id) {
            const lines = [`Modification de la vente #${id}`];
            
            // Old data
            if (oldVente && oldVente.vente) {
                const oldTotal = oldVente.vente.prix_total;
                const newTotal = req.body.prix_total;
                lines.push(`\nAncien total: ${oldTotal} DA → Nouveau total: ${newTotal} DA`);
                lines.push(`Type: ${oldVente.vente.type} → ${req.body.type || oldVente.vente.type}`);
            }
            
            // Old articles
            if (oldVente && oldVente.items && oldVente.items.length > 0) {
                lines.push(`\n--- Anciens articles ---`);
                oldVente.items.forEach(item => {
                    const tailles = item.tailles && item.tailles.length > 0
                        ? ` [${item.tailles.map(t => `${t.quantite}x ${t.taille}`).join(', ')}]`
                        : '';
                    lines.push(`  ${item.quantite}x ${item.produit_nom} (${item.prix_unitaire} DA)${tailles}`);
                });
            }
            
            // New articles
            if (req.body.items && req.body.items.length > 0) {
                lines.push(`\n--- Nouveaux articles ---`);
                req.body.items.forEach(item => {
                    const tailles = item.tailles && item.tailles.length > 0
                        ? ` [${item.tailles.map(t => `${t.quantite}x ${t.taille}`).join(', ')}]`
                        : '';
                    lines.push(`  ${item.quantite}x Produit#${item.produit_id} (${item.prix_unitaire} DA)${tailles}`);
                });
            }
            
            await logger.logActivity(user_id, user_name, 'EDIT_VENTE', lines.join('\n'));
        }
        
        res.json({ success: true, message: "Vente updated" });
    } catch (err) {
        console.error("❌ Error updating vente:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- DELETE VENTE --------------------
exports.deleteVente = async (req, res) => {
    try {
        const { id } = req.params;
        const { user_id, user_name } = req.query;

        // Fetch old details to log properly
        const oldVente = await venteService.getVenteById(id);
        
        await venteService.deleteVente(id);
        
        // Log Activity
        if (user_id && oldVente) {
             const totalAmount = oldVente.vente ? oldVente.vente.prix_total : 0;
             const itemsList = oldVente.items && oldVente.items.length > 0 
                ? oldVente.items.map(i => `${i.quantite}x ${i.produit_nom} (${i.prix_unitaire} DA)`).join(', ') 
                : 'Aucun article';
             const desc = `Suppression de la vente #${id}. Montant: ${totalAmount} DA. Articles: ${itemsList}`;
             await logger.logActivity(user_id, user_name, 'DELETE_VENTE', desc);
        }

        res.json({ success: true, message: "Vente deleted" });
    } catch (err) {
        console.error("❌ Error deleting vente:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- ADD ITEM --------------------
exports.addVenteItem = async (req, res) => {
    try {
        const vente_id = req.params.id;
        const { produit_id, quantite_totale, quantite, prix_unitaire, prix_total, tailles } = req.body;

        const pu = req.body.prix_unitaire;
        const itemData = {
            vente_id: parseInt(vente_id),
            produit_id: parseInt(produit_id),
            quantite: Number(quantite_totale || quantite) || 0,
            prix_unitaire: (pu !== undefined && pu !== null && pu !== '') ? Number(pu) : null,
            prix_total: Number(prix_total) || 0,
            tailles: tailles || []
        };

        const itemId = await venteService.addVenteItem(itemData);
        res.status(201).json({ success: true, itemId });
    } catch (err) {
        console.error("❌ Error adding item:", err);
        // Stock errors get 422 Unprocessable Entity — not a server crash
        const isStockError = err.message && (
            err.message.includes('insuffisant') ||
            err.message.includes('INSUFFICIENT_STOCK')
        );
        res.status(isStockError ? 422 : 500).json({
            success: false,
            message: err.message
        });
    }
};

// -------------------- DELETE ITEM --------------------
exports.deleteVenteItem = async (req, res) => {
    try {
        await venteService.deleteVenteItem(req.params.itemId);
        res.json({ success: true, message: "Item deleted" });
    } catch (err) {
        console.error("❌ Error deleting item:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};
exports.getItemsSold = async (req, res) => {
    try {
        let { date, startDate, endDate } = req.query;

        // If specific date is passed, map it accurately
        if (date && !startDate && !endDate) {
            startDate = date;
            endDate = date;
        }

        // Default to a 1 month period if no dates are provided
        if (!startDate && !endDate) {
            const today = new Date();
            const lastMonth = new Date(today);
            lastMonth.setDate(lastMonth.getDate() - 30);
            
            endDate = today.toISOString().split('T')[0];
            startDate = lastMonth.toISOString().split('T')[0];
        }

        const items = await venteService.getItemsSoldByDate(startDate, endDate);

        res.json({
            success: true,
            startDate,
            endDate,
            items // 👈 matches frontend expectation
        });
    } catch (error) {
        console.error('❌ Error fetching items sold:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur lors du chargement des articles vendus'
        });
    }
};

exports.getItemsSoldDetails = async (req, res) => {
    try {
        let { productId, date, startDate, endDate } = req.query;
        
        if (!productId) {
            return res.status(400).json({ success: false, message: 'productId est requis' });
        }

        if (date && !startDate && !endDate) {
            startDate = date;
            endDate = date;
        }

        if (!startDate && !endDate) {
            const today = new Date();
            const lastMonth = new Date(today);
            lastMonth.setDate(lastMonth.getDate() - 30);
            
            endDate = today.toISOString().split('T')[0];
            startDate = lastMonth.toISOString().split('T')[0];
        }

        const details = await venteService.getItemsSoldDetails(productId, startDate, endDate);

        res.json({
            success: true,
            details
        });
    } catch (error) {
        console.error('❌ Error fetching items sold details:', error);
        res.status(500).json({
            success: false,
            message: "Erreur lors du chargement des détails de l'article vendu"
        });
    }
};

// -------------------- GET VENTE BENEFICE --------------------
exports.getVenteBenefice = async (req, res) => {
    try {
        const benefice = await venteService.getVenteBenefice(req.params.id);
        res.json({
            success: true,
            ...benefice
        });
    } catch (err) {
        console.error("❌ Error fetching vente benefice:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- GET BENEFICE BY DATE --------------------
exports.getBeneficeByDate = async (req, res) => {
    try {
        const { date_from, date_to } = req.query;

        if (!date_from) {
            return res.status(400).json({
                success: false,
                message: "date_from parameter is required"
            });
        }

        const beneficeData = await venteService.getBeneficeByDate(date_from, date_to);

        res.json({
            success: true,
            data: beneficeData,
            summary: {
                total_ventes: beneficeData.reduce((sum, item) => sum + item.nombre_ventes, 0),
                total_chiffre_affaire: beneficeData.reduce((sum, item) => sum + parseFloat(item.chiffre_affaire), 0),
                total_benefice: beneficeData.reduce((sum, item) => sum + parseFloat(item.benefice_brut), 0)
            }
        });
    } catch (err) {
        console.error("❌ Error fetching benefice by date:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- VALIDATE VENTE --------------------
exports.validateVente = async (req, res) => {
    try {
        await venteService.validateVente(req.params.id);
        res.json({ success: true, message: "Vente validée" });
    } catch (err) {
        console.error("❌ Error validating vente:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- BULK PROCESS VENTES --------------------
exports.bulkProcessVentes = async (req, res) => {
    try {
        const { actions } = req.body;
        if (!actions || !Array.isArray(actions)) {
            return res.status(400).json({ success: false, message: "Actions array is required" });
        }
        await venteService.bulkProcessVentes(actions);
        res.json({ success: true, message: "Traitement terminé" });
    } catch (err) {
        console.error("❌ Error bulk processing ventes:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// -------------------- BULK PROFITS --------------------
exports.getBulkProfits = async (req, res) => {
    try {
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids)) {
            return res.status(400).json({ success: false, message: "IDs array is required" });
        }
        const profitMap = await venteService.getBulkProfits(ids);
        res.json({ success: true, profits: profitMap });
    } catch (err) {
        console.error("❌ Error getting bulk profits:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};
