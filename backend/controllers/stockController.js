// stockController.js
const Stock = require('../models/stockModel');
const ExcelJS = require('exceljs');

// GET /api/stocks
exports.getStocks = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const perPage = req.query.per_page === '0' ? 0 : (parseInt(req.query.per_page) || 50);
        const offset = (page - 1) * perPage;

        const filters = {
            produit_id: req.query.produit_id,
            search: req.query.search,
            stock_filter: req.query.stock_filter,
            location: req.query.location,
            sort_by: req.query.sort_by,
            getStats: req.query.getStats,
            limit: perPage,
            offset: offset
        };

        const result = await Stock.getAllStocksWithDetails(filters);

        res.json({
            success: true,
            page,
            per_page: perPage,
            total: result.total,
            total_pages: Math.ceil(result.total / perPage),
            has_more: result.hasMore,
            stats: result.stats,
            results: {
                stocks: result.stocks,
                total: result.total,
                hasMore: result.hasMore
            }
        });
    } catch (err) {
        console.error('Error fetching stocks:', err);
        res.status(500).json({ message: 'Server error' });
    }
};
// PATCH /api/stocks/:stockId
exports.updateStock = async (req, res) => {
    try {
        const { stockId } = req.params;
        const { total_quantite } = req.body;

        await Stock.updateStockQuantite(stockId, total_quantite);
        res.json({ message: 'Stock updated successfully' });
    } catch (err) {
        console.error('Error updating stock:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

// PATCH /api/stocks/taille/:tailleId
exports.updateTaille = async (req, res) => {
    try {
        const { tailleId } = req.params;
        const { quantite } = req.body;

        await Stock.updateTailleQuantite(tailleId, quantite);
        res.json({ message: 'Taille updated successfully' });
    } catch (err) {
        console.error('Error updating taille:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

// POST /api/stocks/:stockId/taille
exports.addTaille = async (req, res) => {
    try {
        const { stockId } = req.params;
        const { taille, quantite } = req.body;

        const newTailleId = await Stock.addTaille(stockId, taille, quantite);
        res.json({
            message: 'Taille added successfully',
            tailleId: newTailleId
        });
    } catch (err) {
        console.error('Error adding taille:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

// DELETE /api/stocks/taille/:tailleId
exports.deleteTaille = async (req, res) => {
    try {
        const { tailleId } = req.params;
        await Stock.deleteTaille(tailleId);
        res.json({ message: 'Taille deleted successfully' });
    } catch (err) {
        console.error('Error deleting taille:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

// DELETE /api/stocks/:stockId
exports.deleteStock = async (req, res) => {
    try {
        const { stockId } = req.params;
        await Stock.deleteStock(stockId);
        res.json({ message: 'Stock deleted successfully' });
    } catch (err) {
        console.error('Error deleting stock:', err);
        res.status(400).json({ message: err.message || 'Server error' });
    }
};

// GET /api/stocks/export/excel
exports.exportStockExcel = async (req, res) => {
    try {
        // Fetch all stocks without pagination by passing large limit
        const result = await Stock.getAllStocksWithDetails({ limit: 1000000 });
        const stocks = result.stocks;

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Stocks');

        // En-têtes (Headers)
        worksheet.columns = [
            { header: 'ID', key: 'id', width: 10 },
            { header: 'Produit', key: 'produit_nom', width: 30 },
            { header: 'Référence', key: 'reference', width: 20 },
            { header: 'Code Barre', key: 'code_barre', width: 20 },
            { header: 'Prix Achat', key: 'prix_achat', width: 15 },
            { header: 'Prix Vente', key: 'prix_vente', width: 15 },
            { header: 'Stock Total', key: 'total_quantite', width: 15 },
            { header: 'Tailles (Détails)', key: 'tailles_details', width: 40 }
        ];

        // Format data and add rows
        stocks.forEach(s => {
            // Format sizes nicely: "S: 10, M: 5"
            let taillesStr = '';
            if (s.tailles && s.tailles.length > 0) {
                taillesStr = s.tailles
                    .map(t => `${t.taille}: ${t.quantite}`)
                    .join(', ');
            } else {
                taillesStr = 'Aucune';
            }

            worksheet.addRow({
                id: s.id,
                produit_nom: s.produit_nom,
                reference: s.reference || '-',
                code_barre: s.code_barre || '-',
                prix_achat: s.prix_achat || 0,
                prix_vente: s.prix_vente || 0,
                total_quantite: s.total_quantite || 0,
                tailles_details: taillesStr
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=stocks.xlsx');

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error('❌ EXPORT STOCK EXCEL ERROR:', err);
        res.status(500).json({ error: 'Erreur lors de l’export Excel des stocks' });
    }
};

// POST /api/stocks/:stockId/transfer
exports.transferLocation = async (req, res) => {
    try {
        const { stockId } = req.params;
        const { from_location, to_location, quantite } = req.body;
        const updated = await Stock.transferLocation(stockId, { from_location, to_location, quantite });
        res.json({ success: true, message: 'Transfert effectué avec succès', stock: updated });
    } catch (err) {
        console.error('Error transferring stock:', err);
        res.status(400).json({ success: false, message: err.message });
    }
};