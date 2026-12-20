import { useState, useEffect } from "react";
import { getStoreInfo, updateStoreInfo, uploadStoreLogo } from "../api/storeInfoApi";
import Swal from "sweetalert2";
import {Save, Upload, Building, MapPin, Phone, Mail, Image, Printer, Percent, Coins, UserCheck, FileText, Layout} from "lucide-react";
import { useTranslation } from "react-i18next";
import API_BASE from "../utils/api";


export default function StoreInfoPage() {
    const [storeInfo, setStoreInfo] = useState({
        nom: "",
        adresse: "",
        numero: "",
        email: "",
        logo: "",
        show_tva: 0,
        show_timbre: 0,
        tva_percentage: 19.00,
        timbre_amount: 0.00,
        show_vendeur: 1,
        show_vendeur_phone: 1,
        ticket_footer: "",
        invoice_design: "standard"
    });
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [logoPreview, setLogoPreview] = useState("");

    const { t } = useTranslation();

    // Charger les informations du magasin
    const loadStoreInfo = async () => {
        try {
            setIsLoading(true);
            const data = await getStoreInfo();
            setStoreInfo(data);
            if (data.logo) {
                setLogoPreview(`${API_BASE}${data.logo}`);
            }
        } catch (error) {
            console.error("Error loading store info:", error);
            Swal.fire(t("error"), t("error_loading_store_info"), "error");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadStoreInfo();
    }, []);

    // Gérer les changements de formulaire
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setStoreInfo(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // Gérer le téléchargement du logo
    const handleLogoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Prévisualisation
        const reader = new FileReader();
        reader.onload = (e) => {
            setLogoPreview(e.target.result);
        };
        reader.readAsDataURL(file);

        try {
            // Upload vers le serveur
            const response = await uploadStoreLogo(file);
            setStoreInfo(prev => ({
                ...prev,
                logo: response.logoPath
            }));
            Swal.fire(t("success"), t("logo_uploaded"), "success");
        } catch (error) {
            console.error("Error uploading logo:", error);
            Swal.fire(t("error"), t("error_uploading_logo"), "error");
        }
    };

    // Soumettre le formulaire
    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);

        try {
            await updateStoreInfo(storeInfo);
            Swal.fire(t("success"), t("store_info_updated"), "success");
            loadStoreInfo(); // Recharger pour avoir les données fraîches
        } catch (error) {
            console.error("Error updating store info:", error);
            Swal.fire(t("error"), t("error_updating_store_info"), "error");
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="p-6 max-w-4xl mx-auto">
                <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-4xl mx-auto">
            {/* Header */}
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">{t("store_info")}</h1>
                    <p className="text-gray-600">{t("store_info_description")}</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                {/* Logo Upload */}
                <div className="mb-8">
                    <label className="block text-sm font-medium text-gray-700 mb-4">{t("store_logo")}</label>
                    <div className="flex items-center space-x-6">
                        <div className="flex-shrink-0">
                            {logoPreview ? (
                                <img
                                    src={logoPreview}
                                    alt={t("store_logo_alt")}
                                    className="h-20 w-20 object-contain rounded-lg border-2 border-gray-300"
                                />
                            ) : (
                                <div className="h-20 w-20 bg-gray-200 rounded-lg flex items-center justify-center">
                                    <Image size={32} className="text-gray-400" />
                                </div>
                            )}
                        </div>

                        <label className="flex flex-col items-center px-4 py-3 bg-white text-blue-600 rounded-lg border-2 border-dashed border-blue-600 cursor-pointer hover:bg-blue-50">
                            <Upload size={20} />
                            <span className="mt-2 text-sm">{t("change_logo")}</span>
                            <input
                                type="file"
                                className="hidden"
                                accept="image/*"
                                onChange={handleLogoUpload}
                            />
                        </label>
                    </div>
                </div>

                {/* Store Information */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            <Building size={16} className="inline mr-2" />
                            {t("store_name")} *
                        </label>
                        <input
                            type="text"
                            name="nom"
                            value={storeInfo.nom}
                            onChange={handleInputChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            <Phone size={16} className="inline mr-2" />
                            {t("phone_number")}
                        </label>
                        <input
                            type="tel"
                            name="numero"
                            value={storeInfo.numero}
                            onChange={handleInputChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            <MapPin size={16} className="inline mr-2" />
                            {t("address")}
                        </label>
                        <textarea
                            name="adresse"
                            rows={3}
                            value={storeInfo.adresse}
                            onChange={handleInputChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            <Mail size={16} className="inline mr-2" />
                            {t("email")}
                        </label>
                        <input
                            type="email"
                            name="email"
                            value={storeInfo.email}
                            onChange={handleInputChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>

                <hr className="my-8 border-gray-200" />

                {/* Personalization Section */}
                <h3 className="text-lg font-semibold text-gray-800 mb-6 flex items-center">
                    <Printer size={20} className="mr-2 text-blue-600" />
                    {t("document_personalization") || "Personnalisation des Documents"}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                    {/* TVA & Timbre */}
                    <div className="space-y-6 bg-blue-50/50 p-6 rounded-xl border border-blue-100">
                        <h4 className="font-medium text-blue-900 flex items-center mb-4">
                            <Coins size={18} className="mr-2" /> Taxes & Frais
                        </h4>
                        
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-medium text-gray-700 flex items-center">
                                Afficher la TVA
                            </label>
                            <input
                                type="checkbox"
                                name="show_tva"
                                checked={!!storeInfo.show_tva}
                                onChange={(e) => setStoreInfo(prev => ({ ...prev, show_tva: e.target.checked ? 1 : 0 }))}
                                className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                        </div>

                        {storeInfo.show_tva ? (
                            <div className="ml-4">
                                <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center">
                                    <Percent size={12} className="mr-1" /> Pourcentage TVA (%)
                                </label>
                                <input
                                    type="number"
                                    name="tva_percentage"
                                    value={storeInfo.tva_percentage}
                                    onChange={handleInputChange}
                                    className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-blue-500"
                                />
                            </div>
                        ) : null}

                        <div className="flex items-center justify-between pt-2 border-t border-blue-100">
                            <label className="text-sm font-medium text-gray-700 flex items-center">
                                Afficher le Timbre
                            </label>
                            <input
                                type="checkbox"
                                name="show_timbre"
                                checked={!!storeInfo.show_timbre}
                                onChange={(e) => setStoreInfo(prev => ({ ...prev, show_timbre: e.target.checked ? 1 : 0 }))}
                                className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                        </div>

                        {storeInfo.show_timbre ? (
                            <div className="ml-4">
                                <label className="block text-xs font-medium text-gray-500 mb-1">Montant Timbre (DA)</label>
                                <input
                                    type="number"
                                    name="timbre_amount"
                                    value={storeInfo.timbre_amount}
                                    onChange={handleInputChange}
                                    className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-blue-500"
                                />
                            </div>
                        ) : null}
                    </div>

                    {/* Vendeur & Info */}
                    <div className="space-y-6 bg-purple-50/50 p-6 rounded-xl border border-purple-100">
                        <h4 className="font-medium text-purple-900 flex items-center mb-4">
                            <UserCheck size={18} className="mr-2" /> Informations Vendeur
                        </h4>

                        <div className="flex items-center justify-between">
                            <label className="text-sm font-medium text-gray-700">Afficher Nom Vendeur</label>
                            <input
                                type="checkbox"
                                name="show_vendeur"
                                checked={!!storeInfo.show_vendeur}
                                onChange={(e) => setStoreInfo(prev => ({ ...prev, show_vendeur: e.target.checked ? 1 : 0 }))}
                                className="h-5 w-5 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                            />
                        </div>

                        <div className="flex items-center justify-between">
                            <label className="text-sm font-medium text-gray-700">Afficher Téléphone Vendeur</label>
                            <input
                                type="checkbox"
                                name="show_vendeur_phone"
                                checked={!!storeInfo.show_vendeur_phone}
                                onChange={(e) => setStoreInfo(prev => ({ ...prev, show_vendeur_phone: e.target.checked ? 1 : 0 }))}
                                className="h-5 w-5 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                            />
                        </div>

                        <div className="pt-2 border-t border-purple-100">
                            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                                <Layout size={16} className="mr-2" /> Design Facture
                            </label>
                            <select
                                name="invoice_design"
                                value={storeInfo.invoice_design}
                                onChange={handleInputChange}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500"
                            >
                                <option value="standard">Standard (Classique)</option>
                                <option value="modern">Moderne (Couleur)</option>
                                <option value="compact">Compact</option>
                            </select>
                        </div>
                    </div>

                    {/* Footer Ticket */}
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                            <FileText size={16} className="mr-2" /> Message de bas de ticket
                        </label>
                        <textarea
                            name="ticket_footer"
                            rows={2}
                            value={storeInfo.ticket_footer}
                            onChange={handleInputChange}
                            placeholder="Ex: Merci pour votre visite ! Les articles soldés ne sont ni échangés ni remboursés."
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500"
                        />
                    </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={isSaving}
                        className="flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {isSaving ? (
                            <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                {t("saving")}...
                            </>
                        ) : (
                            <>
                                <Save size={18} className="mr-2" />
                                {t("save_changes")}
                            </>
                        )}
                    </button>
                </div>
            </form>

            {/* Store Preview */}
            <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">{t("preview")}</h2>
                <div className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg">
                    {logoPreview && (
                        <img
                            src={logoPreview}
                            alt={t("store_logo_alt")}
                            className="h-12 w-12 object-contain"
                        />
                    )}
                    <div>
                        <h3 className="font-semibold text-gray-800">{storeInfo.nom || t("store_name_placeholder")}</h3>
                        <p className="text-sm text-gray-600">{storeInfo.adresse || t("address_placeholder")}</p>
                        <p className="text-sm text-gray-600">{storeInfo.numero || t("phone_placeholder")}</p>
                        <p className="text-sm text-gray-600">{storeInfo.email || t("email_placeholder")}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}