import React, { useState, useEffect, useRef } from "react";
import { X, Save, Plus, Trash2, Package, ChevronRight, Search, Barcode, Hash } from "lucide-react";
import axios from "axios";
import Swal from "sweetalert2";
import QuickProductForm from "./QuickProductForm";
import API_BASE from "../utils/api";


const AchatForm = ({ initialData, onSubmit, onClose, isEdit = false }) => {
    const normalizeDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));

    const [fournisseurs, setFournisseurs] = useState([]);
    const [produits, setProduits] = useState([]);
    const [search, setSearch] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
    const [expandedItems, setExpandedItems] = useState({});
    const [loading, setLoading] = useState(false);
    const [showQuickProductForm, setShowQuickProductForm] = useState(false);

    const searchInputRef = useRef(null);
    const quantityInputRefs = useRef({});

    const initialItems = initialData?.items?.map((it) => {
        const produit = produits.find(p => p.id === it.produit_id);
        const prixUnitaire = it.prix_achat || it.prix_unitaire || (produit ? parseFloat(produit.prix_achat) : 0);
        const qConst = it.quantite_constantine !== undefined ? Number(it.quantite_constantine) : (it.quantite_totale || 1);
        const qSntp = it.quantite_sntp !== undefined ? Number(it.quantite_sntp) : 0;
        return {
            id: it.id || null,
            produit_id: it.produit_id || "",
            quantite_constantine: qConst,
            quantite_sntp: qSntp,
            quantite: qConst + qSntp,
            prix_unitaire: parseFloat(prixUnitaire),
        };
    }) || [];

    const initialPrixTotal = initialItems.reduce((sum, item) => sum + (item.prix_unitaire || 0) * (item.quantite || 0), 0);

    const [formData, setFormData] = useState({
        id: initialData?.achat?.id || null,
        date_achat: normalizeDate(initialData?.achat?.date_achat),
        fournisseur_id: initialData?.achat?.fournisseur_id || "",
        etat_paiement: initialData?.achat?.etat_paiement || "non payé",
        montant_paye: parseFloat(initialData?.achat?.montant_paye) || 0,
        items: initialItems,
        prix_total: initialPrixTotal,
        remise: parseFloat(initialData?.achat?.remise) || 0,
    });

    const [credit, setCredit] = useState(0);
    const [nouveauCredit, setNouveauCredit] = useState(0);

    // Load data
    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const [fournisseursRes, produitsRes] = await Promise.all([
                    axios.get(API_BASE + "/api/fournisseurs"),
                    axios.get(API_BASE + "/api/produits")
                ]);

                setFournisseurs(fournisseursRes.data);
                setProduits(produitsRes.data);

                if (!isEdit && fournisseursRes.data.length > 0) {
                    setFormData(prev => ({ ...prev, fournisseur_id: fournisseursRes.data[0].id }));
                }
            } catch (error) {
                console.error("Error fetching data:", error);
                Swal.fire("Erreur", "Impossible de charger les données", "error");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [isEdit]);

    // Global keyboard shortcuts
    useEffect(() => {
        const handleGlobalKeyDown = (e) => {
            // F1, F2, F3 - Return to search
            if (e.key === 'F1' || e.key === 'F2' || e.key === 'F3') {
                e.preventDefault();
                if (searchInputRef.current) {
                    searchInputRef.current.focus();
                    searchInputRef.current.select();
                }
            }


            // Ctrl+S - Submit form
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                document.querySelector('form').requestSubmit();
            }

            // Form Fields Shortcuts (Alt + letters)
            if (e.altKey && e.key.toLowerCase() === 'f') {
                e.preventDefault();
                document.querySelector('select[name="fournisseur_id"]')?.focus();
            }
            if (e.altKey && e.key.toLowerCase() === 'd') {
                e.preventDefault();
                document.querySelector('input[name="date_achat"]')?.focus();
            }
            if (e.altKey && e.key.toLowerCase() === 'e') {
                e.preventDefault();
                document.querySelector('select[name="etat_paiement"]')?.focus();
            }
            if (e.altKey && e.key.toLowerCase() === 'r') {
                e.preventDefault();
                document.querySelector('input[name="remise"]')?.focus();
            }
            if (e.altKey && e.key.toLowerCase() === 'p') {
                e.preventDefault();
                const mp = document.querySelector('input[name="montant_paye"]');
                if (mp && !mp.disabled) mp.focus();
            }
        };

        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, [expandedItems, formData.items.length]);


    const calculateSubtotal = () => {
        return formData.items.reduce((sum, item) => {
            const prixUnitaire = parseFloat(item.prix_unitaire) || 0;
            return sum + (prixUnitaire * (item.quantite || 0));
        }, 0);
    };

    useEffect(() => {
        const subtotal = calculateSubtotal();
        const total = Math.max(subtotal - formData.remise, 0);

        setFormData(prev => ({ ...prev, prix_total: total }));

        if (formData.fournisseur_id) {
            const fournisseur = fournisseurs.find(f => f.id == formData.fournisseur_id);
            if (fournisseur) {
                const currentCredit = parseFloat(fournisseur.credit) || 0;
                setCredit(currentCredit);

                if (isEdit) {
                    const oldImpact = parseFloat(initialData?.achat?.prix_total || 0) - parseFloat(initialData?.achat?.montant_paye || 0);
                    const newImpact = total - formData.montant_paye;
                    setNouveauCredit(currentCredit - oldImpact + newImpact);
                } else {
                    setNouveauCredit(currentCredit + total - formData.montant_paye);
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData.items, formData.remise, formData.montant_paye, formData.fournisseur_id, produits, fournisseurs, isEdit, initialPrixTotal, initialData]);

    useEffect(() => {
        if (formData.etat_paiement === "payé") {
            setFormData(prev => ({ ...prev, montant_paye: prev.prix_total }));
        } else if (formData.etat_paiement === "non payé") {
            setFormData(prev => ({ ...prev, montant_paye: 0 }));
        }
    }, [formData.prix_total, formData.etat_paiement]);

    const handleFournisseurChange = (id) => {
        setFormData(prev => ({ ...prev, fournisseur_id: id }));

        if (id) {
            const f = fournisseurs.find(f => f.id == id);
            if (f) {
                const currentCredit = parseFloat(f.credit) || 0;
                setCredit(currentCredit);
                setNouveauCredit(currentCredit + formData.prix_total - formData.montant_paye);
            }
        } else {
            setCredit(0);
            setNouveauCredit(0);
        }
    };

    const toggleItemExpansion = (index) => {
        setExpandedItems(prev => ({
            ...prev,
            [index]: !prev[index]
        }));
    };

    const validateForm = () => {
        if (formData.items.length === 0) {
            Swal.fire("Erreur", "Au moins un article est requis", "error");
            return false;
        }

        for (let i = 0; i < formData.items.length; i++) {
            const item = formData.items[i];
            if (!item.produit_id) {
                Swal.fire("Erreur", `Produit requis pour l'article ${i + 1}`, "error");
                return false;
            }
            if (!item.quantite || item.quantite <= 0) {
                Swal.fire("Erreur", `Quantité invalide pour l'article ${i + 1}`, "error");
                return false;
            }
        }

        if (formData.etat_paiement === "versé partiellement" &&
            (formData.montant_paye <= 0 || formData.montant_paye > formData.prix_total)) {
            Swal.fire("Erreur", "Montant payé invalide", "error");
            return false;
        }

        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        try {
            const updatedItems = formData.items.map((item) => {
                const produit = produits.find(p => p.id === parseInt(item.produit_id));
                const prixUnitaire = parseFloat(item.prix_unitaire) || 0;

                return {
                    id: item.id,
                    produit_id: item.produit_id,
                    quantite_constantine: Number(item.quantite_constantine || 0),
                    quantite_sntp: Number(item.quantite_sntp || 0),
                    quantite_totale: parseInt(item.quantite || 0),
                    prix_achat: prixUnitaire,
                    prix_total: parseInt(item.quantite || 0) * prixUnitaire,
                };
            });

            const payload = {
                achat: {
                    id: formData.id,
                    date_achat: formData.date_achat,
                    fournisseur_id: formData.fournisseur_id,
                    etat_paiement: formData.etat_paiement,
                    montant_paye: parseFloat(formData.montant_paye),
                    prix_total: formData.prix_total,
                    remise: formData.remise,
                },
                items: updatedItems,
            };

            console.log("Submitting Achat:", { isEdit, id: formData.id, payload });

            if (isEdit) {
                if (!formData.id) {
                    console.error("Missing Achat ID for update!");
                    throw new Error("ID de l'achat manquant");
                }

                await axios.patch(`${API_BASE}/api/achats/${formData.id}`, payload);

                Swal.fire("Succès", "Achat modifié avec succès !", "success");
            } else {
                await axios.post(API_BASE + "/api/achats", payload);

                Swal.fire("Succès", "Achat créé avec succès !", "success");
            }

            if (onSubmit) onSubmit(payload);
            if (onClose) onClose();
        } catch (err) {
            console.error("Error saving purchase:", err);
            Swal.fire("Erreur", "Erreur lors de la sauvegarde de l'achat", "error");
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        if (name === "etat_paiement") {
            setFormData(prev => ({ ...prev, etat_paiement: value }));
        } else if (name === "remise") {
            const remiseValue = Math.max(0, parseFloat(value) || 0);
            setFormData(prev => ({ ...prev, [name]: remiseValue }));
        } else if (name === "montant_paye") {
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

        if (field === "produit_id") {
            const selectedProduit = produits.find(p => p.id == value);
            newItems[index].prix_unitaire = selectedProduit ? parseFloat(selectedProduit.prix_achat) : 0;
        }

        newItems[index][field] = value;
        if (field === "quantite_constantine" || field === "quantite_sntp") {
            const c = Number(newItems[index].quantite_constantine || 0);
            const s = Number(newItems[index].quantite_sntp || 0);
            newItems[index].quantite = c + s;
        }
        setFormData(prev => ({ ...prev, items: newItems }));
    };

    const handleQuantityKeyDown = (e, itemIndex) => {
        if (e.key === 'Enter' || e.key === 'F1' || e.key === 'F2' || e.key === 'F3') {
            e.preventDefault();
            if (searchInputRef.current) {
                searchInputRef.current.focus();
                searchInputRef.current.select();
            }
        }
    };


    const addItem = () => {
        setFormData(prev => ({
            ...prev,
            items: [...prev.items, { produit_id: "", quantite_constantine: 1, quantite_sntp: 0, quantite: 1, prix_unitaire: 0 }],
        }));

        setExpandedItems(prev => ({ ...prev, [formData.items.length]: true }));
    };

    const removeItem = (index) => {
        setFormData(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));
    };


    const handleSearchOrScan = async () => {
        if (!search) return;

        const vLower = search.toLowerCase();
        const localMatches = produits.filter((p) =>
            (p.nom && p.nom.toLowerCase().includes(vLower)) ||
            (p.reference && p.reference.toLowerCase().includes(vLower)) ||
            (p.code_barre && String(p.code_barre).includes(vLower))
        );

        if (localMatches.length === 0) {
            Swal.fire("Produit introuvable", "Aucun produit trouvé", "error");
        } else if (localMatches.length === 1) {
            handleSelectProduit(localMatches[0]);
            setSearch("");
        } else {
            setSuggestions(localMatches.slice(0, 15));
            setSelectedSuggestionIndex(0);
        }
    };

    const handleSelectProduit = (prod) => {
        setSuggestions([]);
        setSearch("");

        const exist = formData.items.find((item) => item.produit_id == prod.id);
        if (exist) {
            Swal.fire("Déjà ajouté", `${prod.nom} est déjà dans la liste`, "warning");
            return;
        }

        const newItem = {
            produit_id: prod.id,
            quantite_constantine: 1,
            quantite_sntp: 0,
            quantite: 1,
            prix_unitaire: parseFloat(prod.prix_achat) || 0,
        };

        const updated = [newItem, ...formData.items];
        setFormData(prev => ({ ...prev, items: updated }));

        setExpandedItems(prev => ({ ...prev, [0]: true }));

        // Focus on quantity input
        setTimeout(() => {
            if (quantityInputRefs.current[0]) {
                quantityInputRefs.current[0].focus();
                quantityInputRefs.current[0].select();
            }
        }, 100);
    };

    const handleQuickProductSuccess = (newProduct) => {
        setProduits(prev => [...prev, newProduct]);
        handleSelectProduit(newProduct);
    };

    const getProduitName = (produitId) => {
        const produit = produits.find(p => p.id == produitId);
        if (!produit) return "Produit inconnu";
        return produit.reference ? `${produit.nom} (${produit.reference})` : produit.nom;
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center p-8">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-700 mx-auto"></div>
                    <p className="mt-3 text-sm text-gray-600">Chargement...</p>
                </div>
            </div>
        );
    }

    const subtotal = calculateSubtotal();

    return (
        <div className="p-4 max-w-7xl mx-auto">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-7xl">
                {isEdit && (
                    <div className="sticky top-0 z-10 px-6 py-4 border-b bg-gray-50 flex justify-between items-center rounded-t-lg">
                        <h2 className="text-lg font-semibold text-gray-800">Modifier l'Achat #{initialData?.achat?.id}</h2>
                        <button onClick={onClose} className="text-gray-500 hover:text-gray-700 p-1 hover:bg-gray-200 rounded-full transition-all">
                            <X size={20} />
                        </button>
                    </div>
                )}

                <div className="p-6">
                    {!isEdit && (
                        <div className="mb-6">
                            <h2 className="text-xl font-semibold text-gray-800">Nouvel Achat</h2>
                            <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                                <strong>Raccourcis clavier:</strong><br />
                                <span className="inline-block mr-3"><strong>F1/F2/F3</strong>: Barre de recherche (↑/↓/Entrée pour naviguer)</span>
                                <span className="inline-block"><strong>Alt+R/P</strong>: Remise / Montant Payé</span>
                            </p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Search Bar */}
                        <div className="bg-gray-50 border border-gray-300 rounded-lg p-4">
                            <div className="flex items-center gap-3">
                                <div className="relative flex-1">
                                    <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        placeholder="Scanner code-barre, nom ou référence..."
                                        value={search}
                                        onChange={(e) => {
                                            const value = e.target.value;
                                            setSearch(value);
                                            setSelectedSuggestionIndex(-1);
                                            if (!value) {
                                                setSuggestions([]);
                                            } else {
                                                const vLower = value.toLowerCase();
                                                const localMatches = produits.filter((p) =>
                                                    (p.nom && p.nom.toLowerCase().includes(vLower)) ||
                                                    (p.reference && p.reference.toLowerCase().includes(vLower)) ||
                                                    (p.code_barre && String(p.code_barre).includes(vLower))
                                                );
                                                setSuggestions(localMatches.slice(0, 15));
                                            }
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                if (suggestions.length > 0 && selectedSuggestionIndex >= 0 && selectedSuggestionIndex < suggestions.length) {
                                                    handleSelectProduit(suggestions[selectedSuggestionIndex]);
                                                } else if (suggestions.length === 1) {
                                                    handleSelectProduit(suggestions[0]);
                                                } else {
                                                    handleSearchOrScan();
                                                }
                                            } else if (e.key === "ArrowDown") {
                                                e.preventDefault();
                                                if (suggestions.length > 0) {
                                                    setSelectedSuggestionIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : prev));
                                                }
                                            } else if (e.key === "ArrowUp") {
                                                e.preventDefault();
                                                if (suggestions.length > 0) {
                                                    setSelectedSuggestionIndex((prev) => (prev > 0 ? prev - 1 : 0));
                                                }
                                            } else if (e.key === "Escape") {
                                                e.preventDefault();
                                                setSuggestions([]);
                                                setSelectedSuggestionIndex(-1);
                                            }
                                        }}
                                        className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-gray-400 focus:border-transparent"
                                        autoFocus={!isEdit}
                                    />
                                    {search && (
                                        <button
                                            onClick={() => setSearch("")}
                                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={handleSearchOrScan}
                                    className="px-4 py-2 bg-gray-800 text-white text-sm rounded hover:bg-gray-700 transition-colors flex items-center"
                                >
                                    <Barcode size={16} className="mr-1.5" />
                                    Rechercher
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowQuickProductForm(true)}
                                    className="px-4 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors flex items-center shadow-sm"
                                    title="Nouveau Produit"
                                >
                                    <Plus size={18} className="mr-1.5" />
                                    Nouveau
                                </button>
                            </div>

                            {suggestions.length > 0 && (
                                <div className="mt-3 bg-white border border-gray-300 rounded shadow-sm max-h-60 overflow-y-auto">
                                    {suggestions.map((p, idx) => (
                                        <div
                                            key={p.id}
                                            className={`p-3 cursor-pointer border-b last:border-b-0 transition-colors ${idx === selectedSuggestionIndex ? "bg-gray-100 border-l-4 border-gray-800" : "hover:bg-gray-50"
                                                }`}
                                            onClick={() => handleSelectProduit(p)}
                                        >
                                            <div className="flex justify-between items-start">
                                                <div className="flex-1">
                                                    <h4 className="text-sm font-medium text-gray-900">{p.nom}</h4>
                                                    <div className="flex gap-2 mt-1">
                                                        {p.code_barre && (
                                                            <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                                                                <Barcode size={10} className="mr-1" />{p.code_barre}
                                                            </span>
                                                        )}
                                                        {p.reference && (
                                                            <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                                                                <Hash size={10} className="mr-1" />{p.reference}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="text-right ml-3">
                                                    <div className="text-sm font-semibold text-gray-900">
                                                        {parseFloat(p.prix_achat).toFixed(2)} DA
                                                    </div>
                                                    {p.stock && (
                                                        <div className={`text-xs mt-1 ${p.stock.total_quantite === 0 ? 'text-red-600' :
                                                            p.stock.total_quantite <= 10 ? 'text-orange-600' : 'text-green-600'
                                                            }`}>
                                                            Stock: {p.stock.total_quantite || 0}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Basic Info */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">Date d'achat</label>
                                <input
                                    type="date"
                                    name="date_achat"
                                    value={formData.date_achat}
                                    onChange={handleChange}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-gray-400"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">Fournisseur</label>
                                <select
                                    name="fournisseur_id"
                                    value={formData.fournisseur_id}
                                    onChange={(e) => handleFournisseurChange(e.target.value)}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-gray-400"
                                    required
                                >
                                    <option value="">Sélectionner</option>
                                    {fournisseurs.map(f => (
                                        <option key={f.id} value={f.id}>{f.nom}</option>
                                    ))}
                                </select>

                                {formData.fournisseur_id && (
                                    <div className="mt-2 text-xs text-gray-600 flex justify-between">
                                        <span>Crédit: {credit.toFixed(2)} DA</span>
                                        <span className={nouveauCredit > credit ? 'text-orange-600' : 'text-green-600'}>
                                            → {nouveauCredit.toFixed(2)} DA
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Payment */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">État de paiement</label>
                                <select
                                    name="etat_paiement"
                                    value={formData.etat_paiement}
                                    onChange={handleChange}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-gray-400"
                                >
                                    <option value="non payé">Non payé</option>
                                    <option value="versé partiellement">Partiellement</option>
                                    <option value="payé">Payé</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">Montant payé (DA)</label>
                                <input
                                    type="number"
                                    name="montant_paye"
                                    value={formData.montant_paye}
                                    onChange={handleChange}
                                    disabled={formData.etat_paiement !== "versé partiellement"}
                                    className={`w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-gray-400 ${formData.etat_paiement !== "versé partiellement" ? "bg-gray-50 text-gray-500" : ""
                                        }`}
                                />
                            </div>
                        </div>

                        {/* Items */}
                        <div className="border border-gray-300 rounded-lg">
                            <div className="px-4 py-3 border-b border-gray-300 bg-gray-50 flex justify-between items-center">
                                <h3 className="text-sm font-medium text-gray-800">Articles ({formData.items.length})</h3>
                                <button
                                    type="button"
                                    onClick={addItem}
                                    className="flex items-center text-xs bg-gray-800 text-white px-3 py-1.5 rounded hover:bg-gray-700 transition-colors"
                                >
                                    <Plus size={14} className="mr-1" />
                                    Ajouter
                                </button>
                            </div>

                            {formData.items.length === 0 ? (
                                <div className="text-center py-8 text-gray-500">
                                    <Package size={32} className="mx-auto mb-2 text-gray-400" />
                                    <p className="text-xs">Aucun article</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-200">
                                    {formData.items.map((item, index) => {

                                        return (
                                            <div key={index} className="bg-white">
                                                <div
                                                    className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors"
                                                    onClick={() => toggleItemExpansion(index)}
                                                >
                                                    <div className="flex items-center flex-1 min-w-0">
                                                        <ChevronRight
                                                            size={16}
                                                            className={`text-gray-400 mr-2 flex-shrink-0 transition-transform ${expandedItems[index] ? 'rotate-90' : ''}`}
                                                        />

                                                        <div className="flex-1 min-w-0">
                                                            <span className="font-medium text-sm text-gray-900 block truncate">
                                                                {item.produit_id ? getProduitName(item.produit_id) : "Nouvel article"}
                                                            </span>
                                                            <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-600">
                                                                <span>{item.quantite} × {item.prix_unitaire.toFixed(2)} DA</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-3">
                                                        <span className="text-sm font-semibold text-gray-900">
                                                            {(item.quantite * item.prix_unitaire).toFixed(2)} DA
                                                        </span>

                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeItem(index);
                                                            }}
                                                            className="text-gray-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </div>

                                                {expandedItems[index] && (
                                                    <div className="px-4 py-4 border-t border-gray-200 bg-gray-50">
                                                        <div className="grid grid-cols-3 gap-3 mb-4">
                                                            <div>
                                                                <label className="block text-xs font-medium text-gray-700 mb-1">Produit</label>
                                                                <select
                                                                    value={item.produit_id}
                                                                    onChange={(e) => handleItemChange(index, "produit_id", e.target.value)}
                                                                    className="w-full text-xs border border-gray-300 rounded px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-400"
                                                                    required
                                                                >
                                                                    <option value="">Sélectionner</option>
                                                                    {produits.map((p) => (
                                                                        <option key={p.id} value={p.id}>{p.nom}</option>
                                                                    ))}
                                                                </select>
                                                            </div>

                                                            <div>
                                                                <label className="block text-xs font-medium text-blue-700 mb-1">Qté Constantine</label>
                                                                <input
                                                                    ref={el => quantityInputRefs.current[index] = el}
                                                                    type="number"
                                                                    value={item.quantite_constantine ?? 0}
                                                                    onChange={(e) => handleItemChange(index, "quantite_constantine", Math.max(0, Number(e.target.value)))}
                                                                    onKeyDown={(e) => handleQuantityKeyDown(e, index)}
                                                                    className="w-full text-sm border border-blue-300 rounded px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400 font-medium"
                                                                    min="0"
                                                                />
                                                            </div>

                                                            <div>
                                                                <label className="block text-xs font-medium text-emerald-700 mb-1">Qté SNTP</label>
                                                                <input
                                                                    type="number"
                                                                    value={item.quantite_sntp ?? 0}
                                                                    onChange={(e) => handleItemChange(index, "quantite_sntp", Math.max(0, Number(e.target.value)))}
                                                                    className="w-full text-sm border border-emerald-300 rounded px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-400 font-medium"
                                                                    min="0"
                                                                />
                                                                <span className="text-[11px] text-gray-500">Total: {item.quantite}</span>
                                                            </div>

                                                            <div>
                                                                <label className="block text-xs font-medium text-gray-700 mb-1">Prix unitaire</label>
                                                                <div className="px-2 py-1.5 bg-gray-100 border border-gray-300 rounded text-sm font-medium text-gray-700">
                                                                    {item.prix_unitaire.toFixed(2)} DA
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Summary */}
                        <div className="border border-gray-300 rounded-lg p-4 bg-gray-50">
                            <div className="grid grid-cols-2 gap-4 mb-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">Remise (DA)</label>
                                    <input
                                        type="number"
                                        name="remise"
                                        value={formData.remise}
                                        onChange={handleChange}
                                        min="0"
                                        max={subtotal}
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-gray-400"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2 pt-3 border-t border-gray-300">
                                <div className="flex justify-between text-sm text-gray-700">
                                    <span>Sous-total:</span>
                                    <span className="font-medium">{subtotal.toFixed(2)} DA</span>
                                </div>

                                {formData.remise > 0 && (
                                    <div className="flex justify-between text-sm text-green-600">
                                        <span>Remise:</span>
                                        <span className="font-medium">-{formData.remise.toFixed(2)} DA</span>
                                    </div>
                                )}

                                <div className="flex justify-between items-center pt-2 border-t border-gray-300">
                                    <div>
                                        <h3 className="text-base font-semibold text-gray-900">Total</h3>
                                        <p className="text-xs text-gray-600">{formData.items.length} article(s)</p>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-2xl font-bold text-gray-900">
                                            {formData.prix_total.toFixed(2)} DA
                                        </div>
                                        {formData.etat_paiement !== "non payé" && (
                                            <div className="text-xs text-gray-600 mt-0.5">
                                                {formData.etat_paiement === "payé"
                                                    ? "Payé intégralement"
                                                    : `${formData.montant_paye.toFixed(2)} DA payés`}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex justify-end space-x-3 pt-2">
                            {isEdit && (
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="px-5 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                                >
                                    Annuler
                                </button>
                            )}
                            <button
                                type="submit"
                                className="px-6 py-2 bg-gray-800 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors flex items-center"
                            >
                                <Save size={16} className="mr-1.5" />
                                {isEdit ? "Mettre à jour" : "Sauvegarder"}
                            </button>
                        </div>
                    </form>
                </div>

                {showQuickProductForm && (
                    <QuickProductForm
                        categories={[]} // Will fetch inside or can pass from here if available
                        onClose={() => setShowQuickProductForm(false)}
                        onSuccess={handleQuickProductSuccess}
                    />
                )}
            </div>
        </div>
    );
};

export default AchatForm;