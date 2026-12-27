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
const depenseRoutes = require('./routes/depenseRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadDir));
app.use('/sogsoggroskhroub/uploads', express.static(uploadDir));
app.use('/depogros/uploads', express.static(uploadDir));

// Make pool globally accessible (optional)
global.db = pool;

// Log unhandled errors clearly in passenger.log instead of dying silently
process.on('unhandledRejection', (reason) => {
    console.error('❌ Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', err);
});

// Create a central API router synchronously so Phusion Passenger binds immediately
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
apiRouter.use('/depenses', depenseRoutes);

// Map routes to both standalone standard path and the cPanel sub-path explicitly
app.use('/api', apiRouter);
app.use('/sogsoggroskhroub/api', apiRouter);
app.use('/depogros/api', apiRouter);

// Diagnostic root endpoint for testing connection via browser
app.get(['/', '/api', '/sogsoggroskhroub', '/sogsoggroskhroub/api', '/depogros', '/depogros/api'], (req, res) => {
    res.json({ success: true, message: "Node.js Express Backend is actively running on cPanel!" });
});

// Global Express error handler so middleware/route errors are always logged
app.use((err, req, res, next) => {
    console.error(`❌ Unhandled Express Error [${req.method} ${req.originalUrl}]:`, err);
    if (res.headersSent) {
        return next(err);
    }
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error'
    });
});

// Start HTTP listener immediately (required for reliable Phusion Passenger startup)
app.listen(PORT, () => {
    console.log(`✅ Express backend running at http://localhost:${PORT}`);
});

// Verify MySQL connectivity asynchronously without blocking Passenger's listen() hook
pool.query('SELECT 1')
    .then(() => {
        console.log('✅ Connected to MySQL Database');
    })
    .catch((err) => {
        console.error(`❌ MySQL Initial Connection Error: ${err.message}`);
    });
