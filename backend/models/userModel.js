// models/userModel.js
exports.getUserByUsername = async (username) => {
    const [rows] = await global.db.execute(
        'SELECT id, username, password, role FROM users WHERE username = ?',
        [username]
    );
    return rows[0] || null;
};

exports.getUserById = async (id) => {
    const [rows] = await global.db.execute(
        'SELECT id, username, role FROM users WHERE id = ?',
        [id]
    );
    return rows[0] || null;
};

exports.createUser = async ({ username, password, role }) => {
    const [result] = await global.db.execute(
        'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
        [username, password, role || 'worker']
    );
    return result.insertId;
};

exports.getAllWorkers = async () => {
    const [rows] = await global.db.execute(
        'SELECT id, username, role FROM users WHERE role = "worker"'
    );
    return rows;
};

exports.getWorkerById = async (id) => {
    const [rows] = await global.db.execute(
        'SELECT id, username, role FROM users WHERE id = ? AND role = "worker"',
        [id]
    );
    return rows[0] || null;
};

exports.updateWorker = async (id, { username, password, role }) => {
    let query = 'UPDATE users SET username = ?, role = ?';
    const params = [username, role || 'worker'];

    if (password) {
        query += ', password = ?';
        params.push(password);
    }

    query += ' WHERE id = ? AND role = "worker"';
    params.push(id);

    const [result] = await global.db.execute(query, params);
    return result.affectedRows > 0;
};

exports.deleteWorker = async (id) => {
    const [result] = await global.db.execute(
        'DELETE FROM users WHERE id = ? AND role = "worker"',
        [id]
    );
    return result.affectedRows > 0;
};

// Update any user (admin-level privilege) — exclude role
exports.adminUpdateUser = async (id, { username, password }) => {
    let query = 'UPDATE users SET username = ?';
    const params = [username];

    if (password) {
        query += ', password = ?';
        params.push(password);
    }

    query += ' WHERE id = ?';
    params.push(id);

    const [result] = await global.db.execute(query, params);
    return result.affectedRows > 0;
};
exports.getUserById = async (id) => {
    const [rows] = await global.db.execute(
        'SELECT id, username, role FROM users WHERE id = ?',
        [id]
    );
    return rows[0] || null;
};
