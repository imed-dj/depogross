import React, { useState, useEffect } from "react";
import { X, Save, Barcode, Hash, Tag, DollarSign, RefreshCw } from "lucide-react";
import axios from "axios";
import Swal from "sweetalert2";
import API_BASE from "../utils/api";


const QuickProductForm = ({ onClose, onSuccess, categories = [] }) => {
    const [formData, setFormData] = useState({
        nom: "",
        code_barre: "",
        reference: "",
        category_id: "",
        prix_achat: "",
        prix_vente: "",
        prix_vente_2: ""
    });
    const [loading, setLoading] = useState(false);
    const [localCategories, setLocalCategories] = useState(categories);

    useEffect(() => {
        if (categories.length === 0) {
            const fetchCategories = async () => {
                try {
                    const res = await axios.get(API_BASE + "/api/categories");
                    setLocalCategories(res.data);
                } catch (err) {
                    console.error("Error fetching categories:", err);
                }
            };
            fetchCategories();
        }
    }, [categories]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleGenerateBarcode = async () => {
        try {
            setLoading(true);
            const res = await axios.get(API_BASE + "/api/produits/generate/code-barre");
            setFormData(prev => ({ ...prev, code_barre: res.data.code_barre }));
        } catch (err) {
            Swal.fire("Erreur", "Erreur lors de la génération du code-barres", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.nom) {
            Swal.fire("Attention", "Le nom du produit est requis", "warning");
            return;
        }

        if (!formData.prix_achat || parseFloat(formData.prix_achat) <= 0) {
            Swal.fire("Attention", "Le prix d'achat est obligatoire", "warning");
            return;
        }

        try {
            setLoading(true);
            // Create FormData to handle potential image upload in the future, 
            // though for "Quick" we might skip it or keep it simple
            const submitData = new FormData();
            Object.keys(formData).forEach(key => {
                if (formData[key]) {
                    submitData.append(key, formData[key]);
                }
            });

            const response = await axios.post(API_BASE + "/api/produits", submitData);
            
           

            if (onSuccess) {
                // Return the full product object from server
                onSuccess(response.data);
            }
            onClose();
        } catch (err) {
            console.error("Error creating product:", err);
            const msg = err.response?.data?.error || "Erreur lors de la création du produit";
            Swal.fire("Erreur", msg, "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="px-6 py-4 border-b bg-gray-50 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-gray-800 flex items-center">
                        <Tag className="mr-2 text-blue-600" size={20} />
                        Création Rapide de Produit
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div className="space-y-4">
                        {/* Name */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">Nom du Produit *</label>
                            <input
                                type="text"
                                name="nom"
                                value={formData.nom}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
                                placeholder="Ex: Chemise Blanche"
                                required
                                autoFocus
                            />
                        </div>

                        {/* Restore Barcode and Reference in a micro-row if possible, or just clean up */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1 uppercase tracking-tight">Code-barres / Ref</label>
                                <input
                                    type="text"
                                    name="code_barre"
                                    value={formData.code_barre}
                                    onChange={handleChange}
                                    className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                                    placeholder="Code-barres"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1 uppercase tracking-tight">Catégorie</label>
                                <select
                                    name="category_id"
                                    value={formData.category_id}
                                    onChange={handleChange}
                                    className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                                >
                                    <option value="">Aucune</option>
                                    {localCategories.map(cat => (
                                        <option key={cat.id} value={cat.id}>{cat.name || cat.nom}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-2">
                            {/* Purchase Price */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">Prix Achat (DA)</label>
                                <div className="relative">
                                    <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="number"
                                        name="prix_achat"
                                        value={formData.prix_achat}
                                        onChange={handleChange}
                                        step="0.01"
                                        className="w-full pl-9 pr-4 py-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="0.00"
                                        required
                                    />
                                </div>
                            </div>
                            {/* Sale Price */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">Prix Vente (DA)</label>
                                <div className="relative">
                                    <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="number"
                                        name="prix_vente"
                                        value={formData.prix_vente}
                                        onChange={handleChange}
                                        step="0.01"
                                        className="w-full pl-9 pr-4 py-3 bg-green-50 border border-green-200 rounded-lg text-green-900 font-bold outline-none focus:ring-2 focus:ring-green-500"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="pt-6 flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-[2] px-6 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 hover:shadow-blue-300 transition-all flex items-center justify-center disabled:opacity-50"
                        >
                            <Save className="mr-2" size={20} />
                            Enregistrer le Produit
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default QuickProductForm;
