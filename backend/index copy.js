const express = require('express');
const cors = require('cors');
const pool = require('./db'); // shared pool instance
const { uploadDir } = require('./middleware/upload');

// Routes
const fournisseurRoutes = require('./routes/fournisseurRoutes');
const authRoutes = require('./routes/authRoutes');
const produitRoutes = require('./routes/produitRoutes');
const achatRoutes = require('./routes/achatRoutes');
const categoryRoutes = require("./routes/categoryRoutes");
const venteRoutes = require("./routes/venteRoutes");
const stockRoutes = require('./routes/stockRoutes');
const storeInfoRoutes = require('./routes/storeInfoRoutes');
const financeRoutes = require('./routes/financeRoutes')
const employe = require('./routes/employeRoutes');
const client = require('./routes/clientRoutes');

const dashboardRoutes = require('./routes/dashboardRoutes');
const statisticsRoutes = require('./routes/statisticsRoutes');
const logRoutes = require('./routes/logRoutes');
const caisseRoutes = require('./routes/caisseRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadDir));
app.use('/mehdigros123412341234/uploads', express.static(uploadDir));

// Make pool globally accessible (optional)
global.db = pool;

// Start server
(async () => {
    try {
        // Wait until the database is ready
        let connected = false;
        while (!connected) {
            try {
                await pool.query('SELECT 1');
                connected = true;
                console.log('✅ Connected to MySQL Database');
            } catch (err) {
                console.error(`❌ MySQL Connection Error: ${err.message}`);
                console.log('⏳ Waiting for MySQL to be ready...');
                await new Promise(res => setTimeout(res, 3000));
            }
        }

        // Create a central API router
        const apiRouter = express.Router();
        apiRouter.use('/', authRoutes);
        apiRouter.use('/achats', achatRoutes);
        apiRouter.use('/produits', produitRoutes);
        apiRouter.use('/stocks', stockRoutes);
        apiRouter.use('/employes', employe);
        apiRouter.use('/ventes', venteRoutes);
        apiRouter.use('/finance', financeRoutes);
        apiRouter.use('/dashboard', dashboardRoutes);
        apiRouter.use('/clients', client);
        apiRouter.use('/fournisseurs', fournisseurRoutes);
        apiRouter.use('/categories', categoryRoutes);
        apiRouter.use('/store-info', storeInfoRoutes);
        apiRouter.use('/statistics', statisticsRoutes);
        apiRouter.use('/logs', logRoutes);
        apiRouter.use('/caisses', caisseRoutes);

        // Map routes to both standalone standard path and the cPanel sub-path explicitly
        app.use('/api', apiRouter);
        app.use('/mehdigros123412341234/api', apiRouter);

        // Diagnostic root endpoint for testing connection via browser
        app.get(['/', '/api', '/mehdigros123412341234', '/mehdigros123412341234/api'], (req, res) => {
            res.json({ success: true, message: "Node.js Express Backend is actively running on cPanel!" });
        });


        app.listen(PORT, () => {
            console.log(`✅ Express backend running at http://localhost:${PORT}`);
        });

    } catch (err) {
        console.error('❌ Failed to start MariaDB or Express:', err);
        process.exit(1);
    }
})();
