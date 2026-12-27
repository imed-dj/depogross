import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
    Search,
    Plus,
    Edit,
    Trash2,
    User,
    Phone,
    Mail,
    CreditCard,
    Loader,
    History,
    Banknote,
    AlertTriangle,
    Coins
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Swal from 'sweetalert2';
import API_BASE from "../utils/api";
import CreditHistoryModal from '../components/CreditHistoryModal';

export default function FournisseurList() {
    const [fournisseurs, setFournisseurs] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);

    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [selectedHistoryEntity, setSelectedHistoryEntity] = useState(null);
    const [eur100, setEur100] = useState(() => Number(localStorage.getItem('rate_eur_100')) || 27000);
    const [usd100, setUsd100] = useState(() => Number(localStorage.getItem('rate_usd_100')) || 24500);

    const { t } = useTranslation();

    useEffect(() => {
        fetchFournisseurs();
        fetch(`${API_BASE}/api/depenses/rates`)
            .then((r) => r.ok ? r.json() : null)
            .then((data) => {
                if (data?.eur_100) {
                    setEur100(Number(data.eur_100));
                    localStorage.setItem('rate_eur_100', String(data.eur_100));
                }
                if (data?.usd_100) {
                    setUsd100(Number(data.usd_100));
                    localStorage.setItem('rate_usd_100', String(data.usd_100));
                }
            })
            .catch(() => { });
    }, []);

    const handleConfigureRates = async () => {
        const { value: rates } = await Swal.fire({
            title: '💱 Taux de change (pour 100 € / 100 $)',
            html: `
                <div class="text-left space-y-3">
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-1">100 EUR (€) en Dinar Algérien (DA)</label>
                        <input id="rate-eur" type="number" class="swal2-input !m-0 w-full" value="${eur100}">
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-1">100 USD ($) en Dinar Algérien (DA)</label>
                        <input id="rate-usd" type="number" class="swal2-input !m-0 w-full" value="${usd100}">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Enregistrer',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const eVal = Number(document.getElementById('rate-eur').value);
                const uVal = Number(document.getElementById('rate-usd').value);
                if (!eVal || eVal <= 0 || !uVal || uVal <= 0) {
                    Swal.showValidationMessage('Veuillez saisir des taux valides');
                    return false;
                }
                return { eur_100: eVal, usd_100: uVal };
            }
        });

        if (!rates) return;
        setEur100(rates.eur_100);
        setUsd100(rates.usd_100);
        localStorage.setItem('rate_eur_100', String(rates.eur_100));
        localStorage.setItem('rate_usd_100', String(rates.usd_100));
        fetch(`${API_BASE}/api/depenses/rates`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(rates)
        }).catch(() => { });

        Swal.fire({ title: '✅ Taux mis à jour', icon: 'success', timer: 1500, showConfirmButton: false });
    };

    const fetchFournisseurs = async () => {
        setLoading(true);
        try {
            const res = await fetch(API_BASE + "/api/fournisseurs");
            if (!res.ok) throw new Error('Failed to fetch suppliers');
            const data = await res.json();
            setFournisseurs(data);
        } catch (err) {
            console.error("Erreur récupération fournisseurs:", err);
            Swal.fire({
                title: '❌ ' + t("error"),
                text: t("error_loading_suppliers"),
                icon: 'error',
                confirmButtonText: t("ok"),
                customClass: {
                    popup: 'rounded-xl shadow-2xl'
                }
            });
        }
        setLoading(false);
    };

    const handleDelete = async (id) => {
        const supplier = fournisseurs.find(f => f.id === id);

        const result = await Swal.fire({
            title: '🗑️ ' + t("confirm_delete_supplier"),
            html: `
                <div class="text-left">
                    <p class="text-gray-700 mb-3">${t("confirm_delete_supplier_text")}</p>
                    <div class="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p class="font-medium text-red-800">${supplier.nom}</p>
                        ${supplier.telephone ? `<p class="text-sm text-red-600">${supplier.telephone}</p>` : ''}
                    </div>
                    <p class="text-red-600 text-sm mt-3 font-medium">${t("delete_warning_irreversible")}</p>
                </div>
            `,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: '🗑️ ' + t("delete"),
            cancelButtonText: '❌ ' + t("cancel"),
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            customClass: {
                popup: 'rounded-xl shadow-2xl',
                confirmButton: 'px-4 py-2 rounded-lg font-medium',
                cancelButton: 'px-4 py-2 rounded-lg font-medium'
            }
        });

        if (!result.isConfirmed) return;

        setDeletingId(id);
        try {
            const res = await fetch(`${API_BASE}/api/fournisseurs/${id}`, {
                method: "DELETE"
            });

            if (!res.ok) throw new Error('Failed to delete supplier');

            setFournisseurs((prev) => prev.filter((f) => f.id !== id));

            // Success notification
            Swal.fire({
                title: '✅ ' + t("success"),
                text: t("supplier_deleted_successfully"),
                icon: 'success',
                confirmButtonText: t("ok"),
                timer: 2000,
                timerProgressBar: true,
                customClass: {
                    popup: 'rounded-xl shadow-2xl'
                }
            });

        } catch (err) {
            console.error("Erreur suppression fournisseur:", err);
            Swal.fire({
                title: '❌ ' + t("error"),
                text: t("error_deleting_supplier"),
                icon: 'error',
                confirmButtonText: t("ok"),
                customClass: {
                    popup: 'rounded-xl shadow-2xl'
                }
            });
        }
        setDeletingId(null);
    };

    const showSupplierDetails = (supplier) => {
        Swal.fire({
            title: `👤 ${supplier.nom}`,
            html: `
                <div class="text-left space-y-4">
                    <div class="bg-gray-50 rounded-lg p-4">
                        <h4 class="font-semibold text-gray-800 mb-2">${t("contact_information")}</h4>
                        ${supplier.telephone ? `
                            <div class="flex items-center gap-2 mb-2">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                                </svg>
                                <span class="text-gray-700">${supplier.telephone}</span>
                            </div>
                        ` : ''}
                        ${supplier.email ? `
                            <div class="flex items-center gap-2 mb-2">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                                    <polyline points="22,6 12,13 2,6"/>
                                </svg>
                                <span class="text-gray-700">${supplier.email}</span>
                            </div>
                        ` : ''}
                        ${supplier.adresse ? `
                            <div class="flex items-start gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-600 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                                    <circle cx="12" cy="10" r="3"/>
                                </svg>
                                <span class="text-gray-700">${supplier.adresse}</span>
                            </div>
                        ` : ''}
                    </div>
                    
                    <div class="bg-${supplier.credit > 0 ? 'red' : 'green'}-50 rounded-lg p-4">
                        <h4 class="font-semibold text-gray-800 mb-2">${t("financial_information")}</h4>
                        <div class="flex items-center gap-2">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-${supplier.credit > 0 ? 'red' : 'green'}-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                            </svg>
                            <span class="font-medium text-${supplier.credit > 0 ? 'red' : 'green'}-800">
                                ${t("credit")}: ${formatCredit(supplier.credit)}
                            </span>
                        </div>
                    </div>
                </div>
            `,
            width: '500px',
            showCloseButton: true,
            showConfirmButton: false,
            customClass: {
                popup: 'rounded-xl shadow-2xl'
            }
        });
    };

    const handleVersement = async (supplier) => {
        const { value: formValues } = await Swal.fire({
            title: `💸 ${t("record_payment")} - ${supplier.nom}`,
            html: `
                <div class="text-left space-y-4">
                    <div class="bg-blue-50 p-4 rounded-lg">
                        <p class="text-sm text-blue-800">${t("current_credit")}: <strong>${formatCredit(supplier.credit)}</strong></p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Devise</label>
                        <select id="swal-currency" class="swal2-input !m-0 w-full">
                            <option value="DZD">DZD (Dinar Algérien)</option>
                            <option value="EUR">EUR (€) — 100€ = ${eur100.toLocaleString('fr-FR')} DA</option>
                            <option value="USD">USD ($) — 100$ = ${usd100.toLocaleString('fr-FR')} DA</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">${t("amount")} *</label>
                        <input id="swal-amount" type="number" step="any" class="swal2-input !m-0 w-full" placeholder="Ex: 10000">
                    </div>
                    <div id="swal-converted-box" class="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-sm font-bold text-emerald-800">
                        Équivalent en DA: 0 DA
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">${t("description")}</label>
                        <input id="swal-description" type="text" class="swal2-input !m-0 w-full" placeholder="${t("description")}">
                    </div>
                </div>
            `,
            didOpen: () => {
                const currEl = document.getElementById('swal-currency');
                const amtEl = document.getElementById('swal-amount');
                const boxEl = document.getElementById('swal-converted-box');
                const updatePreview = () => {
                    const val = parseFloat(amtEl.value) || 0;
                    const curr = currEl.value;
                    const dzd = curr === 'EUR' ? (val * eur100) / 100 : curr === 'USD' ? (val * usd100) / 100 : val;
                    boxEl.textContent = `Équivalent en DA: ${dzd.toLocaleString('fr-FR')} DA`;
                };
                currEl.addEventListener('change', updatePreview);
                amtEl.addEventListener('input', updatePreview);
            },
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: t("confirm_payment"),
            cancelButtonText: t("cancel"),
            preConfirm: () => {
                const rawAmount = parseFloat(document.getElementById('swal-amount').value);
                const curr = document.getElementById('swal-currency').value;
                const userDesc = document.getElementById('swal-description').value;
                if (!rawAmount || rawAmount <= 0) {
                    Swal.showValidationMessage(t("valid_amount_required"));
                    return false;
                }
                const dzdAmount = curr === 'EUR' ? (rawAmount * eur100) / 100 : curr === 'USD' ? (rawAmount * usd100) / 100 : rawAmount;
                const rateNote = curr === 'EUR'
                    ? `${rawAmount} EUR (100 EUR = ${eur100} DA)`
                    : curr === 'USD'
                        ? `${rawAmount} USD (100 USD = ${usd100} DA)`
                        : '';
                const description = [rateNote, userDesc].filter(Boolean).join(' • ');
                return { amount: dzdAmount, description };
            },
            customClass: {
                popup: 'rounded-xl shadow-2xl',
                confirmButton: 'bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium',
                cancelButton: 'bg-gray-400 hover:bg-gray-500 text-white px-6 py-2 rounded-lg font-medium'
            }
        });

        if (formValues) {
            try {
                const res = await fetch(`${API_BASE}/api/fournisseurs/${supplier.id}/versement`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formValues)
                });

                if (!res.ok) {
                    const errorData = await res.json();
                    throw new Error(errorData.error || errorData.message || 'Failed to record payment');
                }

                const result = await res.json();

                Swal.fire({
                    title: '✅ ' + t("success"),
                    text: t("payment_recorded_success"),
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                });

                fetchFournisseurs(); // Refresh list
            } catch (err) {
                console.error("Error recording versement:", err);
                Swal.fire('❌ ' + t("error"), err.message || t("error_operation"), 'error');
            }
        }
    };

    const showHistory = (supplier) => {
        setSelectedHistoryEntity(supplier);
        setShowHistoryModal(true);
    };

    const filtered = useMemo(() => {
        const lowerSearch = search.toLowerCase();
        return fournisseurs.filter((f) =>
            f.nom.toLowerCase().includes(lowerSearch) ||
            f.telephone?.includes(lowerSearch) ||
            f.email?.toLowerCase().includes(lowerSearch)
        );
    }, [fournisseurs, search]);

    const totalCredit = useMemo(() =>
        fournisseurs.reduce((sum, f) => sum + (Number(f.credit) || 0), 0),
        [fournisseurs]
    );
    const debtorsCount = useMemo(() =>
        fournisseurs.filter(f => Number(f.credit) > 0).length,
        [fournisseurs]
    );

    const formatCredit = (amount) => {
        return new Intl.NumberFormat('fr-FR', {
            style: 'currency',
            currency: 'DZD'
        }).format(amount || 0).replace('DZD', t('currency'));
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">{t("suppliers_management")}</h1>
                    <p className="text-gray-600">{t("suppliers_list_description")}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={handleConfigureRates}
                        className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-lg transition-colors font-medium"
                    >
                        <Coins size={18} />
                        <span>100€ = {eur100.toLocaleString('fr-FR')} DA</span>
                    </button>
                    <Link
                        to="/fournisseurs/new"
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
                    >
                        <Plus size={20} />
                        {t("new_supplier")}
                    </Link>
                </div>
            </div>

            {/* Search Bar */}
            <div className="relative mb-6">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search size={20} className="text-gray-400" />
                </div>
                <input
                    type="text"
                    placeholder={t("search_placeholder")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 pr-4 py-3 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
            </div>

            {/* Results Count + Total Credit Card */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-gray-600">
                    {filtered.length} {t("supplier")}{filtered.length !== 1 ? "s" : ""} {t("found")}
                </p>
                {!loading && (
                    <div className="flex flex-wrap gap-3">
                        <div className="flex items-center gap-3 bg-white border border-rose-100 rounded-xl px-4 py-2.5 shadow-sm">
                            <div className="p-1.5 bg-rose-50 rounded-lg">
                                <CreditCard size={16} className="text-rose-500" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('total_credit', 'Total Dettes Fournisseurs')}</p>
                                <p className={`text-base font-black tabular-nums ${totalCredit > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {new Intl.NumberFormat('fr-DZ').format(totalCredit)} DA
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 bg-white border border-orange-100 rounded-xl px-4 py-2.5 shadow-sm">
                            <div className="p-1.5 bg-orange-50 rounded-lg">
                                <AlertTriangle size={16} className="text-orange-500" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('debtors', 'Fournisseurs Débiteurs')}</p>
                                <p className="text-base font-black text-orange-600">{debtorsCount}</p>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Loading State */}
            {loading ? (
                <div className="flex justify-center items-center h-64">
                    <div className="text-center">
                        <Loader size={40} className="animate-spin text-blue-600 mx-auto mb-4" />
                        <p className="text-gray-600">{t("loading_suppliers")}</p>
                    </div>
                </div>
            ) : (
                /* Fournisseurs Table */
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("supplier")}
                                    </th>
                                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("contact")}
                                    </th>
                                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("credit")}
                                    </th>
                                    <th className="px-6 py-4 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("actions")}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {filtered.map((f) => (
                                    <tr
                                        key={f.id}
                                        className="hover:bg-gray-50 transition-colors cursor-pointer"
                                        onClick={() => showSupplierDetails(f)}
                                    >
                                        {/* Nom et Adresse */}
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="bg-blue-100 p-2 rounded-full">
                                                    <User size={20} className="text-blue-600" />
                                                </div>
                                                <div>
                                                    <div className="font-medium text-gray-900">{f.nom}</div>
                                                    {f.adresse && (
                                                        <div className="text-sm text-gray-500 truncate max-w-xs">
                                                            {f.adresse}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>

                                        {/* Contact Info */}
                                        <td className="px-6 py-4">
                                            <div className="space-y-1">
                                                {f.telephone && (
                                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                                        <Phone size={16} />
                                                        {f.telephone}
                                                    </div>
                                                )}
                                                {f.email && (
                                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                                        <Mail size={16} />
                                                        <span className="truncate max-w-xs">{f.email}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </td>

                                        {/* Credit */}
                                        <td className="px-6 py-4">
                                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${(f.credit || 0) > 0
                                                ? 'bg-red-100 text-red-800'
                                                : 'bg-green-100 text-green-800'
                                                }`}>
                                                <CreditCard size={16} />
                                                {formatCredit(f.credit)}
                                            </div>
                                        </td>

                                        {/* Actions */}
                                        <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex justify-end gap-2">
                                                <Link
                                                    to={`/fournisseurs/${f.id}/edit`}
                                                    className="flex items-center gap-1 px-3 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                                                    title={t("edit")}
                                                >
                                                    <Edit size={16} />
                                                    <span className="hidden sm:inline">{t("edit")}</span>
                                                </Link>
                                                <button
                                                    onClick={() => handleVersement(f)}
                                                    className="flex items-center gap-1 px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors"
                                                    title={t("record_payment")}
                                                >
                                                    <Banknote size={16} />
                                                    <span className="hidden sm:inline">{t("versement")}</span>
                                                </button>
                                                <button
                                                    onClick={() => showHistory(f)}
                                                    className="flex items-center gap-1 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                                                    title={t("view_history")}
                                                >
                                                    <History size={16} />
                                                    <span className="hidden sm:inline">{t("history")}</span>
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(f.id)}
                                                    disabled={deletingId === f.id}
                                                    className="flex items-center gap-1 px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                                    title={t("delete")}
                                                >
                                                    {deletingId === f.id ? (
                                                        <Loader size={16} className="animate-spin" />
                                                    ) : (
                                                        <Trash2 size={16} />
                                                    )}
                                                    <span className="hidden sm:inline">{t("delete")}</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Empty State */}
                    {filtered.length === 0 && !loading && (
                        <div className="text-center py-12">
                            <div className="bg-gray-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                                <User size={32} className="text-gray-400" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 mb-2">
                                {t("no_supplier_found")}
                            </h3>
                            <p className="text-gray-600 mb-4">
                                {search ? t("no_search_results") : t("add_first_supplier")}
                            </p>
                            {!search && (
                                <Link
                                    to="/fournisseurs/new"
                                    className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
                                >
                                    <Plus size={20} />
                                    {t("add_supplier")}
                                </Link>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Credit History Modal */}
            <CreditHistoryModal
                isOpen={showHistoryModal}
                onClose={() => {
                    setShowHistoryModal(false);
                    setSelectedHistoryEntity(null);
                }}
                entityId={selectedHistoryEntity?.id}
                entityType="fournisseur"
                onUpdate={fetchFournisseurs}
            />
        </div>
    );
}