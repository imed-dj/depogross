import React, { useState, useEffect } from 'react';
import {
    Search,
    Plus,
    Edit,
    Trash2,
    Save,
    X,
    ChevronDown,
    ChevronUp,
    Filter,
    RefreshCw,
    Package,
    BarChart3,
    AlertTriangle,
    ChevronLeft,
    ChevronRight,
    Download,
    ArrowLeftRight
} from 'lucide-react';
import Swal from 'sweetalert2';
import { useTranslation } from "react-i18next";
import API_BASE from "../utils/api";


const StocksPage = () => {
    const [stocks, setStocks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [editingStock, setEditingStock] = useState(null);
    const [loadingStockStats, setLoadingStockStats] = useState(false);
    const [stockFilter, setStockFilter] = useState('all');
    const [locationFilter, setLocationFilter] = useState('constantine');
    const [sortBy, setSortBy] = useState('name');
    const [syncing, setSyncing] = useState(false);

    // Pagination states
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [totalCount, setTotalCount] = useState(0);
    const [perPage] = useState(50); // Items per page

    const { t } = useTranslation();

    const savedUser = localStorage.getItem('user');
    const user = savedUser ? JSON.parse(savedUser) : null;
    const isAdmin = user && user.role === 'admin';

    const [backendStats, setBackendStats] = useState({
        totalProduits: 0,
        ruptureCount: 0,
        faibleCount: 0,
        syncCount: 0,
        totalValeurAchat: 0,
        totalValeurVente1: 0,
        totalValeurVente2: 0
    });

    // Fetch stocks with pagination
    const fetchStocks = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.append('page', page);
            params.append('per_page', perPage.toString());

            if (searchTerm.trim()) {
                params.append('search', searchTerm.trim());
            }
            if (stockFilter !== 'all') {
                params.append('stock_filter', stockFilter);
            }
            if (locationFilter !== 'all') {
                params.append('location', locationFilter);
            }
            if (sortBy !== 'name') {
                params.append('sort_by', sortBy);
            }

            // getStats=false to keep this request fast
            params.append('getStats', 'false');

            const response = await fetch(`${API_BASE}/api/stocks?${params}`);
            const data = await response.json();

            // Extract from results object as defined in stockController.js
            const stocksData = data.results?.stocks || data.stocks || [];
            const total = data.results?.total || data.total || 0;
            const hasMoreData = data.results?.hasMore || data.has_more || false;
            const totalPagesData = data.total_pages || Math.ceil(total / perPage) || 1;

            setStocks(stocksData);
            setTotalPages(totalPagesData);
            setHasMore(hasMoreData);
            setTotalCount(total);

        } catch (error) {
            console.error('Error fetching stocks:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchStockStats = async () => {
        setLoadingStockStats(true);
        try {
            const params = new URLSearchParams();
            if (searchTerm.trim()) params.append('search', searchTerm.trim());
            if (stockFilter !== 'all') params.append('stock_filter', stockFilter);
            if (locationFilter !== 'all') params.append('location', locationFilter);

            params.append('getStats', 'true');
            params.append('per_page', '0'); // Don't fetch products, only stats

            const response = await fetch(`${API_BASE}/api/stocks?${params}`);
            const data = await response.json();

            if (data.stats) {
                setBackendStats(data.stats);
            }
        } catch (error) {
            console.error('Error fetching stock stats:', error);
        } finally {
            setLoadingStockStats(false);
        }
    };

    // Load from cache on mount
    useEffect(() => {
        const cached = localStorage.getItem('cache_stocks_page_1');
        if (cached) {
            try {
                const data = JSON.parse(cached);
                setStocks(data.stocks);
                if (data.stats) setBackendStats(data.stats);
                setTotalCount(data.total);
                setTotalPages(data.totalPages);
                setLoading(false); // Hide loading since we have cached data
            } catch (e) {
                console.error("Error loading stock cache", e);
            }
        }
    }, []);

    // Debounce search input
    useEffect(() => {
        const handler = setTimeout(() => {
            setSearchTerm(searchInput);
            setPage(1); // Reset to page 1 on search
        }, 300);

        return () => clearTimeout(handler);
    }, [searchInput]);

    // Fetch stocks when filters or pagination changes
    useEffect(() => {
        fetchStocks();
    }, [page, searchTerm, stockFilter, locationFilter, sortBy]);

    // Fetch stock stats only when filters change (not on pagination or sorting)
    useEffect(() => {
        fetchStockStats();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchTerm, stockFilter, locationFilter]);

    // Reset to page 1 when filters change (except for search which is handled by debounce)
    useEffect(() => {
        setPage(1);
    }, [stockFilter, locationFilter, sortBy]);


    // Pagination helpers
    const handlePageChange = (newPage) => {
        setPage(newPage);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleNextPage = () => {
        if (page < totalPages) handlePageChange(page + 1);
    };

    const handlePrevPage = () => {
        if (page > 1) handlePageChange(page - 1);
    };

    const getPageNumbers = () => {
        const pages = [];
        const maxVisiblePages = 5;
        let startPage = Math.max(1, page - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

        if (endPage - startPage + 1 < maxVisiblePages) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(i);
        }
        return pages;
    };

    // Get stock status


    // Get stock status
    const getStockStatus = (stock) => {
        if (stock.total_quantite === 0) return { type: 'danger', label: t('out_of_stock'), color: 'red' };
        if (stock.total_quantite <= 10) return { type: 'warning', label: t('low_stock'), color: 'orange' };
        return { type: 'success', label: t('available'), color: 'green' };
    };

    // Update stock total
    const handleStockUpdate = async (stockId, newTotal) => {
        try {
            const response = await fetch(`${API_BASE}/api/stocks/${stockId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ total_quantite: newTotal })
            });

            if (!response.ok) throw new Error('Update failed');

            setEditingStock(null);
            fetchStocks();
            Swal.fire({
                title: t('success'),
                text: t('stock_updated_success'),
                icon: 'success',
                timer: 2000,
                showConfirmButton: false
            });
        } catch (error) {
            console.error('Error updating stock:', error);
            Swal.fire(t('error'), t('error_updating_stock'), 'error');
        }
    };

    const handleDeleteStock = async (stockId, produitNom) => {
        const result = await Swal.fire({
            title: t('are_you_sure'),
            text: `${t('delete_stock_confirm') || 'Supprimer le stock de'} ${produitNom}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: t('yes_delete'),
            cancelButtonText: t('cancel')
        });

        if (result.isConfirmed) {
            try {
                const response = await fetch(`${API_BASE}/api/stocks/${stockId}`, {
                    method: 'DELETE'
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Delete failed');
                }

                Swal.fire(t('deleted'), t('stock_deleted_success'), 'success');
                fetchStocks();
            } catch (error) {
                console.error('Error deleting stock:', error);
                Swal.fire(t('error'), error.message || t('error_deleting_stock'), 'error');
            }
        }
    };

    const handleExport = async () => {
        try {
            const res = await fetch(API_BASE + "/api/stocks/export/excel");
            if (!res.ok) throw new Error("Erreur l'ors de l'export des stocks");

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", `stocks_${new Date().toISOString().split('T')[0]}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            console.error(err);
            Swal.fire({
                title: t('error'),
                text: t('error_exporting_products') || "Erreur l'ors de l'export",
                icon: 'error'
            });
        }
    };

    const handleTransferStock = async (stock) => {
        const qConst = Number(stock.quantite_constantine ?? 0);
        const qSntp = Number(stock.quantite_sntp ?? 0);
        const defaultDir = locationFilter === 'sntp' ? 'sntp_to_const' : 'const_to_sntp';

        const { value: formValues } = await Swal.fire({
            title: `🔄 Transférer — ${stock.produit_nom}`,
            html: `
                <div class="text-left space-y-3">
                    <div class="grid grid-cols-2 gap-2 text-center bg-gray-50 p-3 rounded-lg">
                        <div>
                            <div class="text-xs text-gray-500">Constantine</div>
                            <div class="text-base font-bold text-blue-600">${qConst}</div>
                        </div>
                        <div>
                            <div class="text-xs text-gray-500">SNTP</div>
                            <div class="text-base font-bold text-emerald-600">${qSntp}</div>
                        </div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Sens du transfert</label>
                        <select id="transfer-dir" class="swal2-input !m-0 w-full">
                            <option value="const_to_sntp" ${defaultDir === 'const_to_sntp' ? 'selected' : ''}>Constantine ➔ SNTP</option>
                            <option value="sntp_to_const" ${defaultDir === 'sntp_to_const' ? 'selected' : ''}>SNTP ➔ Constantine</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Quantité à transférer *</label>
                        <input id="transfer-qty" type="number" min="1" class="swal2-input !m-0 w-full" placeholder="Ex: 100">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Transférer',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const dir = document.getElementById('transfer-dir').value;
                const qty = Number(document.getElementById('transfer-qty').value);
                if (!qty || qty <= 0) {
                    Swal.showValidationMessage('Veuillez saisir une quantité valide');
                    return false;
                }
                const from_location = dir === 'const_to_sntp' ? 'constantine' : 'sntp';
                const to_location = dir === 'const_to_sntp' ? 'sntp' : 'constantine';
                return { from_location, to_location, quantite: qty };
            }
        });

        if (!formValues) return;

        try {
            const res = await fetch(`${API_BASE}/api/stocks/${stock.id}/transfer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formValues)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Erreur lors du transfert');
            Swal.fire({ title: '✅ Transfert réussi', icon: 'success', timer: 1600, showConfirmButton: false });
            fetchStocks();
            fetchStockStats();
        } catch (err) {
            Swal.fire('❌ Erreur', err.message, 'error');
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br to-indigo-100 p-6">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="bg-white rounded-2xl shadow-lg p-6 mb-8">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center space-x-3">
                            <div className="p-3 bg-blue-100 rounded-xl">
                                <Package className="h-8 w-8 text-blue-600" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-gray-800">{t('stock_management')}</h1>
                                <p className="text-gray-600">{t('stock_management_description')}</p>
                            </div>
                        </div>

                        {isAdmin && (
                            <button
                                onClick={handleExport}
                                className="flex items-center bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
                            >
                                <Download size={18} className="mr-2" />
                                {t("export") || "Exporter"}
                            </button>
                        )}
                    </div>

                    {/* Statistics Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                        <div className={`bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-700 rounded-2xl p-5 text-white shadow-lg overflow-hidden relative group ${loadingStockStats ? 'animate-pulse' : ''}`}>
                            <div className="absolute -right-4 -top-4 bg-white/10 w-24 h-24 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-500"></div>
                            <div className="flex items-center justify-between relative z-10">
                                <div>
                                    <p className="text-blue-100 text-xs font-semibold uppercase tracking-wider mb-1">{t('total_products')}</p>
                                    {loadingStockStats ? <div className="h-9 w-16 bg-white/20 rounded mt-1"></div> : <p className="text-3xl font-bold tracking-tight">{backendStats.totalProduits}</p>}
                                </div>
                                <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm">
                                    <Package className="h-7 w-7 text-white" />
                                </div>
                            </div>
                        </div>

                        <div className={`bg-gradient-to-br from-rose-500 via-rose-600 to-red-700 rounded-2xl p-5 text-white shadow-lg overflow-hidden relative group ${loadingStockStats ? 'animate-pulse' : ''}`}>
                            <div className="absolute -right-4 -top-4 bg-white/10 w-24 h-24 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-500"></div>
                            <div className="flex items-center justify-between relative z-10">
                                <div>
                                    <p className="text-rose-100 text-xs font-semibold uppercase tracking-wider mb-1">{t('out_of_stock')}</p>
                                    {loadingStockStats ? <div className="h-9 w-16 bg-white/20 rounded mt-1"></div> : <p className="text-3xl font-bold tracking-tight">{backendStats.ruptureCount}</p>}
                                </div>
                                <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm">
                                    <AlertTriangle className="h-7 w-7 text-white" />
                                </div>
                            </div>
                        </div>

                        <div className={`bg-gradient-to-br from-amber-400 via-orange-500 to-orange-600 rounded-2xl p-5 text-white shadow-lg overflow-hidden relative group ${loadingStockStats ? 'animate-pulse' : ''}`}>
                            <div className="absolute -right-4 -top-4 bg-white/10 w-24 h-24 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-500"></div>
                            <div className="flex items-center justify-between relative z-10">
                                <div>
                                    <p className="text-orange-100 text-xs font-semibold uppercase tracking-wider mb-1">{t('low_stock')}</p>
                                    {loadingStockStats ? <div className="h-9 w-16 bg-white/20 rounded mt-1"></div> : <p className="text-3xl font-bold tracking-tight">{backendStats.faibleCount}</p>}
                                </div>
                                <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm">
                                    <Filter className="h-7 w-7 text-white" />
                                </div>
                            </div>
                        </div>

                        {isAdmin && (
                            <div className={`bg-gradient-to-br from-slate-800 via-slate-900 to-black rounded-2xl p-6 text-white shadow-xl sm:col-span-2 lg:col-span-3 border border-slate-700/50 relative overflow-hidden group ${loadingStockStats ? 'animate-pulse' : ''}`}>
                                <div className="absolute -right-10 -bottom-10 bg-indigo-500/10 w-40 h-40 rounded-full blur-3xl"></div>
                                <div className="flex flex-col h-full relative z-10">
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <h3 className="text-lg font-bold tracking-tight">{t('stock_value_breakdown')}</h3>
                                            <p className="text-slate-400 text-xs mt-1">{t('stock_value_breakdown_desc')}</p>
                                        </div>
                                        <div className="bg-indigo-500/20 p-2.5 rounded-lg border border-indigo-500/30">
                                            <BarChart3 className="h-5 w-5 text-indigo-400" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 hover:border-indigo-500/50 transition-colors group/item">
                                            <p className="text-[11px] text-slate-400 uppercase font-bold tracking-widest mb-1 group-hover/item:text-indigo-400 transition-colors">{t('total_buying_price')}</p>
                                            <div className="flex items-baseline gap-1 overflow-hidden">
                                                <span className="text-xl font-bold whitespace-nowrap tabular-nums">{(backendStats.totalValeurAchat || 0).toLocaleString()}</span>
                                                <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap">DA</span>
                                            </div>
                                            <div className="mt-3 h-1 w-full bg-slate-700 rounded-full overflow-hidden">
                                                <div className="h-full bg-indigo-500 w-full opacity-60"></div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 hover:border-emerald-500/50 transition-colors group/item">
                                            <p className="text-[11px] text-slate-400 uppercase font-bold tracking-widest mb-1 group-hover/item:text-emerald-400 transition-colors">{t('total_selling_price_1')}</p>
                                            <div className="flex items-baseline gap-1 overflow-hidden">
                                                <span className="text-xl font-bold text-emerald-400 whitespace-nowrap tabular-nums">{(backendStats.totalValeurVente1 || 0).toLocaleString()}</span>
                                                <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap">DA</span>
                                            </div>
                                            <div className="mt-3 h-1 w-full bg-slate-700 rounded-full overflow-hidden">
                                                <div className="h-full bg-emerald-500 w-full opacity-60"></div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 hover:border-sky-500/50 transition-colors group/item">
                                            <p className="text-[11px] text-slate-400 uppercase font-bold tracking-widest mb-1 group-hover/item:text-sky-400 transition-colors">{t('total_selling_price_2')}</p>
                                            <div className="flex items-baseline gap-1 overflow-hidden">
                                                <span className="text-xl font-bold text-sky-400 whitespace-nowrap tabular-nums">{(backendStats.totalValeurVente2 || 0).toLocaleString()}</span>
                                                <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap">DA</span>
                                            </div>
                                            <div className="mt-3 h-1 w-full bg-slate-700 rounded-full overflow-hidden">
                                                <div className="h-full bg-sky-500 w-full opacity-60"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Location Navbar: Constantine (default) / SNTP / Tous */}
                    <div className="flex flex-wrap items-center gap-2 mb-4 bg-gray-100 p-1.5 rounded-xl w-fit">
                        {[
                            { id: 'constantine', label: '📍 Dépôt Constantine' },
                            { id: 'sntp', label: '📍 Dépôt SNTP' },
                            { id: 'all', label: '📦 Tous les dépôts' },
                        ].map((loc) => (
                            <button
                                key={loc.id}
                                type="button"
                                onClick={() => setLocationFilter(loc.id)}
                                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                                    locationFilter === loc.id
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                {loc.label}
                            </button>
                        ))}
                    </div>

                    {/* Filters and Search */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="relative lg:col-span-1">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                            <input
                                type="text"
                                placeholder={t('search_placeholder')}
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>


                        <select
                            value={stockFilter}
                            onChange={(e) => setStockFilter(e.target.value)}
                            className="px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                        >
                            <option value="all">{t('all_stocks')}</option>
                            <option value="out">{t('out_of_stock')}</option>
                            <option value="low">{t('low_stock') + ' (<=10)'}</option>
                        </select>
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                        >
                            <option value="name">{t('sort_by_name')}</option>
                            <option value="quantity">{t('sort_by_quantity')}</option>
                            <option value="status">{t('sort_by_status')}</option>
                        </select>
                    </div>
                </div>
                {/* Stocks List */}
                <div className="space-y-2 relative min-h-[200px]">
                    {loading && (
                        <div className="absolute inset-0 z-10 bg-white/40 flex justify-center items-center rounded-xl backdrop-blur-[1px]">
                            <div className="flex flex-col items-center space-y-2">
                                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
                                <span className="text-sm font-medium text-blue-600">Chargement...</span>
                            </div>
                        </div>
                    )}
                    {stocks.length === 0 && !loading ? (
                        <div className="bg-white rounded-xl shadow-lg p-12 text-center">
                            <div className="flex flex-col items-center justify-center">
                                <div className="p-4 bg-gray-50 rounded-full mb-4">
                                    <Package className="h-12 w-12 text-gray-300" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-800 mb-2">{t('no_stocks_found')}</h3>
                                <p className="text-gray-600">{t('no_stocks_description')}</p>
                            </div>
                        </div>
                    ) : (
                        stocks.map((stock) => {
                            const status = getStockStatus(stock);

                            return (
                                <div key={stock.id}
                                    className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow duration-200">
                                    {/* Compact Stock Header */}
                                    <div className="p-3 border-b border-gray-100 hover:bg-gray-50 transition-colors duration-150">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center space-x-2">
                                                <div className="flex items-center space-x-1">
                                                    <div className="p-1 bg-blue-100 rounded-md">
                                                        <Package className="h-4 w-4 text-blue-600" />
                                                    </div>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="text-sm font-semibold text-gray-800 truncate">{stock.produit_nom}</h3>
                                                    <div className="flex space-x-2">
                                                        {stock.code_barre && (
                                                            <p className="text-xs text-gray-500 font-mono truncate">
                                                                {stock.code_barre}
                                                            </p>
                                                        )}
                                                        {stock.reference && (
                                                            <p className="text-xs text-blue-600 font-medium truncate">
                                                                {t('ref')}: {stock.reference}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center space-x-6">
                                                <div className="text-center min-w-[100px]">
                                                    <div className="text-xs text-gray-500 mb-1">{t('total_quantity') || 'Quantité Totale'}</div>
                                                    {editingStock === stock.id ? (
                                                        <div className="flex items-center space-x-1">
                                                            <input
                                                                type="number"
                                                                value={stock.total_quantite}
                                                                onChange={(e) => {
                                                                    const updatedStocks = stocks.map(s =>
                                                                        s.id === stock.id
                                                                            ? { ...s, total_quantite: parseInt(e.target.value) || 0 }
                                                                            : s
                                                                    );
                                                                    setStocks(updatedStocks);
                                                                }}
                                                                className="w-16 px-1 py-1 border border-gray-300 rounded text-center text-sm font-bold"
                                                                autoFocus
                                                            />
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleStockUpdate(stock.id, stock.total_quantite);
                                                                }}
                                                                className="p-1 text-green-600 hover:text-green-800 hover:bg-green-100 rounded transition-colors"
                                                            >
                                                                <Save size={14} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setEditingStock(null);
                                                                    fetchStocks(); // Reset value
                                                                }}
                                                                className="p-1 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded transition-colors"
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center space-x-2 justify-center">
                                                            <span className={`text-sm font-bold ${stock.total_quantite === 0 ? 'text-red-600' :
                                                                stock.total_quantite <= 10 ? 'text-orange-600' :
                                                                    'text-green-600'
                                                                }`}>
                                                                {stock.total_quantite}
                                                            </span>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleTransferStock(stock);
                                                                }}
                                                                className="p-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-100 rounded transition-colors"
                                                                title="Transférer entre Constantine et SNTP"
                                                            >
                                                                <ArrowLeftRight size={14} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setEditingStock(stock.id);
                                                                }}
                                                                className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-100 rounded transition-colors"
                                                            >
                                                                <Edit size={14} />
                                                            </button>
                                                            {stock.total_quantite === 0 && (
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleDeleteStock(stock.id, stock.produit_nom);
                                                                    }}
                                                                    className="p-1 text-red-600 hover:text-red-800 hover:bg-red-100 rounded transition-colors"
                                                                    title={t('delete')}
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="min-w-[100px] text-right">
                                                    <span className={`px-3 py-1 text-xs font-semibold rounded-full ${status.color === 'green' ? 'bg-green-100 text-green-800' :
                                                        status.color === 'orange' ? 'bg-orange-100 text-orange-800' :
                                                            'bg-red-100 text-red-800'
                                                        }`}>
                                                        {status.label}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-6 bg-white rounded-2xl shadow-lg p-6">
                        <div className="text-gray-600">
                            {t('showing')} <span className="font-medium text-gray-800">{stocks.length}</span> {t('of')} <span className="font-medium text-gray-800">{totalCount}</span> {t('products')}
                        </div>

                        <div className="flex items-center space-x-2">
                            {/* Previous Button */}
                            <button
                                onClick={handlePrevPage}
                                disabled={page === 1}
                                className="flex items-center px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                            >
                                <ChevronLeft size={16} className="mr-1" />
                                {t('previous')}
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
                                disabled={page === totalPages}
                                className="flex items-center px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                            >
                                {t('next')}
                                <ChevronRight size={16} className="ml-1" />
                            </button>
                        </div>
                    </div>
                )}


                {/* Loading overlay */}
                {syncing && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-2xl p-8 flex items-center space-x-4">
                            <RefreshCw className="h-8 w-8 text-blue-600 animate-spin" />
                            <span className="text-lg font-medium text-gray-700">{t('syncing_in_progress')}</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StocksPage;