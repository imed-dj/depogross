// db.js
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// Load .env if present (zero-dependency)
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach((line) => {
        const match = line.match(/^\s*([^#=\s]+)\s*=\s*(.*)\s*$/);
        if (match && !process.env[match[1]]) {
            process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
        }
    });
}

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
    connectionLimit: process.env.DB_CONNECTION_LIMIT ? Number(process.env.DB_CONNECTION_LIMIT) : 5,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,

    // Add these important settings:
    charset: 'utf8mb4',         // Full Unicode support
    multipleStatements: false,  // CRITICAL for security
    connectTimeout: 10000,      // 10 seconds to connect to database

    // Optional but recommended:
    timezone: 'local',          // Use server's timezone
    debug: false                // Set to true for development to see SQL queries
});

module.exports = pool;
