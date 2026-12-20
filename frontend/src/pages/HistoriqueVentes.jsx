import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import VenteDetails from '../components/VenteDetails';
import PrintFacture from '../components/PrintFacture';
import PrintBonLivraison from '../components/PrintBonLivraison';
import Swal from 'sweetalert2';
import API_BASE from "../utils/api";
import { clientService } from '../service/clientService';
import { productService } from '../service/productService';
import {
    Search,
    Filter,
    Calendar,
    User,
    DollarSign,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    Eye,
    Edit,
    Trash2,
    Download,
    X,
    ArrowUpDown,
    TrendingUp,
    TrendingDown,
    Clock,
    CreditCard,
    Banknote,
    Package,
    BarChart3,
    Printer,
    FileText,
    Truck,
    TrendingUp as ProfitIcon,
    AlertCircle,
    CheckCircle2,
    XCircle,
    CheckSquare,
    Square
} from 'lucide-react';

const HistoriqueVentes = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const savedUser = localStorage.getItem('user');
    const user = savedUser ? JSON.parse(savedUser) : null;
    const hideBenefit = user && user.role !== 'admin' && !!user.hide_benefit;

    // États principaux
    const [ventes, setVentes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadingStats, setLoadingStats] = useState(false);
    const [clients, setClients] = useState([]);
    const [employes, setEmployes] = useState([]);
    const [selectedVenteId, setSelectedVenteId] = useState(null);
    const [showDetails, setShowDetails] = useState(false);
    const [showEdit, setShowEdit] = useState(false);
    const [showItemsSold, setShowItemsSold] = useState(false);
    const [itemsSoldData, setItemsSoldData] = useState(null);
    const [itemsSoldStartDate, setItemsSoldStartDate] = useState('');
    const [itemsSoldEndDate, setItemsSoldEndDate] = useState('');
    const [rowProfits, setRowProfits] = useState({});
    const [loadingProfits, setLoadingProfits] = useState(false);

    // Pour le Modal de détails
    const [showItemDetails, setShowItemDetails] = useState(false);
    const [itemDetailsData, setItemDetailsData] = useState(null);
    const [selectedItemName, setSelectedItemName] = useState('');

    const [selectedVenteForPrint, setSelectedVenteForPrint] = useState(null);
    const [showPrintFacture, setShowPrintFacture] = useState(false);
    const [showPrintBonLivraison, setShowPrintBonLivraison] = useState(false);

    // Validation Workflow
    const [selectedItems, setSelectedItems] = useState({}); // { id: 'validate' | 'cancel' }
    const [isValidationMode, setIsValidationMode] = useState(false);
    const [pendingAlerts, setPendingAlerts] = useState([]);

    // États de filtrage et pagination
    const [filters, setFilters] = useState({
        page: 1,
        pageSize: 50,
        search: '',
        client_id: '',
        user_id: user && user.role !== 'admin' ? user.id : '',
        date_from: '',
        date_to: '',
        periodDays: '',
        prix_min: '',
        prix_max: '',
        type: '',
        sortBy: 'date_vente',
        sortOrder: 'desc',
        status: ''
    });

    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: 50,
        total: 0,
        totalPages: 1
    });
    const [searchTerm, setSearchTerm] = useState('');
    const abortControllerRef = useRef(null);

    const [showFilters, setShowFilters] = useState(false);
    const [stats, setStats] = useState({
        totalRevenue: 0,
        totalSales: 0,
        totalProfit: 0,
        averageSale: 0,
        cashSales: 0,
        creditSales: 0
    });

    // Determine if any filters are currently active (excluding pagination and sort)
    const isFiltered = Boolean(
        filters.search?.trim() ||
        filters.client_id ||
        (user?.role === 'admin' && filters.user_id) ||
        filters.date_from ||
        filters.date_to ||
        filters.periodDays ||
        filters.prix_min ||
        filters.prix_max ||
        filters.type ||
        filters.status
    );

    // Reset stats if no filter is applied
    // useEffect(() => {
    //     if (!isFiltered) {
    //         setStats({
    //             totalRevenue: 0,
    //             totalSales: 0,
    //             totalProfit: 0,
    //             averageSale: 0,
    //             cashSales: 0,
    //             creditSales: 0
    //         });
    //     }
    // }, [isFiltered]);

    // 🔄 Subscribe to Caching Services (Offline-First)
    useEffect(() => {
        const unsubscribeClients = clientService.subscribe(data => {
            setClients(data.clients);
        });

        if (user && user.role === 'admin') {
            fetchEmployes();
        }

        return () => unsubscribeClients();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            handleFilterChange('search', searchTerm);
        }, 400);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    useEffect(() => {
        // Cancel previous requests
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        abortControllerRef.current = new AbortController();

        fetchVentes(abortControllerRef.current.signal);
        fetchStats(abortControllerRef.current.signal);

        // Enter validation mode if status is 'en_attente'
        if (filters.status === 'en_attente') {
            setIsValidationMode(true);
        } else {
            setIsValidationMode(false);
            setSelectedItems({});
        }
    }, [
        filters.page,
        filters.pageSize,
        filters.search,
        filters.client_id,
        filters.user_id,
        filters.date_from,
        filters.date_to,
        filters.periodDays,
        filters.prix_min,
        filters.prix_max,
        filters.type,
        filters.sortBy,
        filters.sortOrder,
        filters.status
    ]);

    useEffect(() => {
        checkPendingAlerts();
    }, [ventes]);

    const checkPendingAlerts = () => {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

        const oldPending = ventes.filter(v =>
            v.status === 'en_attente' &&
            new Date(v.date_vente) < oneWeekAgo
        );
        setPendingAlerts(oldPending);
    };

    const fetchClients = () => {
        // Now handled by service subscription
        setClients(clientService.getClients());
    };

    const fetchEmployes = async () => {
        try {
            const response = await fetch(API_BASE + '/api/employes');
            const data = await response.json();
            setEmployes(data.data || data || []);
        } catch (error) {
            console.error('Erreur lors du chargement des employés:', error);
        }
    };

    // Removed fetchBenefice as it's now handled by the backend in a single query


    const fetchVentes = async (signal) => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            // ... (rest of the logic)

            Object.entries(filters).forEach(([key, value]) => {
                if (value !== '' && value !== null && value !== undefined) {
                    queryParams.append(key, value);
                }
            });

            // getStats=false to keep this request light and fast
            queryParams.append('getStats', 'false');

            const response = await fetch(`${API_BASE}/api/ventes?${queryParams}`, { signal });
            const data = await response.json();

            const sales = data.data || [];
            setVentes(sales);
            setPagination(data.pagination || {
                page: 1,
                pageSize: 50,
                total: 0,
                totalPages: 1
            });

            // ✅ Start lazy loading profits after the main results are shown
            if (sales.length > 0 && !hideBenefit) {
                fetchRowProfits(sales.map(v => v.id));
            }

        } catch (error) {
            if (error.name === 'AbortError') return; // Ignore cancelled requests
            console.error('Erreur lors du chargement des ventes:', error);
            setVentes([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchRowProfits = async (ids) => {
        if (!ids || ids.length === 0) return;
        setLoadingProfits(true);
        try {
            const response = await fetch(`${API_BASE}/api/ventes/profits-bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids })
            });
            const data = await response.json();
            if (data.success) {
                setRowProfits(prev => ({ ...prev, ...data.profits }));
            }
        } catch (error) {
            console.error('Erreur lors du chargement des bénéfices par ligne:', error);
        } finally {
            setLoadingProfits(false);
        }
    };

    const handleRefresh = () => {
        // Just trigger the existing useEffect logic by essentially "re-running" it
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        abortControllerRef.current = new AbortController();
        fetchVentes(abortControllerRef.current.signal);
        fetchStats(abortControllerRef.current.signal);
    };

    const fetchStats = async (signal) => {
        setLoadingStats(true);
        try {
            const queryParams = new URLSearchParams();

            Object.entries(filters).forEach(([key, value]) => {
                if (value !== '' && value !== null && value !== undefined) {
                    queryParams.append(key, value);
                }
            });

            // pageSize=0 to skip the data part and only get stats
            queryParams.append('getStats', 'true');
            queryParams.append('pageSize', '0');

            const response = await fetch(`${API_BASE}/api/ventes?${queryParams}`, { signal });
            const data = await response.json();

            if (data.stats) {
                setStats({
                    totalRevenue: parseFloat(data.stats.totalRevenue) || 0,
                    totalSales: parseInt(data.stats.totalSales) || 0,
                    totalProfit: parseFloat(data.stats.totalProfit) || 0,
                    averageSale: data.stats.totalSales > 0 ? data.stats.totalRevenue / data.stats.totalSales : 0,
                    cashSales: parseFloat(data.stats.cashSales) || 0,
                    creditSales: parseFloat(data.stats.creditSales) || 0
                });
            }
        } catch (error) {
            if (error.name === 'AbortError') return; // Ignore cancelled requests
            console.error('Erreur lors du chargement des statistiques:', error);
        } finally {
            setLoadingStats(false);
        }
    };

    const fetchItemsSold = async (start = itemsSoldStartDate, end = itemsSoldEndDate) => {
        try {
            let url = `${API_BASE}/api/ventes/items-sold?`;
            if (start && end) url += `startDate=${start}&endDate=${end}`;
            else if (start) url += `startDate=${start}&endDate=${start}`;

            const response = await fetch(url);
            const data = await response.json();

            if (data.success) {
                setItemsSoldStartDate(data.startDate);
                setItemsSoldEndDate(data.endDate);
                setItemsSoldData({
                    startDate: data.startDate,
                    endDate: data.endDate,
                    items: data.items
                });
                setShowItemsSold(true);
            } else {
                throw new Error(data.message || 'Erreur lors du chargement');
            }
        } catch (error) {
            console.error('Erreur lors du chargement des articles vendus:', error);
            Swal.fire(t('error'), t('error_loading_statistics'), 'error');
        }
    };

    const fetchItemDetails = async (productId, productName) => {
        try {
            let url = `${API_BASE}/api/ventes/items-sold-details?productId=${productId}`;
            if (itemsSoldStartDate && itemsSoldEndDate) url += `&startDate=${itemsSoldStartDate}&endDate=${itemsSoldEndDate}`;

            const response = await fetch(url);
            const data = await response.json();

            if (data.success) {
                setSelectedItemName(productName);
                setItemDetailsData(data.details);
                setShowItemDetails(true);
            } else {
                throw new Error(data.message || 'Erreur lors du chargement');
            }
        } catch (error) {
            console.error('Erreur lors du chargement des détails:', error);
            Swal.fire(t('error'), 'Impossible de charger les détails', 'error');
        }
    };

    const handleFilterChange = (key, value) => {
        setFilters(prev => ({
            ...prev,
            [key]: value,
            page: 1
        }));
    };

    const handleSort = (column) => {
        setFilters(prev => ({
            ...prev,
            sortBy: column,
            sortOrder: prev.sortBy === column && prev.sortOrder === 'desc' ? 'asc' : 'desc',
            page: 1
        }));
    };

    const handlePageChange = (newPage) => {
        setFilters(prev => ({ ...prev, page: newPage }));
    };

    const clearFilters = () => {
        setFilters(prev => ({
            ...prev,
            page: 1,
            search: '',
            client_id: '',
            user_id: user && user.role !== 'admin' ? user.id : '',
            date_from: '',
            date_to: '',
            periodDays: '',
            prix_min: '',
            prix_max: '',
            type: '',
            sortBy: 'date_vente',
            sortOrder: 'desc',
            status: ''
        }));
    };

    const handleBulkProcess = async () => {
        const actions = Object.entries(selectedItems).map(([id, action]) => ({ id, action }));
        if (actions.length === 0) return;

        const result = await Swal.fire({
            title: 'Confirmer le traitement',
            text: `Voulez-vous traiter ${actions.length} ventes ?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Confirmer',
            cancelButtonText: 'Annuler'
        });

        if (result.isConfirmed) {
            try {
                const response = await fetch(API_BASE + '/api/ventes/bulk', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ actions })
                });

                if (response.ok) {
                    Swal.fire('Succès', 'Traitement effectué avec succès', 'success');
                    setSelectedItems({});
                    clientService.refresh();
                    productService.refresh();
                    fetchVentes();
                } else {
                    throw new Error('Erreur lors du traitement');
                }
            } catch (error) {
                Swal.fire('Erreur', error.message, 'error');
            }
        }
    };

    const toggleSelectItem = (id, action) => {
        setSelectedItems(prev => {
            const next = { ...prev };
            if (next[id] === action) {
                delete next[id];
            } else {
                next[id] = action;
            }
            return next;
        });
    };

    const handleDeleteVente = async (venteId) => {
        const result = await Swal.fire({
            title: t('are_you_sure'),
            text: t('cannot_undo_action'),
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#6b7280',
            confirmButtonText: t('yes_delete'),
            cancelButtonText: t('cancel'),
            background: '#ffffff',
            customClass: {
                popup: 'rounded-2xl shadow-2xl',
                confirmButton: 'rounded-lg px-6 py-3 font-semibold',
                cancelButton: 'rounded-lg px-6 py-3 font-semibold'
            }
        });

        if (result.isConfirmed) {
            try {
                const userData = localStorage.getItem('user');
                const user = userData ? JSON.parse(userData) : null;
                const query = user ? `?user_id=${user.id}&user_name=${encodeURIComponent(user.username || user.nom || 'Inconnu')}` : '';

                const response = await fetch(`${API_BASE}/api/ventes/${venteId}${query}`, {
                    method: 'DELETE'
                });

                if (response.ok) {
                    // Update global caches instantly
                    clientService.refresh();
                    productService.refresh();

                    await Swal.fire({
                        title: t('deleted'),
                        text: t('transaction_deleted'),
                        icon: 'success',
                        background: '#ffffff',
                        customClass: {
                            popup: 'rounded-2xl shadow-2xl'
                        }
                    });
                    fetchVentes();
                } else {
                    throw new Error('Erreur lors de la suppression');
                }
            } catch (error) {
                Swal.fire({
                    title: t('error'),
                    text: t('delete_failed'),
                    icon: 'error',
                    background: '#ffffff',
                    customClass: {
                        popup: 'rounded-2xl shadow-2xl'
                    }
                });
            }
        }
    };

    const handlePrintFacture = (venteId) => {
        setSelectedVenteForPrint(venteId);
        setShowPrintFacture(true);
    };

    const handlePrintBonLivraison = (venteId) => {
        setSelectedVenteForPrint(venteId);
        setShowPrintBonLivraison(true);
    };

    const handleExportExcelValidationList = () => {
        if (!ventes || ventes.length === 0) {
            Swal.fire(t('error', 'Erreur'), 'La liste est vide.', 'warning');
            return;
        }

        const headers = ["ID", "Date", "Heure", "Client", "Statut", "Versement (DA)", "Total (DA)", "Vendeur"];

        const rows = ventes.map(v => {
            const dateObj = new Date(v.date_vente);
            const dateStr = dateObj.toLocaleDateString('fr-FR');
            const timeStr = dateObj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
            return [
                v.id,
                dateStr,
                timeStr,
                `"${v.client_nom || 'Client Anonyme'}"`,
                v.status,
                v.versement || v.prix_total,
                v.prix_total,
                `"${v.vendeur || 'Inconnu'}"`
            ].join(',');
        });

        const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(','), ...rows].join('\n');

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `liste_attente_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handlePrintValidationList = () => {
        if (!ventes || ventes.length === 0) {
            Swal.fire(t('error', 'Erreur'), 'La liste est vide.', 'warning');
            return;
        }

        const totalAmount = ventes.reduce((sum, v) => sum + Number(v.prix_total || 0), 0);
        const totalVersement = ventes.reduce((sum, v) => sum + Number(v.versement || v.prix_total), 0);

        const printContent = `
            <!DOCTYPE html>
            <html lang="fr" dir="ltr">
            <head>
                <meta charset="UTF-8">
                <title>Liste des ventes en attente</title>
                <style>
                    @page { size: A4 portrait; margin: 15mm; }
                    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; font-size: 12px; margin: 0; padding: 0; }
                    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2563eb; padding-bottom: 15px; margin-bottom: 20px; }
                    .title { font-size: 22px; font-weight: bold; color: #1e3a8a; text-transform: uppercase; }
                    .subtitle { font-size: 14px; color: #64748b; margin-top: 5px; }
                    .date { font-size: 12px; color: #64748b; text-align: right; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                    th, td { padding: 10px 12px; border: 1px solid #e2e8f0; text-align: left; }
                    th { background-color: #f8fafc; font-weight: bold; color: #334155; font-size: 11px; text-transform: uppercase; }
                    tr:nth-child(even) { background-color: #f8fafc; }
                    .text-right { text-align: right; }
                    .text-center { text-align: center; }
                    .font-bold { font-weight: bold; }
                    .summary { display: flex; justify-content: flex-end; margin-top: 20px; }
                    .summary-box { border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; min-width: 300px; }
                    .summary-row { display: flex; justify-content: space-between; padding: 10px 15px; border-bottom: 1px solid #e2e8f0; }
                    .summary-row:last-child { border-bottom: none; background-color: #f1f5f9; font-weight: bold; font-size: 14px; }
                    .footer { margin-top: 40px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px; }
                    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
                </style>
            </head>
            <body onload="window.print(); setTimeout(() => window.close(), 500);">
                <div class="header">
                    <div>
                        <div class="title">Ventes en Attente de Validation</div>
                        <div class="subtitle">Total des transactions: ${ventes.length}</div>
                    </div>
                    <div class="date">
                        Édité le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}
                    </div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th style="width: 8%">N°</th>
                            <th style="width: 15%">Date</th>
                            <th style="width: 25%">Client</th>
                            <th style="width: 15%">Vendeur</th>
                            <th class="text-right" style="width: 15%">Versement (DA)</th>
                            <th class="text-right" style="width: 15%">Total (DA)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${ventes.map(v => `
                            <tr>
                                <td class="text-center font-bold">#${v.id}</td>
                                <td>${new Date(v.date_vente).toLocaleDateString('fr-FR')} ${new Date(v.date_vente).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</td>
                                <td>${v.client_nom || 'Client Anonyme'}</td>
                                <td>${v.vendeur || 'Inconnu'}</td>
                                <td class="text-right">${new Intl.NumberFormat('fr-DZ').format(v.versement || v.prix_total)}</td>
                                <td class="text-right font-bold">${new Intl.NumberFormat('fr-DZ').format(v.prix_total)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="summary">
                    <div class="summary-box">
                        <div class="summary-row">
                            <span>Total Versements:</span>
                            <span>${new Intl.NumberFormat('fr-DZ').format(totalVersement)} DA</span>
                        </div>
                        <div class="summary-row">
                            <span>Total Global:</span>
                            <span>${new Intl.NumberFormat('fr-DZ').format(totalAmount)} DA</span>
                        </div>
                    </div>
                </div>

                <div class="footer">
                    Document généré automatiquement - Strictement confidentiel
                </div>
            </body>
            </html>
        `;

        const printWindow = window.open('', '_blank', 'width=900,height=700');
        if (!printWindow) {
            alert("Veuillez autoriser les popups pour imprimer.");
            return;
        }

        printWindow.document.write(printContent);
        printWindow.document.close();
    };

    const formatPrice = (price) => {
        return new Intl.NumberFormat('fr-DZ', {
            style: 'currency',
            currency: 'DZD',
            minimumFractionDigits: 0
        }).format(price || 0);
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const formatTime = (date) => {
        return new Date(date).toLocaleTimeString('fr-FR', {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getTypeColor = (type) => {
        switch (type) {
            case 'cash': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
            case 'credit': return 'bg-amber-100 text-amber-800 border-amber-200';
            default: return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    const getTypeLabel = (type) => {
        switch (type) {
            case 'cash': return t('cash');
            case 'credit': return t('credit');
            default: return type;
        }
    };

    const getStatusInfo = (status) => {
        switch (status) {
            case 'en_attente': return { label: 'En attente', color: 'bg-orange-100 text-orange-800 border-orange-200', icon: <Clock className="w-3 h-3" /> };
            case 'valide': return { label: 'Validé', color: 'bg-green-100 text-green-800 border-green-200', icon: <CheckCircle2 className="w-3 h-3" /> };
            case 'supprime': return { label: 'Supprimé', color: 'bg-red-100 text-red-800 border-red-200', icon: <XCircle className="w-3 h-3" /> };
            default: return { label: status, color: 'bg-gray-100 text-gray-800 border-gray-200', icon: null };
        }
    };

    const StatCard = ({ title, value, subtitle, icon: Icon, color, trend, isLoading }) => (
        <div className={`bg-gradient-to-br ${color} p-6 rounded-2xl text-white shadow-lg hover:scale-105 transition-all duration-300 group ${isLoading ? 'animate-pulse' : ''}`}>
            <div className="flex items-center justify-between">
                <div className="flex-1">
                    <p className="text-white/80 text-sm font-medium mb-1">{title}</p>
                    {isLoading ? (
                        <div className="h-8 w-24 bg-white/20 rounded mb-1"></div>
                    ) : (
                        <div className="flex-1 min-w-0">
                            <p className="text-2xl font-bold mb-1 whitespace-nowrap tabular-nums truncate" title={value}>{value}</p>
                        </div>
                    )}
                    {subtitle && (
                        isLoading ? (
                            <div className="h-4 w-32 bg-white/10 rounded"></div>
                        ) : (
                            <p className="text-white/70 text-sm">{subtitle}</p>
                        )
                    )}
                </div>
                <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl group-hover:bg-white/30 transition-colors">
                    <Icon size={24} />
                </div>
            </div>
            {!isLoading && trend && (
                <div className="mt-3 flex items-center text-sm">
                    {trend > 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                    <span className="ml-1">{Math.abs(trend)}% vs période précédente</span>
                </div>
            )}
        </div>
    );

    // Items Sold Modal Component
    const ItemsSoldModal = () => {
        if (!showItemsSold || !itemsSoldData) return null;

        const quickDates = [
            { label: t('today'), value: new Date().toISOString().split('T')[0] },
            { label: t('yesterday'), value: new Date(Date.now() - 86400000).toISOString().split('T')[0] },
            { label: t('day_before_yesterday'), value: new Date(Date.now() - 172800000).toISOString().split('T')[0] },
            { label: t('three_days_ago'), value: new Date(Date.now() - 259200000).toISOString().split('T')[0] }
        ];

        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
                    {/* Header */}
                    <div className="flex justify-between items-center bg-gradient-to-r from-blue-600 to-indigo-700 px-6 py-4 text-white">
                        <div className="flex items-center">
                            <Package className="w-6 h-6 mr-3" />
                            <h2 className="text-xl font-bold">{t('items_sold')}</h2>
                        </div>
                        <button
                            onClick={() => setShowItemsSold(false)}
                            className="text-white hover:text-blue-200 transition-colors p-1 rounded-full hover:bg-blue-700"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    {/* Date Filter Section */}
                    <div className="bg-gray-50 border-b border-gray-200 p-4">
                        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                            <div className="flex items-center gap-4 flex-wrap">
                                <div className="flex items-center gap-2">
                                    <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
                                        De:
                                    </label>
                                    <input
                                        type="date"
                                        value={itemsSoldStartDate}
                                        onChange={(e) => setItemsSoldStartDate(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                <div className="flex items-center gap-2">
                                    <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
                                        Au:
                                    </label>
                                    <input
                                        type="date"
                                        value={itemsSoldEndDate}
                                        onChange={(e) => setItemsSoldEndDate(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                <button
                                    onClick={() => fetchItemsSold(itemsSoldStartDate, itemsSoldEndDate)}
                                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                                >
                                    {t('refresh')}
                                </button>
                            </div>

                            <div className="flex gap-2 flex-wrap">
                                {quickDates.map((dateOption) => (
                                    <button
                                        key={dateOption.value}
                                        onClick={() => {
                                            fetchItemsSold(dateOption.value, dateOption.value);
                                        }}
                                        className={`px - 3 py - 1 text - sm rounded - lg border transition - colors ${itemsSoldStartDate === dateOption.value && itemsSoldEndDate === dateOption.value
                                            ? 'bg-blue-100 text-blue-700 border-blue-300'
                                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                                            } `}
                                    >
                                        {dateOption.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-medium text-gray-700">{t('product')}</th>
                                        <th className="px-4 py-3 text-center font-medium text-gray-700">{t('quantity')}</th>
                                        <th className="px-4 py-3 text-right font-medium text-gray-700">{t('total')}</th>
                                        <th className="px-4 py-3 text-center font-medium text-gray-700">{t('sales')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {itemsSoldData.items && itemsSoldData.items.length > 0 ? (
                                        itemsSoldData.items.map((item, index) => (
                                            <tr
                                                key={item.produit_id}
                                                className="hover:bg-blue-50 transition-colors cursor-pointer"
                                                onClick={() => fetchItemDetails(item.produit_id, item.produit_nom)}
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center">
                                                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 font-bold text-sm mr-3">
                                                            {index + 1}
                                                        </div>
                                                        <span className="font-medium text-gray-900">{item.produit_nom}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-sm font-medium">
                                                        {item.total_quantite}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                                    <span className="font-bold text-green-600 tabular-nums">{formatPrice(item.total_prix)}</span>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-sm">
                                                        {item.nombre_ventes} {t('sales')}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="4" className="px-4 py-8 text-center text-gray-500">
                                                {t('no_products_sold')}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="border-t border-gray-200 px-6 py-4 bg-white flex justify-between items-center">
                        <div className="text-sm text-gray-600">
                            Période: {formatDate(itemsSoldData.startDate)} au {formatDate(itemsSoldData.endDate)}
                        </div>
                        <button
                            onClick={() => setShowItemsSold(false)}
                            className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                        >
                            {t('close')}
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    // Item Details Modal Component
    const ItemDetailsModal = () => {
        if (!showItemDetails || !itemDetailsData) return null;

        return (
            <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[60] p-4">
                <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
                    <div className="flex justify-between items-center bg-gradient-to-r from-purple-600 to-indigo-700 px-6 py-4 text-white">
                        <div className="flex items-center">
                            <h2 className="text-xl font-bold">Détails des Ventes : {selectedItemName}</h2>
                        </div>
                        <button
                            onClick={() => setShowItemDetails(false)}
                            className="text-white hover:text-purple-200 transition-colors p-1 rounded-full hover:bg-purple-700"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-medium text-gray-700">Date & Heure</th>
                                        <th className="px-4 py-3 text-center font-medium text-gray-700">Quantité</th>
                                        <th className="px-4 py-3 text-right font-medium text-gray-700">Prix U.</th>
                                        <th className="px-4 py-3 text-right font-medium text-gray-700">Total</th>
                                        <th className="px-4 py-3 text-center font-medium text-gray-700">Vendeur</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {itemDetailsData.length > 0 ? (
                                        itemDetailsData.map((detail, index) => (
                                            <tr key={index} className="hover:bg-purple-50 transition-colors">
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="text-sm font-medium text-gray-900">{formatDate(detail.date_vente)}</div>
                                                    <div className="text-xs text-gray-500">{formatTime(detail.date_vente)}</div>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded-full text-sm font-medium">
                                                        {detail.quantite}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right font-medium text-gray-700">
                                                    {formatPrice(detail.prix_unitaire || (detail.prix_total / detail.quantite))}
                                                </td>
                                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                                    <span className="font-bold text-green-600 tabular-nums">{formatPrice(detail.prix_total)}</span>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="text-gray-800 font-medium bg-gray-100 px-3 py-1 rounded-full text-sm">
                                                        {detail.vendeur || 'Inconnu'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="5" className="px-4 py-8 text-center text-gray-500">
                                                Aucune vente détaillée trouvée pour ce filtre.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="border-t border-gray-200 px-6 py-4 bg-white flex justify-end">
                        <button
                            onClick={() => setShowItemDetails(false)}
                            className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                        >
                            Fermer
                        </button>
                    </div>
                </div>
            </div>
        );
    };



    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 p-6">
            <div className="max-w-7xl mx-auto">
                {/* Alertes de validation */}
                {pendingAlerts.length > 0 && (
                    <div className="bg-orange-50 border-l-4 border-orange-500 p-4 mb-8 rounded-r-2xl shadow-sm animate-pulse">
                        <div className="flex items-center">
                            <AlertCircle className="text-orange-500 mr-3 w-6 h-6" />
                            <div>
                                <h3 className="text-orange-800 font-bold">Commandes en attente depuis +1 semaine</h3>
                                <p className="text-orange-700 text-sm">
                                    Il y a {pendingAlerts.length} commandes qui nécessitent une validation rapide.
                                </p>
                            </div>
                        </div>
                    </div>
                )}
                {/* En-tête moderne */}
                <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl border border-white/20 p-8 mb-8">
                    <div className="flex justify-between items-center">
                        <div>
                            <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">
                                {t('historique_de_vente')}
                            </h1>
                            <p className="text-gray-600 text-lg">
                                {pagination.total} {t('sales')} {t('found')}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-3">
                            {/* Quick Status Filter */}
                            <div className="relative min-w-[150px]">
                                <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-500 pointer-events-none">
                                    <Clock className="w-4 h-4" />
                                </div>
                                <select
                                    value={filters.status}
                                    onChange={(e) => handleFilterChange('status', e.target.value)}
                                    className="w-full pl-9 pr-4 py-3 bg-white text-gray-700 border-2 border-gray-100 rounded-xl hover:border-blue-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 font-semibold text-sm appearance-none cursor-pointer shadow-sm"
                                >
                                    <option value="">{t('all_statuses', 'جميع الحالات')}</option>
                                    <option value="en_attente">{t('pending_validation', 'En attente')}</option>
                                    <option value="valide">{t('validated', 'Validé')}</option>
                                    <option value="supprime">{t('deleted_status', 'Supprimé')}</option>
                                </select>
                            </div>

                            {/* Quick Seller Filter (Admin only) */}
                            {user && user.role === 'admin' && (
                                <div className="relative min-w-[150px]">
                                    <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-purple-500 pointer-events-none">
                                        <User className="w-4 h-4" />
                                    </div>
                                    <select
                                        value={filters.user_id}
                                        onChange={(e) => handleFilterChange('user_id', e.target.value)}
                                        className="w-full pl-9 pr-4 py-3 bg-white text-gray-700 border-2 border-gray-100 rounded-xl hover:border-purple-300 focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 font-semibold text-sm appearance-none cursor-pointer shadow-sm"
                                    >
                                        <option value="">{t('all_sellers', 'البائع : الكل')}</option>
                                        <option value={user.id}>{user.username} ({t('me', 'moi')})</option>
                                        {employes.filter(emp => emp.id !== user.id).map(emp => (
                                            <option key={emp.id} value={emp.id}>{emp.nom || emp.username}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {isValidationMode && (
                                <div className="flex gap-2 items-center bg-orange-50 border border-orange-200 px-3 py-1 rounded-xl">
                                    <button
                                        onClick={handleExportExcelValidationList}
                                        title="Exporter vers Excel"
                                        className="p-2 text-green-700 hover:bg-green-100 rounded-lg transition-colors flex items-center gap-1"
                                    >
                                        <Download className="w-5 h-5" />
                                        <span className="hidden lg:inline text-sm font-bold">Excel</span>
                                    </button>
                                    <button
                                        onClick={handlePrintValidationList}
                                        title="Imprimer la liste"
                                        className="p-2 text-blue-700 hover:bg-blue-100 rounded-lg transition-colors flex items-center gap-1"
                                    >
                                        <Printer className="w-5 h-5" />
                                        <span className="hidden lg:inline text-sm font-bold">Imprimer</span>
                                    </button>
                                </div>
                            )}
                            <button
                                onClick={() => fetchItemsSold()}
                                className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl flex items-center gap-2 font-semibold transition-all duration-200 hover:shadow-lg hover:scale-105"
                            >
                                <BarChart3 className="w-5 h-5" />
                                {t('items_sold')}
                            </button>

                            <button
                                onClick={() => setShowFilters(!showFilters)}
                                className={`px-6 py-3 rounded-xl flex items-center gap-2 font-semibold transition-all duration-200 ${showFilters
                                    ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-lg hover:shadow-blue-500/25'
                                    : 'bg-white text-gray-700 border-2 border-gray-100 hover:border-blue-300 hover:shadow-lg'
                                    }`}
                            >
                                <Filter className="w-5 h-5" />
                                {t('filters')}
                            </button>

                            <button
                                onClick={handleRefresh}
                                disabled={loading}
                                className="px-6 py-3 bg-white text-gray-700 border-2 border-gray-100 rounded-xl hover:border-green-300 hover:shadow-lg flex items-center gap-2 font-semibold transition-all duration-200 disabled:opacity-50"
                            >
                                <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                                {t('refresh')}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Statistiques (Always shown, optimized with live table) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
                        <StatCard
                            title={t('total_revenue')}
                            value={formatPrice(stats.totalRevenue)}
                            icon={DollarSign}
                            color="from-emerald-500 to-green-600"
                            isLoading={loadingStats}
                        />
                        <StatCard
                            title={t('number_of_sales')}
                            value={stats.totalSales}
                            subtitle={t('transactions')}
                            icon={TrendingUp}
                            color="from-blue-500 to-indigo-600"
                            isLoading={loadingStats}
                        />
                        {!hideBenefit && (
                            <StatCard
                                title="Bénéfice Total"
                                value={formatPrice(stats.totalProfit)}
                                subtitle={`${(stats.totalRevenue > 0 ? (stats.totalProfit / stats.totalRevenue) * 100 : 0).toFixed(1)}% de marge`}
                                icon={ProfitIcon}
                                color="from-purple-500 to-pink-600"
                                isLoading={loadingStats}
                            />
                        )}
                        <StatCard
                            title={t('cash_payments')}
                            value={formatPrice(stats.cashSales)}
                            subtitle={`${(stats.totalRevenue > 0 ? (stats.cashSales / stats.totalRevenue) * 100 : 0).toFixed(1)}% ${t('of_total')} `}
                            icon={Banknote}
                            color="from-orange-500 to-red-500"
                            isLoading={loadingStats}
                        />
                    </div>


                {/* Panel de filtres amélioré */}
                {showFilters && (
                    <div className="bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl border border-white/20 p-8 mb-8">
                        <div className="flex justify-between items-center mb-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl">
                                    <Filter className="w-6 h-6 text-white" />
                                </div>
                                <h2 className="text-2xl font-bold text-gray-900">{t('filters')}</h2>
                            </div>
                            <button
                                onClick={clearFilters}
                                className="text-red-600 hover:text-red-700 flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-red-50 font-semibold transition-all duration-200"
                            >
                                <X className="w-5 h-5" />
                                {t('clear_filters')}
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {/* Recherche */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('search')}
                                </label>
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                                    <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        placeholder={t('search_placeholder')}
                                        className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/70"
                                    />
                                </div>
                            </div>

                            {/* Type de paiement */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('type')}
                                </label>
                                <select
                                    value={filters.type}
                                    onChange={(e) => handleFilterChange('type', e.target.value)}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/70"
                                >
                                    <option value="">{t('all_types')}</option>
                                    <option value="cash">{t('cash')}</option>
                                    <option value="credit">{t('credit')}</option>
                                </select>
                            </div>

                            {/* Statut de validation */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('status', 'Statut')}
                                </label>
                                <select
                                    value={filters.status}
                                    onChange={(e) => handleFilterChange('status', e.target.value)}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/70"
                                >
                                    <option value="">{t('all_statuses', 'Tous les statuts')}</option>
                                    <option value="en_attente">{t('pending_validation', 'En attente (Validation mode)')}</option>
                                    <option value="valide">{t('validated', 'Validé')}</option>
                                    <option value="supprime">{t('deleted_status', 'Supprimé')}</option>
                                </select>
                            </div>

                            {/* Vendeur (Seulement pour les admins) */}
                            {user && user.role === 'admin' && (
                                <div className="space-y-2">
                                    <label className="block text-sm font-semibold text-gray-700">
                                        {t('seller', 'Vendeur')}
                                    </label>
                                    <select
                                        value={filters.user_id}
                                        onChange={(e) => handleFilterChange('user_id', e.target.value)}
                                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/70"
                                    >
                                        <option value="">{t('all_sellers', 'Tous les vendeurs')}</option>
                                        <option value={user.id}>{user.username} ({t('me', 'moi')})</option>
                                        {employes.filter(emp => emp.id !== user.id).map(emp => (
                                            <option key={emp.id} value={emp.id}>{emp.nom || emp.username}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Période prédéfinie */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('quick_period')}
                                </label>
                                <select
                                    value={filters.periodDays}
                                    onChange={(e) => handleFilterChange('periodDays', e.target.value)}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/70"
                                >
                                    <option value="">{t('custom_period')}</option>
                                    <option value="1">{t('today')}</option>
                                    <option value="7">{t('last_7_days')}</option>
                                    <option value="30">{t('last_30_days')}</option>
                                    <option value="90">{t('last_3_months')}</option>
                                    <option value="365">{t('this_year')}</option>
                                </select>
                            </div>

                            {/* Date de début */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('date_from')}
                                </label>
                                <input
                                    type="date"
                                    value={filters.date_from}
                                    onChange={(e) => handleFilterChange('date_from', e.target.value)}
                                    disabled={filters.periodDays !== ''}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed transition-all duration-200 bg-white/70"
                                />
                            </div>

                            {/* Date de fin */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('date_to')}
                                </label>
                                <input
                                    type="date"
                                    value={filters.date_to}
                                    onChange={(e) => handleFilterChange('date_to', e.target.value)}
                                    disabled={filters.periodDays !== ''}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed transition-all duration-200 bg-white/70"
                                />
                            </div>

                            {/* Prix minimum */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('min_price')} (DZD)
                                </label>
                                <input
                                    type="number"
                                    value={filters.prix_min}
                                    onChange={(e) => handleFilterChange('prix_min', e.target.value)}
                                    placeholder="0"
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/70"
                                />
                            </div>

                            {/* Prix maximum */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {t('max_price')} (DZD)
                                </label>
                                <input
                                    type="number"
                                    value={filters.prix_max}
                                    onChange={(e) => handleFilterChange('prix_max', e.target.value)}
                                    placeholder="999999"
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/70"
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Tableau MODIFIÉ avec colonne Bénéfice */}
                <div className="bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl border border-white/20 overflow-hidden">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className="relative">
                                <RefreshCw className="w-12 h-12 animate-spin text-blue-600" />
                                <div className="absolute inset-0 bg-blue-100 rounded-full animate-ping opacity-20"></div>
                            </div>
                            <p className="mt-4 text-lg text-gray-600 font-medium">{t('loading')}</p>
                        </div>
                    ) : ventes.length === 0 ? (
                        <div className="text-center py-20">
                            <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-r from-gray-200 to-gray-300 rounded-full flex items-center justify-center">
                                <Search className="w-12 h-12 text-gray-500" />
                            </div>
                            <div className="text-gray-500 text-xl mb-2 font-semibold">{t('no_transactions_found')}</div>
                            <p className="text-gray-400">{t('try_adjusting_search')}</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                        <th className="px-3 py-2 text-left">
                                            <button onClick={() => handleSort('id')} className="flex items-center gap-1 hover:text-blue-600 transition-colors">
                                                # <ArrowUpDown className="w-3 h-3" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-2 text-left">
                                            <button onClick={() => handleSort('date_vente')} className="flex items-center gap-1 hover:text-blue-600 transition-colors">
                                                {t('date')} <ArrowUpDown className="w-3 h-3" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-2 text-left">{t('client', 'Client')}</th>
                                        <th className="px-3 py-2 text-left">Description</th>
                                        <th className="px-3 py-2 text-left">
                                            <button onClick={() => handleSort('type')} className="flex items-center gap-1 hover:text-blue-600 transition-colors">
                                                {t('type')} <ArrowUpDown className="w-3 h-3" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-2 text-center">{t('status', 'Statut')}</th>
                                        <th className="px-3 py-2 text-right">
                                            <button onClick={() => handleSort('prix_total')} className="flex items-center gap-1 hover:text-blue-600 transition-colors ml-auto">
                                                {t('amount')} <ArrowUpDown className="w-3 h-3" />
                                            </button>
                                        </th>
                                        {!hideBenefit && (
                                            <th className="px-3 py-2 text-right">
                                                <button onClick={() => handleSort('benefice')} className="flex items-center gap-1 hover:text-blue-600 transition-colors ml-auto">
                                                    Bénéfice <ArrowUpDown className="w-3 h-3" />
                                                </button>
                                            </th>
                                        )}
                                        <th className="px-3 py-2 text-center">{t('seller', 'Vendeur')}</th>
                                        <th className="px-3 py-2 text-center">{t('actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {ventes.map((vente, index) => (
                                        <tr key={vente.id} className="hover:bg-blue-50 transition-colors">
                                            <td className="px-3 py-2 text-gray-500 text-xs whitespace-nowrap">
                                                <span className="font-medium text-gray-700">#{vente.id}</span>
                                            </td>
                                            <td className="px-3 py-2 whitespace-nowrap">
                                                <div className="text-xs font-medium text-gray-800">{formatDate(vente.date_vente)}</div>
                                                <div className="text-xs text-gray-400">{formatTime(vente.date_vente)}</div>
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className="text-xs font-bold text-gray-800">
                                                    {vente.client_nom || <span className="text-gray-400 italic font-normal">—</span>}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className="text-xs text-gray-900 font-bold break-words" title={vente.description}>
                                                    {vente.description || <span className="text-gray-300 italic font-normal">—</span>}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${getTypeColor(vente.type)}`}>
                                                    {getTypeLabel(vente.type)}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                {(() => {
                                                    const info = getStatusInfo(vente.status);
                                                    return (
                                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${info.color}`}>
                                                            {info.icon}
                                                            {info.label}
                                                        </span>
                                                    );
                                                })()}
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <span className="text-xs font-bold text-emerald-600">{formatPrice(vente.versement)}</span>
                                                {vente.prix_total > vente.versement && (
                                                    <div className="text-[9px] text-gray-400">Total: {formatPrice(vente.prix_total)}</div>
                                                )}
                                            </td>
                                            {!hideBenefit && (
                                                <td className="px-3 py-2 text-right">
                                                    <span className={`text-xs font-bold ${(rowProfits[vente.id] || 0) >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                                                        {rowProfits[vente.id] !== undefined ? formatPrice(rowProfits[vente.id]) : (
                                                            <span className="text-blue-400 animate-pulse font-medium italic">Calcule...</span>
                                                        )}
                                                    </span>
                                                </td>
                                            )}
                                            <td className="px-3 py-2 text-center">
                                                <span className="text-xs font-bold text-gray-800">{vente.vendeur || <span className="text-gray-400 italic font-normal">—</span>}</span>
                                            </td>
                                            <td className="px-3 py-2">
                                                {isValidationMode ? (
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => toggleSelectItem(vente.id, 'validate')}
                                                            className={`p-1.5 rounded transition-all flex items-center gap-1 ${selectedItems[vente.id] === 'validate'
                                                                ? 'bg-green-600 text-white shadow-md scale-110'
                                                                : 'bg-green-100 text-green-600 hover:bg-green-200'
                                                                }`}
                                                            title="Valider"
                                                        >
                                                            <CheckCircle2 className="w-4 h-4" />
                                                            {selectedItems[vente.id] === 'validate' && <span className="text-[10px] font-bold">OUI</span>}
                                                        </button>
                                                        <button
                                                            onClick={() => toggleSelectItem(vente.id, 'cancel')}
                                                            className={`p-1.5 rounded transition-all flex items-center gap-1 ${selectedItems[vente.id] === 'cancel'
                                                                ? 'bg-red-600 text-white shadow-md scale-110'
                                                                : 'bg-red-100 text-red-600 hover:bg-red-200'
                                                                }`}
                                                            title="Retour Stock"
                                                        >
                                                            <RefreshCw className="w-4 h-4" />
                                                            {selectedItems[vente.id] === 'cancel' && <span className="text-[10px] font-bold">RETOUR</span>}
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center justify-center gap-1">
                                                        {vente.status !== 'supprime' ? (
                                                            <>
                                                                <button
                                                                    onClick={() => { setSelectedVenteId(vente.id); setShowDetails(true); }}
                                                                    className="p-1.5 bg-blue-100 hover:bg-blue-200 text-blue-600 rounded transition-colors"
                                                                    title={t('view_details')}
                                                                >
                                                            <Eye className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => navigate(`/vente?editId=${vente.id}`)}
                                                            className="p-1.5 bg-amber-100 hover:bg-amber-200 text-amber-600 rounded transition-colors"
                                                            title={t('edit')}
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => handlePrintFacture(vente.id)}
                                                            className="p-1.5 bg-purple-100 hover:bg-purple-200 text-purple-600 rounded transition-colors"
                                                            title="Imprimer Facture"
                                                        >
                                                            <FileText className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => handlePrintBonLivraison(vente.id)}
                                                            className="p-1.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-600 rounded transition-colors"
                                                            title="Bon de Livraison"
                                                        >
                                                            <Truck className="w-3.5 h-3.5" />
                                                        </button>
                                                                <button
                                                                    onClick={() => handleDeleteVente(vente.id)}
                                                                    className="p-1.5 bg-red-100 hover:bg-red-200 text-red-600 rounded transition-colors"
                                                                    title={t('delete')}
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </>
                                                        ) : (
                                                            <span className="text-[10px] text-gray-400 font-medium uppercase tracking-tight italic">Archivé</span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Modals */}
                {showDetails && (
                    <VenteDetails
                        venteId={selectedVenteId}
                        onClose={() => {
                            setShowDetails(false);
                            setSelectedVenteId(null);
                        }}
                    />
                )}


                {/* Items Sold Modal */}
                <ItemsSoldModal />

                {/* Item Details Modal */}
                <ItemDetailsModal />

                {/* Print Facture Modal */}
                {showPrintFacture && (
                    <PrintFacture
                        venteId={selectedVenteForPrint}
                        onClose={() => {
                            setShowPrintFacture(false);
                            setSelectedVenteForPrint(null);
                        }}
                    />
                )}

                {/* Print Bon de Livraison Modal */}
                {showPrintBonLivraison && (
                    <PrintBonLivraison
                        venteId={selectedVenteForPrint}
                        onClose={() => {
                            setShowPrintBonLivraison(false);
                            setSelectedVenteForPrint(null);
                        }}
                    />
                )}

                {/* Pagination moderne */}
                {pagination.totalPages > 1 && (
                    <div className="mt-8 bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20 p-6">
                        <div className="flex items-center justify-between">
                            <div className="text-gray-700 font-medium">
                                {t('showing')} <span className="font-bold text-blue-600">{((pagination.page - 1) * pagination.pageSize) + 1}</span> {t('to')}{' '}
                                <span className="font-bold text-blue-600">{Math.min(pagination.page * pagination.pageSize, pagination.total)}</span> {t('of')}{' '}
                                <span className="font-bold text-indigo-600">{pagination.total}</span> {t('results')}
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => handlePageChange(pagination.page - 1)}
                                    disabled={pagination.page <= 1}
                                    className="px-6 py-3 bg-gradient-to-r from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 disabled:from-gray-50 disabled:to-gray-100 text-gray-700 disabled:text-gray-400 rounded-xl font-semibold transition-all duration-200 disabled:cursor-not-allowed flex items-center gap-2 hover:scale-105 disabled:hover:scale-100"
                                >
                                    <ChevronLeft className="w-5 h-5" />
                                    {t('previous')}
                                </button>

                                <div className="flex items-center gap-2">
                                    {Array.from({ length: Math.min(7, pagination.totalPages) }, (_, i) => {
                                        let pageNum;
                                        if (pagination.totalPages <= 7) {
                                            pageNum = i + 1;
                                        } else if (pagination.page <= 4) {
                                            pageNum = i + 1;
                                        } else if (pagination.page >= pagination.totalPages - 3) {
                                            pageNum = pagination.totalPages - 6 + i;
                                        } else {
                                            pageNum = pagination.page - 3 + i;
                                        }

                                        const isCurrentPage = pageNum === pagination.page;

                                        return (
                                            <button
                                                key={pageNum}
                                                onClick={() => handlePageChange(pageNum)}
                                                className={`w-12 h-12 rounded-xl font-bold transition-all duration-200 ${isCurrentPage
                                                    ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-lg transform scale-110'
                                                    : 'bg-white hover:bg-gray-50 text-gray-700 border-2 border-gray-200 hover:border-blue-300 hover:scale-105'
                                                    }`}
                                            >
                                                {pageNum}
                                            </button>
                                        );
                                    })}
                                </div>

                                <button
                                    onClick={() => handlePageChange(pagination.page + 1)}
                                    disabled={pagination.page >= pagination.totalPages}
                                    className="px-6 py-3 bg-gradient-to-r from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 disabled:from-gray-50 disabled:to-gray-100 text-gray-700 disabled:text-gray-400 rounded-xl font-semibold transition-all duration-200 disabled:cursor-not-allowed flex items-center gap-2 hover:scale-105 disabled:hover:scale-100"
                                >
                                    {t('next')}
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Validation Sticky Bar */}
                {isValidationMode && Object.keys(selectedItems).length > 0 && (() => {
                    const selectedValidates = Object.entries(selectedItems).filter(([_, action]) => action === 'validate').map(([id]) => id);
                    const selectedCancels = Object.entries(selectedItems).filter(([_, action]) => action === 'cancel').map(([id]) => id);

                    const totalValidatePrice = selectedValidates.reduce((sum, id) => {
                        const vente = ventes.find(v => v.id.toString() === id.toString());
                        return sum + (vente ? Number(vente.prix_total) : 0);
                    }, 0);

                    const totalValidateVersement = selectedValidates.reduce((sum, id) => {
                        const vente = ventes.find(v => v.id.toString() === id.toString());
                        return sum + (vente ? Number(vente.versement || vente.prix_total) : 0);
                    }, 0);

                    const totalCancelPrice = selectedCancels.reduce((sum, id) => {
                        const vente = ventes.find(v => v.id.toString() === id.toString());
                        return sum + (vente ? Number(vente.prix_total) : 0);
                    }, 0);

                    return (
                        <div className="fixed top-24 left-1/2 transform -translate-x-1/2 z-50 animate-in slide-in-from-top-8 duration-300">
                            <div className="bg-white rounded-2xl shadow-2xl border-2 border-blue-500 p-4 flex flex-col md:flex-row items-center gap-6 min-w-[600px]">
                                <div className="flex-1">
                                    <div className="flex justify-between items-start mb-2">
                                        <p className="text-sm font-bold text-gray-800">
                                            Traiter <span className="text-blue-600">{Object.keys(selectedItems).length}</span> ventes sélectionnées
                                        </p>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        {selectedValidates.length > 0 && (
                                            <div className="flex items-center justify-between text-xs bg-green-50 border border-green-200 rounded-lg px-3 py-1.5">
                                                <span className="font-bold text-green-700 flex items-center gap-1">
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                    VALIDER ({selectedValidates.length})
                                                </span>
                                                <div className="flex gap-4 text-green-800">
                                                    <span>Total: <strong>{totalValidatePrice.toFixed(2)} DZD</strong></span>
                                                    <span>Versement: <strong>{totalValidateVersement.toFixed(2)} DZD</strong></span>
                                                </div>
                                            </div>
                                        )}
                                        {selectedCancels.length > 0 && (
                                            <div className="flex items-center justify-between text-xs bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                                                <span className="font-bold text-red-700 flex items-center gap-1">
                                                    <XCircle className="w-3.5 h-3.5" />
                                                    RETOUR STOCK ({selectedCancels.length})
                                                </span>
                                                <div className="flex gap-4 text-red-800">
                                                    <span>Total: <strong>{totalCancelPrice.toFixed(2)} DZD</strong></span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="flex flex-col gap-2 shrink-0">
                                    <button
                                        onClick={handleBulkProcess}
                                        className="px-6 py-2 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-500/30 transition-all flex items-center justify-center gap-2 w-full"
                                    >
                                        <CheckSquare className="w-5 h-5" />
                                        Confirmer le traitement
                                    </button>
                                    <button
                                        onClick={() => setSelectedItems({})}
                                        className="px-4 py-2 border-2 border-gray-200 rounded-xl text-gray-600 font-bold hover:bg-gray-50 transition-all w-full"
                                    >
                                        Annuler
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}
            </div>
        </div>
    );
};

export default HistoriqueVentes;