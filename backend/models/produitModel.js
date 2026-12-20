// backend/models/produitModel.js
const db = require('../db');

const NodeCache = require('node-cache');
const cache = new NodeCache({
    stdTTL: 300,        // 5 minutes cache
    checkperiod: 120,    // Cleanup every 2 minutes
    maxKeys: 100         // Limit cache size to prevent memory leaks
});

// Cache invalidation keys
const CACHE_KEYS = {
    ALL_PRODUCTS: 'all_products',
    FAVORITES: 'favorites'
};

// -------------------- GET ALL WITH SMART CACHE --------------------
exports.getAllProduits = async (search = "", category = "", favorite = "") => {
    // ✅ Create consistent cache key (normalize parameters)
    const cacheKey = `produits_${search.toLowerCase()}_${category}_${favorite}`;

    // ✅ Check cache first
    const cached = cache.get(cacheKey);
    if (cached) {
        console.log(`✅ Serving ${cached.length} products from cache`);
        return cached;
    }

    let query = `
        SELECT
            p.id,
            p.nom,
            p.prix_achat,
            p.prix_vente,
            p.prix_vente_2,
            p.code_barre,
            p.photo,
            p.reference,
            p.favorite,
            p.category_id,
            c.name AS category_name,
            s.total_quantite,
            s.id AS stock_id
        FROM produits p
                 LEFT JOIN stocks s ON p.id = s.produit_id
                 LEFT JOIN categories c ON p.category_id = c.id
        WHERE 1=1  -- ✅ FIXED: Added WHERE clause
    `;

    const params = [];

    // ✅ High-Performance Search (Full-Text Search for large datasets)
    if (search) {
        if (search.length >= 3) {
            // MATCH AGAINST is O(log N) instead of O(N)
            query += " AND (MATCH(p.nom, p.reference, p.code_barre) AGAINST(? IN BOOLEAN MODE) OR p.code_barre = ?)";
            params.push(`${search}*`, search);
        } else {
            // Fallback to LIKE for very short queries (less than 3 chars)
            query += " AND (p.nom LIKE ? OR p.code_barre LIKE ? OR p.reference LIKE ?)";
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm);
        }
    }

    if (category) {
        query += " AND p.category_id = ?";
        params.push(category);
    }

    if (favorite === "true") {
        query += " AND p.favorite = 1";
    }

    // ✅ Relevance-Based Sorting
    if (search) {
        query += ` ORDER BY 
            (CASE 
                WHEN p.nom = ? THEN 1
                WHEN p.reference = ? THEN 1
                WHEN p.code_barre = ? THEN 1
                WHEN p.nom LIKE ? THEN 2
                WHEN p.reference LIKE ? THEN 2
                ELSE 3
            END) ASC, 
            p.nom ASC`;

        const startsWith = `${search}%`;
        params.push(search, search, search, startsWith, startsWith);
    } else {
        query += " ORDER BY p.nom ASC";
    }

    try {
        const [rows] = await db.execute(query, params);

        // ✅ Smart caching - only cache if results are reasonable
        if (rows.length <= 1000) { // Don't cache huge result sets
            cache.set(cacheKey, rows);
            console.log(`✅ Retrieved ${rows.length} products from database and cached`);
        } else {
            console.log(`✅ Retrieved ${rows.length} products from database (not cached - too many results)`);
        }

        return rows;
    } catch (error) {
        console.error('❌ Database error:', error);
        throw new Error(`Failed to fetch products: ${error.message}`);
    }
};

// -------------------- CACHE INVALIDATION --------------------
exports.invalidateProductCache = () => {
    const keys = cache.keys();
    const productKeys = keys.filter(key => key.startsWith('produits_'));

    productKeys.forEach(key => cache.del(key));
    console.log(`🗑️ Invalidated ${productKeys.length} product cache entries`);

    return productKeys.length;
};

// -------------------- CACHE STATS --------------------
exports.getCacheStats = () => {
    const keys = cache.keys();
    const productKeys = keys.filter(key => key.startsWith('produits_'));

    return {
        totalCacheEntries: keys.length,
        productCacheEntries: productKeys.length,
        cacheHits: cache.getStats().hits,
        cacheMisses: cache.getStats().misses
    };
};
// -------------------- GET PAGINATED (for product page) --------------------
exports.getProduitsPaginated = async ({ page = 1, limit = 40, search = "", category = "", favorite = "" }) => {
    const offset = (page - 1) * limit;

    // Normalize params
    const limitInt = parseInt(limit) || 40;
    const offsetInt = Math.max(0, offset);

    let query = `
        SELECT p.*, c.name as category_name, s.total_quantite
        FROM produits p
        LEFT JOIN categories c ON p.category_id = c.id
        LEFT JOIN stocks s ON p.id = s.produit_id
        WHERE 1=1
    `;
    const params = [];

    if (search) {
        query += " AND (p.nom LIKE ? OR p.reference LIKE ? OR p.code_barre LIKE ?)";
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
    }

    if (category) {
        query += " AND p.category_id = ?";
        params.push(category);
    }

    if (favorite === 'true' || favorite === '1') {
        query += " AND p.favorite = 1";
    }

    query += " ORDER BY p.id DESC LIMIT ? OFFSET ?";
    params.push(limitInt, offsetInt);

    const [rows] = await db.query(query, params);

    // Get total count for pagination
    let countQuery = "SELECT COUNT(*) as total FROM produits p WHERE 1=1";
    const countParams = [];
    if (search) {
        countQuery += " AND (p.nom LIKE ? OR p.reference LIKE ? OR p.code_barre LIKE ?)";
        countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (category) {
        countQuery += " AND p.category_id = ?";
        countParams.push(category);
    }
    if (favorite === 'true' || favorite === '1') {
        countQuery += " AND p.favorite = 1";
    }

    const [countRows] = await db.query(countQuery, countParams);
    const totalCount = countRows[0].total;

    return {
        results: rows,
        totalCount,
        page: parseInt(page),
        limit: limitInt,
        totalPages: Math.ceil(totalCount / limitInt),
        hasMore: (offsetInt + rows.length) < totalCount
    };
};

// -------------------- GET BY ID / CODE / REF --------------------
exports.getProduitByIdOrCode = async (identifier) => {
    // ✅ Include photo only when fetching one product
    const [rows] = await db.query(
        `SELECT
             p.*,
             s.total_quantite,
             s.id AS stock_id,
             c.name AS category_name
         FROM produits p
                  LEFT JOIN stocks s ON p.id = s.produit_id
                  LEFT JOIN categories c ON p.category_id = c.id
         WHERE p.id = ? OR p.code_barre = ? OR p.reference = ?`,
        [identifier, identifier, identifier]
    );

    if (!rows.length) throw new Error("Produit introuvable");
    return rows[0];
};

// -------------------- CREATE --------------------
exports.createProduit = async ({
    nom,
    prix_achat = 0,
    prix_vente = 0,
    prix_vente_2 = 0,
    code_barre = null,
    reference = null,
    photo = null,
    favorite = 0,
    category_id = null
}) => {
    if (!nom) throw new Error("Nom est requis");

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // ✅ Insert product (initialize last_prix_achat with prix_achat)
        const [result] = await conn.query(
            `INSERT INTO produits
             (nom, prix_achat, last_prix_achat, prix_vente, prix_vente_2, code_barre, reference, photo, favorite, category_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [nom, prix_achat, prix_achat, prix_vente, prix_vente_2, code_barre, reference, photo, favorite, category_id]
        );

        const produitId = result.insertId;

        // ✅ Create corresponding stock row
        await conn.query(
            `INSERT INTO stocks (produit_id, total_quantite) VALUES (?, 0)`,
            [produitId]
        );

        await conn.commit();
        exports.invalidateProductCache();
        return produitId;
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
};

// -------------------- UPDATE --------------------
exports.updateProduit = async (id, fields) => {
    const {
        nom,
        prix_achat = 0,
        prix_vente = 0,
        prix_vente_2 = 0,
        code_barre = null,
        reference = null,
        photo = null,
        favorite = 0,
        category_id = null
    } = fields;

    if (!nom) throw new Error("Nom est requis");

    const [result] = await db.query(
        `UPDATE produits
         SET nom = ?, prix_achat = ?, prix_vente = ?, prix_vente_2 = ?, code_barre = ?, reference = ?,
             photo = ?, favorite = ?, category_id = ?
         WHERE id = ?`,
        [nom, prix_achat, prix_vente, prix_vente_2, code_barre, reference, photo, favorite, category_id, id]
    );

    if (result.affectedRows > 0) {
        exports.invalidateProductCache();
    }
    return result.affectedRows;
};

// -------------------- DELETE --------------------
exports.deleteProduit = async (id) => {
    const [stock] = await db.query(
        `SELECT total_quantite FROM stocks WHERE produit_id = ?`,
        [id]
    );

    if (stock.length && stock[0].total_quantite > 0) {
        const error = new Error("Impossible de supprimer : produit encore en stock");
        error.code = "PRODUCT_IN_STOCK";
        throw error;
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        await conn.query(`DELETE FROM stocks WHERE produit_id = ?`, [id]);
        const [result] = await conn.query(`DELETE FROM produits WHERE id = ?`, [id]);

        await conn.commit();
        if (result.affectedRows > 0) {
            exports.invalidateProductCache();
        }
        return result.affectedRows;
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
};

// -------------------- UPDATE PHOTO --------------------
exports.updateProduitPhoto = async (id, photo) => {
    const [result] = await db.query(
        `UPDATE produits SET photo = ? WHERE id = ?`,
        [photo, id]
    );
    if (result.affectedRows > 0) {
        exports.invalidateProductCache();
    }
    return result.affectedRows;
};

// -------------------- FAVORITE TOGGLE --------------------
exports.makeFavorite = async (id) => {
    const [r] = await db.query(`UPDATE produits SET favorite = 1 WHERE id = ?`, [id]);
    exports.invalidateProductCache();
    return r.affectedRows;
};

exports.removeFavorite = async (id) => {
    const [r] = await db.query(`UPDATE produits SET favorite = 0 WHERE id = ?`, [id]);
    exports.invalidateProductCache();
    return r.affectedRows;
};

exports.toggleFavorite = async (id) => {
    const [r] = await db.query(
        `UPDATE produits SET favorite = 1 - favorite WHERE id = ?`,
        [id]
    );
    if (!r.affectedRows) return null;
    // Return the new favorite value
    const [[prod]] = await db.query(`SELECT favorite FROM produits WHERE id = ?`, [id]);
    exports.invalidateProductCache();
    return prod ? prod.favorite : null;
};

// -------------------- CHANGE CATEGORY --------------------
exports.changeCategory = async (id, category_id) => {
    const [r] = await db.query(
        `UPDATE produits SET category_id = ? WHERE id = ?`,
        [category_id || null, id]
    );
    if (r.affectedRows > 0) {
        exports.invalidateProductCache();
    }
    return r.affectedRows;
};
