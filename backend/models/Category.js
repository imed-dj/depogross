// models/Category.js
const db = require('../db');

const Category = {
    // ✅ Create Category
    create: async (name, description) => {
        const query = "INSERT INTO categories (name, description) VALUES (?, ?)";
        const [result] = await db.query(query, [name, description]);
        return { id: result.insertId, name, description };
    },

    // ✅ Get All Categories
    getAll: async () => {
        const query = "SELECT * FROM categories ORDER BY created_at DESC";
        const [rows] = await db.query(query);
        return rows;
    },

    // ✅ Get Category by ID
    getById: async (id) => {
        const query = "SELECT * FROM categories WHERE id = ?";
        const [rows] = await db.query(query, [id]);
        if (rows.length === 0) {
            throw new Error("Category not found");
        }
        return rows[0];
    },

    // ✅ Update Category
    update: async (id, name, description) => {
        const query = "UPDATE categories SET name = ?, description = ?, updated_at = NOW() WHERE id = ?";
        const [result] = await db.query(query, [name, description, id]);

        if (result.affectedRows === 0) {
            throw new Error("Category not found");
        }

        return { id, name, description };
    },

    // ✅ Delete Category
    delete: async (id) => {
        const query = "DELETE FROM categories WHERE id = ?";
        const [result] = await db.query(query, [id]);

        if (result.affectedRows === 0) {
            throw new Error("Category not found");
        }

        return { message: "Category deleted successfully" };
    }
};

module.exports = Category;