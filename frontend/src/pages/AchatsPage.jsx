import React, { useState, useEffect } from 'react';
import { Search, ShoppingCart, Plus, Edit, Eye, ChevronDown, X, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import Swal from 'sweetalert2';
import { useTranslation } from "react-i18next";

import AchatForm from '../components/AchatForm';
import AchatDetails from '../components/AchatDetails';
import API_BASE from "../utils/api";


const AchatsPage = () => {
    const [achats, setAchats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fournisseurs, setFournisseurs] = useState([]);
    const [produits, setProduits] = useState([]);
    const [stats, setStats] = useState({ total: 0, paid: 0, pending: 0, partial: 0 });

    const [etat, setEtat] = useState('');
    const [search, setSearch] = useState('');
    const [fournisseurFilter, setFournisseurFilter] = useState('');
    const [dateFromFilter, setDateFromFilter] = useState('');
    const [dateToFilter, setDateToFilter] = useState('');
    const [prixMinFilter, setPrixMinFilter] = useState('');
    const [prixMaxFilter, setPrixMaxFilter] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [totalCount, setTotalCount] = useState(0);
    const [selectedAchat, setSelectedAchat] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [showEditForm, setShowEditForm] = useState(false);
    const [showDetails, setShowDetails] = useState(false);
    const [sortBy, setSortBy] = useState('date');
    const [showSortMenu, setShowSortMenu] = useState(false);

    const { t } = useTranslation();

    // --- API Calls ---
    const fetchAchats = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.append('page', page);
            if (etat) params.append('etat', etat);
            if (search) params.append('search', search);
            if (fournisseurFilter) params.append('fournisseur', fournisseurFilter);
            if (dateFromFilter) params.append('date_from', dateFromFilter);
            if (dateToFilter) params.append('date_to', dateToFilter);
            if (prixMinFilter) params.append('prix_min', prixMinFilter);
            if (prixMaxFilter) params.append('prix_max', prixMaxFilter);

            const response = await fetch(`${API_BASE}/api/achats?${params}`);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            // FIX: Handle the nested structure
            const achatsData = data.results?.achats || data.results || [];
            const total = data.results?.total || data.total || 0;
            const hasMoreData = data.results?.hasMore || data.has_more || false;
            const totalPagesData = data.total_pages || Math.ceil(total / (data.per_page || 50)) || 1;

            setAchats(achatsData);
            setTotalPages(totalPagesData);
            setHasMore(hasMoreData);
            setTotalCount(total);

            // Calculate stats from the actual data
            setStats({
                total: total,
                paid: achatsData.filter(a => a.etat_paiement === 'payé').length,
                pending: achatsData.filter(a => a.etat_paiement === 'non payé').length,
                partial: achatsData.filter(a => a.etat_paiement === 'versé partiellement').length
            });
        } catch (err) {
            console.error('Error fetching achats:', err);
            setAchats([]);
            setStats({ total: 0, paid: 0, pending: 0, partial: 0 });
            setTotalPages(1);
            setHasMore(false);
            setTotalCount(0);
        } finally {
            setLoading(false);
        }
    };

    const fetchFournisseurs = async () => {
        try {
            const response = await fetch(API_BASE + '/api/fournisseurs');
            const data = await response.json();
            setFournisseurs(data.results || data || []);
        } catch {
            setFournisseurs([]);
        }
    };

    const fetchProduits = async () => {
        try {
            const response = await fetch(API_BASE + '/api/produits');
            const data = await response.json();
            setProduits(data.results || data || []);
        } catch {
            setProduits([]);
        }
    };

    const getAchatById = async (id) => {
        try {
            const response = await fetch(`${API_BASE}/api/achats/${id}`);
            const data = await response.json();
            return data;
        } catch {
            return null;
        }
    };

    const createAchat = async (payload) => {
        const response = await fetch(API_BASE + '/api/achats', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        return response.json();
    };

    const updateAchat = async (id, payload) => {
        const response = await fetch(`${API_BASE}/api/achats/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        return response.json();
    };

    const deleteAchat = async (id) => {
        const response = await fetch(`${API_BASE}/api/achats/${id}`, {
            method: 'DELETE',
        });
        return response.json();
    };

    useEffect(() => {
        fetchFournisseurs();
        fetchProduits();
    }, []);

    useEffect(() => {
        fetchAchats();
    }, [page, etat, fournisseurFilter]);

    // --- Form Submit (Create) ---
    const handleCreate = () => {
        setShowForm(false);
        fetchAchats();
    };



    const handleDelete = async (id, fournisseurNom, prixTotal) => {
        const result = await Swal.fire({
            title: t("are_you_sure"),
            html: `
                <div style="text-align: center;">
                    <p>${t("delete_purchase_warning")}</p>
                    <p><strong>${t("supplier")}:</strong> ${fournisseurNom}</p>
                    <p><strong>${t("amount")}:</strong> ${formatCurrency(prixTotal)}</p>
                    <p style="color: #e53e3e; font-weight: bold; margin-top: 15px;">
                        ${t("irreversible_action")}
                    </p>
                </div>
            `,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: t("yes_delete"),
            cancelButtonText: t("cancel"),
            reverseButtons: true,
            customClass: {
                popup: 'custom-swal-popup',
                confirmButton: 'custom-swal-confirm',
                cancelButton: 'custom-swal-cancel'
            }
        });

        if (result.isConfirmed) {
            try {
                const response = await fetch(`${API_BASE}/api/achats/${id}`, {
                    method: 'DELETE',
                });

                if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    throw new Error(errData.error || `Server error ${response.status}`);
                }

                Swal.fire({
                    title: t("deleted"),
                    text: t("purchase_deleted_success"),
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false
                });

                fetchAchats();
            } catch (err) {
                console.error('Error deleting achat:', err);

                Swal.fire({
                    title: t("error"),
                    text: err.message || t("error_deleting_purchase"),
                    icon: 'error',
                    confirmButtonText: t("ok")
                });
            }
        }
    };

    const handleSelect = async (id) => {
        const achat = await getAchatById(id);
        setSelectedAchat(achat);
        setShowDetails(true);
    };

    const handleEdit = async (id) => {
        const achat = await getAchatById(id);
        setSelectedAchat(achat);
        setShowEditForm(true);
        setShowDetails(false);
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('fr-DZ', {
            style: 'currency',
            currency: 'DZD',
            minimumFractionDigits: 2
        }).format(amount || 0);
    };

    const getStatusBadge = (etat) => {
        switch ((etat || '').toLowerCase()) {
            case 'payé':
                return { label: t("paid"), color: 'text-green-600 font-semibold' };
            case 'versé partiellement':
                return { label: t("partial"), color: 'text-yellow-600 font-semibold' };
            case 'non payé':
            default:
                return { label: t("unpaid"), color: 'text-red-600 font-semibold' };
        }
    };

    const closeModal = () => {
        setShowForm(false);
        setShowEditForm(false);
        setShowDetails(false);
        setSelectedAchat(null);
    };

    const handleSearch = () => {
        setPage(1);
        fetchAchats();
    };

    const handleAdvancedFilter = () => {
        setPage(1);
        fetchAchats();
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    };

    const getSortOptions = () => [
        { value: 'date', label: t("date") },
        { value: 'numero', label: t("number") },
        { value: 'fournisseur', label: t("supplier") },
        { value: 'prix_total', label: t("total_price") }
    ];

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return 'N/A';
        return date.toLocaleDateString('fr-FR');
    };

    // Pagination handlers
    const handlePreviousPage = () => {
        if (page > 1) {
            setPage(page - 1);
        }
    };

    const handleNextPage = () => {
        if (hasMore) {
            setPage(page + 1);
        }
    };

    const handlePageChange = (newPage) => {
        setPage(newPage);
    };

    // Generate page numbers for pagination
    const getPageNumbers = () => {
        const pages = [];
        const maxVisiblePages = 5;

        if (totalPages <= maxVisiblePages) {
            for (let i = 1; i <= totalPages; i++) {
                pages.push(i);
            }
        } else {
            const startPage = Math.max(1, page - 2);
            const endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

            for (let i = startPage; i <= endPage; i++) {
                pages.push(i);
            }
        }

        return pages;
    };

    // Debug: Log the data to see what's happening
    useEffect(() => {
        console.log('Achats data:', achats);
        console.log('Loading:', loading);
        console.log('Total count:', totalCount);
    }, [achats, loading, totalCount]);

    return (
        <div className="min-h-screen bg-gray-50 p-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center space-x-3">
                    <ShoppingCart className="text-gray-600" size={32} />
                    <h1 className="text-2xl font-medium text-gray-800">{t("purchase_management")}</h1>
                </div>
            </div>

            {/* Search and Filters */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
                {/* First Row - Search and Main Filters */}
                <div className="flex items-center space-x-4">
                    {/* Search */}
                    <div className="flex items-center bg-white rounded-lg shadow-sm border border-gray-200 px-4 py-2 flex-1">
                        <Search className="text-gray-400 mr-3" size={20} />
                        <input
                            type="text"
                            placeholder={t("search_placeholder")}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyPress={handleKeyPress}
                            className="flex-1 outline-none text-gray-700"
                        />
                    </div>

                    <button
                        onClick={handleSearch}
                        className="px-6 py-2 bg-orange-400 hover:bg-orange-500 text-white rounded-lg font-medium transition-colors whitespace-nowrap"
                    >
                        {t("search")}
                    </button>
                </div>

                {/* Second Row - Filters and Sort */}
                <div className="flex items-center space-x-4">
                    {/* Payment Status Filter */}
                    <select
                        value={etat}
                        onChange={(e) => setEtat(e.target.value)}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-lg text-gray-700 outline-none focus:border-blue-500"
                    >
                        <option value="">{t("all_statuses")}</option>
                        <option value="non payé">{t("unpaid")}</option>
                        <option value="versé partiellement">{t("partial")}</option>
                        <option value="payé">{t("paid")}</option>
                    </select>

                    {/* Fournisseur Filter */}
                    <select
                        value={fournisseurFilter}
                        onChange={(e) => setFournisseurFilter(e.target.value)}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-lg text-gray-700 outline-none focus:border-blue-500"
                    >
                        <option value="">{t("all_suppliers")}</option>
                        {fournisseurs.map((fournisseur) => (
                            <option key={fournisseur.id} value={fournisseur.id}>
                                {fournisseur.nom}
                            </option>
                        ))}
                    </select>

                    {/* Sort Dropdown */}
                    <div className="relative">
                        <button
                            onClick={() => setShowSortMenu(!showSortMenu)}
                            className="flex items-center px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors whitespace-nowrap"
                        >
                            <span className="text-orange-400 mr-2">{t("sort_by")}</span>
                            <ChevronDown size={16} />
                        </button>

                        {showSortMenu && (
                            <div className="absolute right-0 top-12 bg-gray-800 text-white rounded-lg shadow-lg py-2 min-w-[150px] z-10">
                                {getSortOptions().map((option) => (
                                    <button
                                        key={option.value}
                                        onClick={() => {
                                            setSortBy(option.value);
                                            setShowSortMenu(false);
                                        }}
                                        className={`block w-full text-left px-4 py-2 hover:bg-gray-700 transition-colors ${sortBy === option.value ? 'text-orange-400' : ''
                                            }`}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Additional Filters Row */}
                <div className="lg:col-span-2 bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <div className="flex items-end space-x-4 flex-wrap gap-y-4">
                        {/* Date Range Filter */}
                        <div className="flex flex-col space-y-1">
                            <label className="text-sm text-gray-700 font-medium">{t("date_from")}:</label>
                            <input
                                type="date"
                                value={dateFromFilter}
                                onChange={(e) => setDateFromFilter(e.target.value)}
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter') {
                                        handleAdvancedFilter();
                                    }
                                }}
                                className="px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            />
                        </div>

                        <div className="flex flex-col space-y-1">
                            <label className="text-sm text-gray-700 font-medium">{t("date_to")}:</label>
                            <input
                                type="date"
                                value={dateToFilter}
                                onChange={(e) => setDateToFilter(e.target.value)}
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter') {
                                        handleAdvancedFilter();
                                    }
                                }}
                                className="px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            />
                        </div>

                        {/* Price Range Filter */}
                        <div className="flex flex-col space-y-1">
                            <label className="text-sm text-gray-700 font-medium">{t("min_price")} (DA):</label>
                            <input
                                type="number"
                                placeholder="0.00"
                                value={prixMinFilter}
                                onChange={(e) => setPrixMinFilter(e.target.value)}
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter') {
                                        handleAdvancedFilter();
                                    }
                                }}
                                className="px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-36"
                                min="0"
                                step="0.01"
                            />
                        </div>

                        <div className="flex flex-col space-y-1">
                            <label className="text-sm text-gray-700 font-medium">{t("max_price")} (DA):</label>
                            <input
                                type="number"
                                placeholder="999999.99"
                                value={prixMaxFilter}
                                onChange={(e) => setPrixMaxFilter(e.target.value)}
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter') {
                                        handleAdvancedFilter();
                                    }
                                }}
                                className="px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-36"
                                min="0"
                                step="0.01"
                            />
                        </div>

                        {/* Apply Filters Button */}
                        <div className="flex flex-col justify-end">
                            <button
                                onClick={handleAdvancedFilter}
                                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors whitespace-nowrap"
                            >
                                {t("apply_filters")}
                            </button>
                        </div>

                        {/* Clear Filters */}
                        {(search || etat || fournisseurFilter || dateFromFilter || dateToFilter || prixMinFilter || prixMaxFilter) && (
                            <div className="flex flex-col justify-end">
                                <button
                                    onClick={() => {
                                        setSearch('');
                                        setEtat('');
                                        setFournisseurFilter('');
                                        setDateFromFilter('');
                                        setDateToFilter('');
                                        setPrixMinFilter('');
                                        setPrixMaxFilter('');
                                        setPage(1);
                                        fetchAchats();
                                    }}
                                    className="px-6 py-2 text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors whitespace-nowrap"
                                >
                                    {t("clear_filters")}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                            <th className="text-left py-4 px-6 font-medium text-gray-700">{t("purchase_number")}</th>
                            <th className="text-left py-4 px-6 font-medium text-gray-700">{t("supplier")}</th>
                            <th className="text-left py-4 px-6 font-medium text-gray-700">{t("date")}</th>
                            <th className="text-left py-4 px-6 font-medium text-gray-700">{t("total_price")}</th>
                            <th className="text-left py-4 px-6 font-medium text-gray-700">{t("amount_paid")}</th>
                            <th className="text-left py-4 px-6 font-medium text-gray-700">{t("payment_status")}</th>
                            <th className="text-right py-4 px-6 font-medium text-gray-700">{t("actions")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="7" className="py-12 text-center text-gray-500">
                                    {t("loading")}...
                                </td>
                            </tr>
                        ) : achats.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="py-12 text-center text-gray-500">
                                    {t("no_purchases_found")}
                                </td>
                            </tr>
                        ) : (
                            achats.map((achat, index) => {
                                const statusBadge = getStatusBadge(achat.etat_paiement);
                                return (
                                    <tr key={achat.id || index}
                                        className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                                        <td className="py-4 px-6 text-gray-800 font-medium">
                                            {achat.numero || `#${achat.id || index + 1}`}
                                        </td>
                                        <td className="py-4 px-6 text-gray-700">
                                            {achat.fournisseur_nom || 'N/A'}
                                        </td>
                                        <td className="py-4 px-6 text-gray-700">
                                            {formatDate(achat.date_achat)}
                                        </td>
                                        <td className="py-4 px-6 text-gray-700">
                                            {formatCurrency(achat.prix_total)}
                                        </td>
                                        <td className="py-4 px-6">
                                            <span className={`font-medium ${achat.montant_paye > 0 ? 'text-green-600' : 'text-blue-600 underline cursor-pointer hover:text-blue-800'
                                                }`}>
                                                {formatCurrency(achat.montant_paye)}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6">
                                            <span
                                                className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadge.color}`}>
                                                {statusBadge.label}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 text-right">
                                            <div className="flex items-center justify-end space-x-2">
                                                <button
                                                    onClick={() => handleSelect(achat.id)}
                                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                    title={t("view_details")}
                                                >
                                                    <Eye size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleEdit(achat.id)}
                                                    className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                                    title={t("edit")}
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(achat.id, achat.fournisseur_nom, achat.prix_total)}
                                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                    title={t("delete")}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {/* Footer Stats and Pagination */}
            <div className="flex items-center justify-between mt-6">
                <div className="text-gray-600">
                    {t("showing")} <span className="font-medium text-gray-800">{achats.length}</span> {t("of")} <span className="font-medium text-gray-800">{totalCount}</span> {t("purchases")}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="flex items-center space-x-2">
                        {/* Previous Button */}
                        <button
                            onClick={handlePreviousPage}
                            disabled={page === 1}
                            className="flex items-center px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                        >
                            <ChevronLeft size={16} className="mr-1" />
                            {t("previous")}
                        </button>

                        {/* Page Numbers */}
                        <div className="flex items-center space-x-1">
                            {getPageNumbers().map((pageNum) => (
                                <button
                                    key={pageNum}
                                    onClick={() => handlePageChange(pageNum)}
                                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${page === pageNum
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    {pageNum}
                                </button>
                            ))}
                        </div>

                        {/* Next Button */}
                        <button
                            onClick={handleNextPage}
                            disabled={!hasMore}
                            className="flex items-center px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                        >
                            {t("next")}
                            <ChevronRight size={16} className="ml-1" />
                        </button>
                    </div>
                )}
            </div>

            {/* Floating Action Button */}
            <button
                onClick={() => {
                    setSelectedAchat(null);
                    setShowForm(true);
                }}
                className="fixed bottom-8 right-8 w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-200 flex items-center justify-center"
            >
                <Plus size={24} />
            </button>

            {/* Modal Backdrop */}
            {(showForm || showEditForm || showDetails) && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-end p-4"
                    onClick={closeModal}
                >
                    <div
                        className="w-full max-w-6xl max-h-[95vh] bg-white rounded-xl shadow-lg overflow-y-auto relative"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Close button */}
                        <button
                            onClick={closeModal}
                            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors"
                            aria-label="Close"
                        >
                            <X size={20} />
                        </button>

                        {/* Create Form */}
                        {showForm && (
                            <AchatForm
                                key="new-achat"
                                onSubmit={handleCreate}
                                onClose={closeModal}
                            />
                        )}

                        {/* Edit Form */}
                        {showEditForm && selectedAchat && (
                            <AchatForm
                                key={`edit-achat-${selectedAchat.achat?.id || 'unknown'}`}
                                initialData={selectedAchat}
                                isEdit={true}
                                onSubmit={() => {
                                    setShowEditForm(false);
                                    setSelectedAchat(null);
                                    fetchAchats();
                                }}
                                onClose={closeModal}
                            />
                        )}

                        {/* Details View */}
                        {showDetails && selectedAchat && (
                            <AchatDetails
                                achat={selectedAchat}
                                fournisseurs={fournisseurs}
                                produits={produits}
                                onUpdate={handleEdit}
                                onClose={closeModal}
                                formatCurrency={formatCurrency}
                                getStatusBadge={getStatusBadge}
                            />
                        )}
                    </div>
                </div>
            )}

            {/* Add custom styles for SweetAlert */}
            <style jsx>{`
                .custom-swal-popup {
                    border-radius: 12px;
                    padding: 20px;
                }

                .custom-swal-confirm {
                    background-color: #dc3545;
                    border-radius: 6px;
                    padding: 10px 20px;
                }

                .custom-swal-cancel {
                    background-color: #6c757d;
                    border-radius: 6px;
                    padding: 10px 20px;
                }
            `}</style>
        </div>
    );
};

export default AchatsPage;