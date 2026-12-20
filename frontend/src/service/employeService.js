import axios from 'axios';
import API_BASE from '../utils/api';

const getHeaders = () => {
    const token = localStorage.getItem('token');
    return { Authorization: `Bearer ${token}` };
};

export const employeService = {
    getAll: async () => {
        const res = await axios.get(`${API_BASE}/api/employes`, { headers: getHeaders() });
        return res.data;
    },

    register: async (employeData) => {
        const res = await axios.post(`${API_BASE}/api/employes/register`, employeData, { headers: getHeaders() });
        return res.data;
    },

    update: async (id, employeData) => {
        const res = await axios.put(`${API_BASE}/api/employes/${id}`, employeData, { headers: getHeaders() });
        return res.data;
    },

    delete: async (id) => {
        const res = await axios.delete(`${API_BASE}/api/employes/${id}`, { headers: getHeaders() });
        return res.data;
    },

    // Credit & History
    getHistory: async (id, params = {}) => {
        const res = await axios.get(`${API_BASE}/api/employes/${id}/history`, { 
            headers: getHeaders(),
            params 
        });
        return res.data;
    },

    addPayment: async (id, paymentData) => {
        const res = await axios.post(`${API_BASE}/api/employes/${id}/payment`, paymentData, { headers: getHeaders() });
        return res.data;
    },

    updateCredit: async (id, creditData) => {
        const res = await axios.put(`${API_BASE}/api/employes/${id}/credit`, creditData, { headers: getHeaders() });
        return res.data;
    },

    deleteHistoryRecord: async (historyId) => {
        const res = await axios.delete(`${API_BASE}/api/employes/history/${historyId}`, { headers: getHeaders() });
        return res.data;
    }
};
