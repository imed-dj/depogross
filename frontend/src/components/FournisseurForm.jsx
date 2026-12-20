import React, { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
    ArrowLeft,
    Save,
    User,
    Phone,
    Mail,
    MapPin,
    CreditCard,
    FileText,
    Loader
} from "lucide-react";
import { useTranslation } from "react-i18next";
import API_BASE from "../utils/api";


export default function FournisseurForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = Boolean(id);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        nom: "",
        telephone: "",
        adresse: "",
        email: "",
        credit: 0,
        notes: ""
    });

    const { t } = useTranslation();

    useEffect(() => {
        if (isEdit) {
            setLoading(true);
            fetch(`${API_BASE}/api/fournisseurs/${id}`)
                .then((res) => res.json())
                .then((data) => {
                    setForm(data);
                    setLoading(false);
                })
                .catch((err) => {
                    console.error("Erreur récupération fournisseur:", err);
                    setLoading(false);
                });
        }
    }, [id, isEdit]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);

        try {
            const method = isEdit ? "PUT" : "POST";
            const url = isEdit ? `${API_BASE}/api/fournisseurs/${id}` : API_BASE + "/api/fournisseurs";

            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form)
            });

            if (!response.ok) {
                throw new Error(t('error_saving'));
            }

            navigate("/fournisseurs");
        } catch (err) {
            console.error("Erreur enregistrement fournisseur:", err);
            alert(t("error_saving_supplier"));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="p-6 max-w-2xl mx-auto">
                <div className="flex justify-center items-center h-64">
                    <Loader size={40} className="animate-spin text-blue-600" />
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-2xl mx-auto">
            {/* Header with Back Button */}
            <div className="flex items-center gap-4 mb-6">
                <Link
                    to="/fournisseurs"
                    className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition-colors p-2 rounded-lg hover:bg-gray-100"
                >
                    <ArrowLeft size={20} />
                    {t("back")}
                </Link>
                <div className="flex-1">
                    <h1 className="text-2xl font-bold text-gray-800">
                        {isEdit ? t("edit_supplier") : t("new_supplier")}
                    </h1>
                    <p className="text-gray-600">
                        {isEdit ? t("edit_supplier_description") : t("new_supplier_description")}
                    </p>
                </div>
            </div>

            {/* Form */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Nom */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                            <User size={16} />
                            {t("supplier_name")} *
                        </label>
                        <input
                            type="text"
                            name="nom"
                            value={form.nom}
                            onChange={handleChange}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder={t("supplier_name_placeholder")}
                            required
                        />
                    </div>

                    {/* Contact Information */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Téléphone */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                                <Phone size={16} />
                                {t("phone")}
                            </label>
                            <input
                                type="tel"
                                name="telephone"
                                value={form.telephone || ""}
                                onChange={handleChange}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                placeholder={t("phone_placeholder")}
                            />
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                                <Mail size={16} />
                                {t("email")}
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={form.email || ""}
                                onChange={handleChange}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                placeholder={t("email_placeholder")}
                            />
                        </div>
                    </div>

                    {/* Adresse */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                            <MapPin size={16} />
                            {t("address")}
                        </label>
                        <textarea
                            name="adresse"
                            value={form.adresse || ""}
                            onChange={handleChange}
                            rows={3}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder={t("address_placeholder")}
                        />
                    </div>

                    {/* Credit */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                            <CreditCard size={16} />
                            {t("credit")} (DA)
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            name="credit"
                            value={form.credit}
                            onChange={handleChange}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="0.00"
                        />
                        <p className="text-sm text-gray-500 mt-1">
                            {t("credit_description")}
                        </p>
                    </div>

                    {/* Notes */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                            <FileText size={16} />
                            {t("notes")}
                        </label>
                        <textarea
                            name="notes"
                            value={form.notes || ""}
                            onChange={handleChange}
                            rows={4}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder={t("notes_placeholder")}
                        />
                    </div>

                    {/* Form Actions */}
                    <div className="flex gap-4 pt-6 border-t border-gray-200">
                        <Link
                            to="/fournisseurs"
                            className="flex items-center gap-2 px-6 py-3 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            {t("cancel")}
                        </Link>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {saving ? (
                                <>
                                    <Loader size={18} className="animate-spin" />
                                    {t("saving")}...
                                </>
                            ) : (
                                <>
                                    <Save size={18} />
                                    {isEdit ? t("update") : t("create_supplier")}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            {/* Quick Tips */}
            <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-medium text-blue-800 mb-2">💡 {t("information")}</h3>
                <ul className="text-sm text-blue-700 space-y-1">
                    <li>• {t("name_required")}</li>
                    <li>• {t("credit_explanation")}</li>
                    <li>• {t("notes_visibility")}</li>
                </ul>
            </div>
        </div>
    );
}