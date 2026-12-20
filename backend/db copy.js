// db.js
const mysql = require('mysql2/promise');

// Clean environment variables (removes accidental spaces from copy-pasting)
const dbHost = (process.env.DB_HOST || 'HOSTED_MYSQL_SERVER_IP').trim();
const dbUser = (process.env.DB_USER || 'HOSTED_MYSQL_USER').trim();
const dbPassword = (process.env.DB_PASSWORD || 'HOSTED_MYSQL_PASSWORD').trim();
const dbName = (process.env.DB_NAME || 'couture').trim();
const dbPort = process.env.DB_PORT ? Number(process.env.DB_PORT.trim()) : 3306;

const pool = mysql.createPool({
    host: dbHost === 'localhost' ? '127.0.0.1' : dbHost,
    user: dbUser,
    password: dbPassword,
    database: dbName,
    port: dbPort,

    // Connection Pool Settings
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    // Add these important settings:
    charset: 'utf8mb4',         // Full Unicode support
    multipleStatements: false,  // CRITICAL for security
    connectTimeout: 10000,      // 10 seconds to connect to database

    // Optional but recommended:
    timezone: 'local',          // Use server's timezone
    debug: false                // Set to true for development to see SQL queries
});

module.exports = pool;
