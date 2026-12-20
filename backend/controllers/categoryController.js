// controllers/categoryController.js
const Category = require("../models/Category");

// ✅ Create Category
exports.createCategory = async (req, res) => {
    try {
        const { name, description } = req.body;

        if (!name) {
            return res.status(400).json({ message: "Category name is required" });
        }

        const category = await Category.create(name, description);
        res.status(201).json(category);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: "Category name already exists" });
        }
        res.status(400).json({ message: err.message });
    }
};

// ✅ Get All Categories
exports.getCategories = async (req, res) => {
    try {
        const categories = await Category.getAll();
        res.json(categories);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// ✅ Get Single Category
exports.getCategoryById = async (req, res) => {
    try {
        const { id } = req.params;
        const category = await Category.getById(id);
        res.json(category);
    } catch (err) {
        if (err.message === "Category not found") {
            return res.status(404).json({ message: err.message });
        }
        res.status(500).json({ message: err.message });
    }
};

// ✅ Update Category
exports.updateCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description } = req.body;

        if (!name) {
            return res.status(400).json({ message: "Category name is required" });
        }

        const category = await Category.update(id, name, description);
        res.json(category);
    } catch (err) {
        if (err.message === "Category not found") {
            return res.status(404).json({ message: err.message });
        }
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: "Category name already exists" });
        }
        res.status(400).json({ message: err.message });
    }
};

// ✅ Delete Category
exports.deleteCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await Category.delete(id);
        res.json(result);
    } catch (err) {
        if (err.message === "Category not found") {
            return res.status(404).json({ message: err.message });
        }
        res.status(500).json({ message: err.message });
    }
};