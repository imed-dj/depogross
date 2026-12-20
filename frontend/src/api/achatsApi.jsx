import apiClient from "../utils/apiClient";
const axios = apiClient;

const API_URL = '/api/achats';

// 🔄 List achats with pagination and filters
export const getAchats = async ({ page = 1, etat = '', search = '' }) => {
    const res = await axios.get(API_URL, {
        params: { page, etat, search },
    });
    return res.data;
};

// 📄 Get achat with its items
export const getAchatById = async (id) => {
    const res = await axios.get(`${API_URL}/${id}`);
    return res.data;
};

// ➕ Create achat
export const createAchat = async (data) => {
    const formattedDate = formatDateToMySQL(data.achat.date_achat);

    const payload = {
        ...data,
        achat: {
            ...data.achat,
            date_achat: formattedDate,
        },
    };

    const res = await axios.post(API_URL, payload);
    return res.data;
};

function formatDateToMySQL(dateStr) {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    // format YYYY-MM-DD HH:mm:ss
    return date.toISOString().slice(0, 19).replace('T', ' ');
}

export const updateAchat = async (id, data) => {
    // ici on remplace data.achat.date_achat
    const formattedDate = formatDateToMySQL(data.achat.date_achat);

    const payload = {
        ...data,
        achat: {
            ...data.achat,
            date_achat: formattedDate,
        },
    };

    const res = await axios.patch(`${API_URL}/${id}`, payload);
    return res.data;
};


// ✅ Mark achat as fully paid (set `etat_paiement: "paye"`)
export const markAchatAsPaid = async (id) => {
    const achat = await getAchatById(id);

    const updated = {
        ...achat.achat,
        etat_paiement: 'paye',
        items: achat.items,
    };

    const res = await updateAchat(id, updated);
    return res;
};
