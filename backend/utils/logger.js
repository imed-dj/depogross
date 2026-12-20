const pool = require('../db');

exports.logActivity = async (employeId, employeNom, action, description) => {
    try {
        await pool.query(
            "INSERT INTO activity_logs (employe_id, employe_nom, action, description) VALUES (?, ?, ?, ?)",
            [employeId || null, employeNom || 'Inconnu', action, description]
        );
    } catch (error) {
        console.error("❌ Failed to log activity:", error);
    }
};
