const db = require('./db');

async function migrate() {
    try {
        console.log('Running migration: ADD description column to ventes table...');
        await db.query('ALTER TABLE ventes ADD COLUMN description VARCHAR(255) DEFAULT NULL;');
        console.log('Migration successful!');
        process.exit(0);
    } catch (err) {
        if (err.code === 'ER_DUP_COLUMN_NAME') {
            console.log('Column description already exists.');
            process.exit(0);
        }
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrate();
