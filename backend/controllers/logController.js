const pool = require('../db');

exports.createLog = async (req, res) => {
    try {
        const { employe_id, employe_nom, action, description } = req.body;
        await pool.query(
            "INSERT INTO activity_logs (employe_id, employe_nom, action, description) VALUES (?, ?, ?, ?)",
            [employe_id || null, employe_nom || 'Inconnu', action, description]
        );
        res.status(201).json({ success: true });
    } catch (error) {
        console.error("❌ Failed to log activity from API:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getLogs = async (req, res) => {
    try {
        const {
            page = 1,
            pageSize = 50,
            action,
            employe_nom,
            date_from,
            date_to,
            exclude_action
        } = req.query;

        const params = [];
        const where = [];

        if (action) {
            where.push('action = ?');
            params.push(action);
        }

        if (exclude_action) {
            const excluded = exclude_action.split(',');
            where.push(`action NOT IN (${excluded.map(() => '?').join(',')})`);
            params.push(...excluded);
        }

        if (employe_nom) {
            where.push('employe_nom LIKE ?');
            params.push(`%${employe_nom}%`);
        }

        if (date_from) {
            where.push('created_at >= ?');
            params.push(date_from + ' 00:00:00');
        }

        if (date_to) {
            where.push('created_at <= ?');
            params.push(date_to + ' 23:59:59');
        }

        const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';
        const limit = parseInt(pageSize);
        const offset = (parseInt(page) - 1) * limit;

        const [rows] = await pool.query(
            `SELECT * FROM activity_logs ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await pool.query(
            `SELECT COUNT(*) AS total FROM activity_logs ${whereClause}`,
            params
        );

        const total = countRows[0].total;

        // Get distinct employee names for filter dropdown
        const [employees] = await pool.query(
            'SELECT DISTINCT employe_nom FROM activity_logs WHERE employe_nom IS NOT NULL ORDER BY employe_nom'
        );

        res.json({
            success: true,
            logs: rows,
            pagination: {
                page: parseInt(page),
                pageSize: limit,
                total,
                totalPages: Math.ceil(total / limit)
            },
            employees: employees.map(e => e.employe_nom)
        });
    } catch (err) {
        console.error("❌ Error fetching activity logs:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.deleteLog = async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query("DELETE FROM activity_logs WHERE id = ?", [id]);
        res.json({ success: true, message: "Log supprimé avec succès" });
    } catch (error) {
        console.error("❌ Failed to delete log:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.clearLogs = async (req, res) => {
    try {
        await pool.query("DELETE FROM activity_logs");
        res.json({ success: true, message: "Tous les logs ont été supprimés" });
    } catch (error) {
        console.error("❌ Failed to clear logs:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};
