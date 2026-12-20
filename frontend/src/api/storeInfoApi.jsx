import axios from "axios";
import GLOBAL_API_BASE from "../utils/api";

const API_BASE = GLOBAL_API_BASE + "/api/store-info";

export const getStoreInfo = async () => {
    try {
        const response = await axios.get(API_BASE);
        return response.data;
    } catch (error) {
        console.error("Error fetching store info:", error);
        throw error;
    }
};

export const updateStoreInfo = async (data) => {
    try {
        const response = await axios.put(API_BASE, data);
        return response.data;
    } catch (error) {
        console.error("Error updating store info:", error);
        throw error;
    }
};

export const uploadStoreLogo = async (file) => {
    try {
        const formData = new FormData();
        formData.append('logo', file);

        const response = await axios.post(`${API_BASE}/upload-logo`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    } catch (error) {
        console.error("Error uploading logo:", error);
        throw error;
    }
};