import apiClient from "../utils/apiClient";
import GLOBAL_API_BASE from "../utils/api";
const axios = apiClient;

const API_BASE = "/api/produits";
const CATEGORY_API_BASE = "/api/categories";

// 🔹 CRUD Produits - CORRIGÉ avec pagination
// 🔹 High Performance Paginated Products (for Product Management Page)
export const fetchProduitsPaginated = async (params = {}) => {
    try {
        const { search, category, favorite, page = 1, limit = 40 } = params;
        const queryParams = new URLSearchParams({
            page: page.toString(),
            limit: limit.toString()
        });

        if (search) queryParams.append('search', search);
        if (category) queryParams.append('category', category);
        if (favorite !== undefined) queryParams.append('favorite', favorite);

        const response = await axios.get(`${API_BASE}/paginated?${queryParams.toString()}`);
        return response.data; // { results: [...], totalCount: X, totalPages: Y, hasMore: B }
    } catch (error) {
        console.error("Error fetching paginated products:", error);
        throw error;
    }
};

export const fetchProduits = async (params = {}) => {
    try {
        const { search, category, favorite, page, limit } = params;

        let url = API_BASE;
        const queryParams = [];

        if (search) queryParams.push(`search=${encodeURIComponent(search)}`);
        if (category) queryParams.push(`category=${encodeURIComponent(category)}`);
        if (favorite) queryParams.push(`favorite=${favorite}`);

        // ✅ AJOUT des paramètres de pagination
        if (page) queryParams.push(`page=${page}`);
        if (limit) queryParams.push(`limit=${limit}`);

        if (queryParams.length > 0) {
            url += `?${queryParams.join('&')}`;
        }

        console.log("Fetching products from:", url);

        const response = await axios.get(url);
        return response.data;
    } catch (error) {
        console.error("Error fetching products:", error);
        throw error;
    }
};

export const createProduit = async (data) => {
    const response = await axios.post(API_BASE, data, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
};

export const updateProduit = async (id, data) => {
    const response = await axios.put(`${API_BASE}/${id}`, data, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
};

export const deleteProduit = async (id) => {
    const response = await axios.delete(`${API_BASE}/${id}`);
    return response.data;
};

export const getProduit = async (id) => {
    const response = await axios.get(`${API_BASE}/${id}`);
    return response.data;
};

// 🔹 Génération de code-barres
export const generateCodeBarre = async () => {
    try {
        const response = await axios.get(`${API_BASE}/generate/code-barre`);
        return response.data;
    } catch (error) {
        console.error("Error generating barcode:", error);
        throw error;
    }
};

// 🔹 Export Excel
export const exportProduitsExcel = async () => {
    const response = await axios.get(`${API_BASE}/export/excel`, { responseType: "blob" });
    return response;
};

// 🔹 Import Excel
export const importProduitsExcel = async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await axios.post(`${API_BASE}/import/excel`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
};

// 🔹 Favorites
export const makeFavorite = async (id) => {
    const response = await axios.put(`${API_BASE}/${id}/favorite`);
    return response.data;
};

export const removeFavorite = async (id) => {
    const response = await axios.delete(`${API_BASE}/${id}/favorite`);
    return response.data;
};

export const toggleFavorite = async (id) => {
    const response = await axios.post(`${API_BASE}/${id}/favorite`);
    return response.data; // { favorite: 0 | 1 }
};

// 🔹 Category (assigner un produit à une catégorie)
export const changeCategory = async (id, category_id) => {
    const response = await axios.put(`${API_BASE}/${id}/category`, { category_id });
    return response.data;
};

// 🔹 CRUD Catégories
export const fetchCategories = async () => {
    const response = await axios.get(CATEGORY_API_BASE);
    return response.data;
};

export const createCategory = async (data) => {
    const response = await axios.post(CATEGORY_API_BASE, data);
    return response.data;
};

export const updateCategory = async (id, data) => {
    const response = await axios.put(`${CATEGORY_API_BASE}/${id}`, data);
    return response.data;
};

export const deleteCategory = async (id) => {
    const response = await axios.delete(`${CATEGORY_API_BASE}/${id}`);
    return response.data;
};

export const getCategory = async (id) => {
    const response = await axios.get(`${CATEGORY_API_BASE}/${id}`);
    return response.data;
};