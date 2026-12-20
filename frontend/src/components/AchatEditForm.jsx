import React, { useState, useEffect } from "react";
import { X, Save, Plus, Trash2, Package, ChevronDown, ChevronUp } from "lucide-react";

const AchatEditForm = ({ fournisseurs, produits, initialData, onSubmit, onClose }) => {
    // Fixed date normalization function to handle timezone issues
    const normalizeDate = (dateString) => {
        if (!dateString) return new Date().toISOString().slice(0, 10);

        // Create a date object from the input string
        const date = new Date(dateString);

        // Handle invalid dates
        if (isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);

        // Adjust for timezone offset to prevent the -1 day issue
        const timezoneOffset = date.getTimezoneOffset() * 60000;
        const adjustedDate = new Date(date.getTime() + timezoneOffset);

        // Format as YYYY-MM-DD for input[type="date"]
        const year = adjustedDate.getFullYear();
        const month = String(adjustedDate.getMonth() + 1).padStart(2, '0');
        const day = String(adjustedDate.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    };

    // Calculate initial values based on API data
    const initialItems = initialData?.items?.map((it) => ({
        id: it.id || null,
        produit_id: it.produit_id || "",
        quantite: it.quantite_totale || 1,
        prix_unitaire: parseFloat(it.prix_achat || 0),
    })) || [];

    // Calculate the original subtotal (before any discount)
    const initialSubtotal = initialItems.reduce((sum, item) =>
        sum + (parseFloat(item.prix_unitaire) || 0) * (parseInt(item.quantite) || 0), 0);

    // Calculate the remise that was originally applied
    const initialPrixTotal = parseFloat(initialData?.achat?.prix_total) || 0;
    const initialRemise = initialSubtotal - initialPrixTotal;

    const [formData, setFormData] = useState({
        id: initialData?.achat?.id || null,
        date_achat: normalizeDate(initialData?.achat?.date_achat),
        fournisseur_id: initialData?.achat?.fournisseur_id || (fournisseurs[0]?.id || ""),
        etat_paiement: initialData?.achat?.etat_paiement || "non payé",
        montant_paye: parseFloat(initialData?.achat?.montant_paye) || 0,
        items: initialItems,
        subtotal: initialSubtotal,
        remise: initialRemise,
        prix_total: initialPrixTotal,
    });

    const [expandedItems, setExpandedItems] = useState({});
    const [errors, setErrors] = useState({});

    // Calculate subtotal (before remise)
    const calculateSubtotal = () => {
        return formData.items.reduce((sum, item) =>
            sum + (parseFloat(item.prix_unitaire) || 0) * (parseInt(item.quantite) || 0), 0);
    };

    // Update total price when items or remise change
    useEffect(() => {
        const subtotal = calculateSubtotal();
        const total = Math.max(subtotal - formData.remise, 0);

        setFormData((prev) => ({
            ...prev,
            subtotal: subtotal,
            prix_total: total
        }));
    }, [formData.items, formData.remise]);

    // Update montant_paye when payment state changes or total changes
    useEffect(() => {
        if (formData.etat_paiement === "payé") {
            setFormData(prev => ({ ...prev, montant_paye: prev.prix_total }));
        } else if (formData.etat_paiement === "non payé") {
            setFormData(prev => ({ ...prev, montant_paye: 0 }));
        }
        // For "versé partiellement", keep the current montant_paye value
    }, [formData.prix_total, formData.etat_paiement]);

    const toggleItemExpansion = (index) => {
        setExpandedItems(prev => ({
            ...prev,
            [index]: !prev[index]
        }));
    };
    const sortedProduits = [...produits].sort((a, b) => a.nom.localeCompare(b.nom));

    const validateForm = () => {
        const newErrors = {};

        // Check if items exist
        if (formData.items.length === 0) {
            newErrors.items = "Au moins un article est requis";
        }

        // Check each item
        formData.items.forEach((item, index) => {
            if (!item.produit_id) {
                newErrors[`item-${index}-produit`] = "Produit requis";
            }

            if (!item.quantite || item.quantite <= 0) {
                newErrors[`item-${index}-quantite`] = "Quantité invalide";
            }

        });

        // Check payment amount
        if (formData.etat_paiement === "versé partiellement" &&
            (formData.montant_paye <= 0 || formData.montant_paye > formData.prix_total)) {
            newErrors.montant_paye = "Montant payé invalide";
        }

        // Check discount amount
        if (formData.remise < 0 || formData.remise > formData.subtotal) {
            newErrors.remise = "Remise invalide";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        const updatedItems = formData.items.map((item) => ({
            id: item.id,
            produit_id: item.produit_id,
            quantite_totale: parseInt(item.quantite || 0),
            prix_achat: parseFloat(item.prix_unitaire || 0),
            prix_total: parseInt(item.quantite || 0) * parseFloat(item.prix_unitaire || 0),
        }));

        // Send the remise value to the backend so it can apply the discount
        onSubmit({
            id: formData.id,
            date_achat: formData.date_achat,
            fournisseur_id: formData.fournisseur_id,
            etat_paiement: formData.etat_paiement,
            montant_paye: parseFloat(formData.montant_paye),
            prix_total: formData.prix_total, // This is the calculated total after discount
            remise: formData.remise, // Send the discount amount to backend
            items: updatedItems,
        });
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        // Clear error when field changes
        if (errors[name]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[name];
                return newErrors;
            });
        }

        // Special handling for etat_paiement
        if (name === "etat_paiement") {
            setFormData(prev => ({ ...prev, etat_paiement: value }));
            // Note: montant_paye will be updated by the useEffect above
        } else if (name === "remise") {
            // Handle remise as direct amount in DA
            const remiseValue = Math.max(0, parseFloat(value) || 0);
            setFormData(prev => ({ ...prev, [name]: remiseValue }));
        } else if (name === "montant_paye") {
            // Only allow manual change for "versé partiellement"
            if (formData.etat_paiement === "versé partiellement") {
                const amount = Math.max(0, Math.min(parseFloat(value) || 0, formData.prix_total));
                setFormData(prev => ({ ...prev, [name]: amount }));
            }
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleItemChange = (index, field, value) => {
        const newItems = [...formData.items];

        // Clear item errors when changing
        if (errors[`item-${index}-${field}`]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[`item-${index}-${field}`];
                return newErrors;
            });
        }

        if (field === "produit_id") {
            const selectedProduit = produits.find(p => p.id === parseInt(value));
            newItems[index].prix_unitaire = selectedProduit ? parseFloat(selectedProduit.prix_achat) : 0;
        }

        newItems[index][field] = value;
        setFormData(prev => ({ ...prev, items: newItems }));
    };


        setFormData(prev => ({
            ...prev,
            items: [...prev.items, { produit_id: "", quantite: 1, prix_unitaire: 0 }],
        }));

        // Expand the new item
        setExpandedItems(prev => ({
            ...prev,
            [formData.items.length]: true
        }));
    };

    const removeItem = (index) => {
        setFormData(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));

        // Clean up errors for this item
        const errorKeys = Object.keys(errors).filter(key => key.startsWith(`item-${index}`));
        if (errorKeys.length > 0) {
            setErrors(prev => {
                const newErrors = { ...prev };
                errorKeys.forEach(key => delete newErrors[key]);
                return newErrors;
            });
        }
    };


    const getProduitName = (produitId) => {
        const produit = produits.find(p => p.id === parseInt(produitId));
        return produit ? produit.nom : "Produit inconnu";
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gradient-to-r from-blue-50 to-indigo-50">
                    <h2 className="text-xl font-semibold text-gray-800">Modifier l'Achat</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full hover:bg-gray-100"
                    >
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Basic Information Section */}
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <h3 className="text-lg font-medium text-gray-800 mb-4 flex items-center">
                                <Package size={20} className="mr-2" />
                                Informations de base
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Date d'achat</label>
                                    <input
                                        type="date"
                                        name="date_achat"
                                        value={formData.date_achat}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Fournisseur</label>
                                    <select
                                        name="fournisseur_id"
                                        value={formData.fournisseur_id}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        required
                                    >
                                        <option value="">Sélectionner un fournisseur</option>
                                        {fournisseurs.map(fournisseur => (
                                            <option key={fournisseur.id} value={fournisseur.id}>
                                                {fournisseur.nom}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Payment Information Section */}
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <h3 className="text-lg font-medium text-gray-800 mb-4">Informations de paiement</h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">État de paiement</label>
                                    <select
                                        name="etat_paiement"
                                        value={formData.etat_paiement}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="non payé">Non payé</option>
                                        <option value="versé partiellement">Partiellement payé</option>
                                        <option value="payé">Payé</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Montant payé (DA)</label>
                                    <input
                                        type="number"
                                        name="montant_paye"
                                        value={formData.montant_paye}
                                        onChange={handleChange}
                                        disabled={formData.etat_paiement !== "versé partiellement"}
                                        className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                            formData.etat_paiement !== "versé partiellement"
                                                ? "bg-gray-100 text-gray-500"
                                                : "border-gray-300"
                                        }`}
                                    />
                                    {errors.montant_paye && (
                                        <p className="mt-1 text-sm text-red-600">{errors.montant_paye}</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Items Section */}
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-medium text-gray-800">Articles</h3>
                                <button
                                    type="button"
                                    onClick={addItem}
                                    className="flex items-center text-sm bg-blue-600 text-white px-3 py-2 rounded-md hover:bg-blue-700 transition-colors"
                                >
                                    <Plus size={16} className="mr-1" />
                                    Ajouter un article
                                </button>
                            </div>

                            {errors.items && (
                                <div className="mb-3 p-2 bg-red-50 text-red-700 rounded-md text-sm">
                                    {errors.items}
                                </div>
                            )}

                            {formData.items.length === 0 ? (
                                <div className="text-center py-6 text-gray-500">
                                    Aucun article ajouté
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {formData.items.map((item, index) => (
                                        <div key={index} className="border border-gray-200 rounded-lg bg-white overflow-hidden">
                                            <div
                                                className="flex items-center justify-between p-3 cursor-pointer bg-gray-50 hover:bg-gray-100"
                                                onClick={() => toggleItemExpansion(index)}
                                            >
                                                <div className="flex items-center">
                                                    {expandedItems[index] ? (
                                                        <ChevronUp size={18} className="text-gray-500 mr-2" />
                                                    ) : (
                                                        <ChevronDown size={18} className="text-gray-500 mr-2" />
                                                    )}

                                                    <span className="font-medium">
                                                        {item.produit_id ? getProduitName(item.produit_id) : "Nouvel article"}
                                                    </span>

                                                    <span className="ml-3 text-sm text-gray-500">
                                                        {item.quantite} unité(s) × {item.prix_unitaire.toFixed(2)} DA
                                                    </span>

                                                    {(errors[`item-${index}-produit`] || errors[`item-${index}-quantite`]) && (
                                                        <span className="ml-2 text-red-500 text-sm">⚠️ Erreur</span>
                                                    )}
                                                </div>

                                                <div className="flex items-center">
                                                    <span className="mr-3 font-semibold">
                                                        {(item.quantite * item.prix_unitaire).toFixed(2)} DA
                                                    </span>

                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            removeItem(index);
                                                        }}
                                                        className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </div>

                                            {expandedItems[index] && (
                                                <div className="p-4 border-t border-gray-200">
                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-1">Produit</label>
                                                            <select
                                                                value={item.produit_id}
                                                                onChange={(e) => handleItemChange(index, "produit_id", e.target.value)}
                                                                className="w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                            >
                                                                <option value="">Sélectionner un produit</option>
                                                                {sortedProduits.map((p) => (
                                                                    <option key={p.id} value={p.id}>{p.nom}</option>
                                                                ))}
                                                            </select>
                                                            {errors[`item-${index}-produit`] && (
                                                                <p className="mt-1 text-sm text-red-600">{errors[`item-${index}-produit`]}</p>
                                                            )}
                                                        </div>

                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-1">Quantité</label>
                                                            <input
                                                                type="number"
                                                                value={item.quantite}
                                                                onChange={(e) => handleItemChange(index, "quantite", Number(e.target.value))}
                                                                className="w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                                min="1"
                                                            />
                                                            {errors[`item-${index}-quantite`] && (
                                                                <p className="mt-1 text-sm text-red-600">{errors[`item-${index}-quantite`]}</p>
                                                            )}
                                                        </div>

                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-1">Prix unitaire (DA)</label>
                                                            <div className="px-3 py-2 bg-gray-100 rounded-md text-gray-700">
                                                                {item.prix_unitaire.toFixed(2)}
                                                            </div>
                                                        </div>
                                                        </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Summary Section */}
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Remise (DA)</label>
                                    <input
                                        type="number"
                                        name="remise"
                                        value={formData.remise}
                                        onChange={handleChange}
                                        min="0"
                                        max={formData.subtotal}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="0.00"
                                    />
                                    <p className="text-xs text-gray-500 mt-1">
                                        Montant maximum: {formData.subtotal.toFixed(2)} DA
                                    </p>
                                    {errors.remise && (
                                        <p className="mt-1 text-sm text-red-600">{errors.remise}</p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2 pt-4 border-t border-blue-200">
                                <div className="flex justify-between text-sm text-gray-600">
                                    <span>Sous-total:</span>
                                    <span>{formData.subtotal.toFixed(2)} DA</span>
                                </div>

                                {formData.remise > 0 && (
                                    <div className="flex justify-between text-sm text-green-600">
                                        <span>Remise:</span>
                                        <span>-{formData.remise.toFixed(2)} DA</span>
                                    </div>
                                )}

                                <div className="flex justify-between items-center pt-2 border-t border-blue-200">
                                    <div>
                                        <h3 className="text-lg font-medium text-gray-800">Total Final</h3>
                                        <p className="text-sm text-gray-600">{formData.items.length} article(s)</p>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-2xl font-bold text-blue-700">
                                            {formData.prix_total.toFixed(2)} DA
                                        </div>
                                        {formData.etat_paiement !== "non payé" && (
                                            <div className="text-sm text-gray-600 mt-1">
                                                {formData.etat_paiement === "payé" ? "Payé intégralement" :
                                                    `${formData.montant_paye.toFixed(2)} DA payés sur ${formData.prix_total.toFixed(2)} DA`}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex justify-end space-x-3 pt-4">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                            >
                                Annuler
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center shadow-md hover:shadow-lg"
                            >
                                <Save size={18} className="mr-2" />
                                Mettre à jour l'achat
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AchatEditForm;