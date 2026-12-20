import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Swal from 'sweetalert2';
import {
    Search, Printer, Trash2, X,
    ChevronDown, ChevronUp, History,
    TrendingUp, TrendingDown, DollarSign,
    CreditCard, Calendar, Filter
} from 'lucide-react';
import API_BASE from "../utils/api";

const CreditHistoryModal = ({ isOpen, onClose, entityId, entityType, onUpdate }) => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(true);
    const [historyData, setHistoryData] = useState(null);
    const [storeInfo, setStoreInfo] = useState(null);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [expandedRows, setExpandedRows] = useState({});

    const endpoints = {
        client: {
            history: (id, start, end) => {
                const url = new URL(`${API_BASE}/api/clients/${id}/history`);
                if (start) url.searchParams.append('startDate', start);
                if (end) url.searchParams.append('endDate', end);
                return url.toString();
            },
            delete: (id) => `${API_BASE}/api/clients/history/${id}`
        },
        fournisseur: {
            history: (id, start, end) => {
                const url = new URL(`${API_BASE}/api/fournisseurs/${id}/history`);
                if (start) url.searchParams.append('startDate', start);
                if (end) url.searchParams.append('endDate', end);
                return url.toString();
            },
            delete: (id) => `${API_BASE}/api/fournisseurs/history/${id}`
        }
    };

    const fetchStoreInfo = async () => {
        try {
            const res = await fetch(`${API_BASE}/api/store-info`);
            if (res.ok) {
                const data = await res.json();
                setStoreInfo(data);
            }
        } catch (err) {
            console.error('Error fetching store info', err);
        }
    };

    const fetchHistory = useCallback(async () => {
        if (!entityId || !entityType) return;
        setLoading(true);
        try {
            const url = endpoints[entityType].history(entityId, startDate, endDate);
            const res = await fetch(url);
            if (!res.ok) throw new Error('Failed to fetch history');
            const data = await res.json();
            setHistoryData(data);

            if (!storeInfo) {
                await fetchStoreInfo();
            }
        } catch (error) {
            console.error('Error fetching history:', error);
            Swal.fire({ icon: 'error', title: t('error'), text: t('error_loading_history') });
        } finally {
            setLoading(false);
        }
    }, [entityId, entityType, startDate, endDate, storeInfo, t]);

    useEffect(() => {
        if (isOpen) {
            fetchHistory();
            setExpandedRows({});
        }
    }, [isOpen, fetchHistory]);

    const handleDelete = async (recordId) => {
        const result = await Swal.fire({
            title: t('confirm_delete_history'),
            text: t('delete_history_warning_rollback') || "L'action inversera le crédit. Continuer ?",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#E11D48',
            cancelButtonColor: '#64748b',
            confirmButtonText: t('yes_delete'),
            cancelButtonText: t('cancel'),
            customClass: { container: 'swal-above-modal' },
            didOpen: () => { document.querySelector('.swal2-container').style.zIndex = '99999'; }
        });

        if (result.isConfirmed) {
            try {
                const res = await fetch(endpoints[entityType].delete(recordId), { method: 'DELETE' });
                if (!res.ok) throw new Error('Delete failed');

                Swal.fire({ icon: 'success', title: t('deleted'), showConfirmButton: false, timer: 1500, customClass: { container: 'swal-above-modal' }, didOpen: () => { document.querySelector('.swal2-container').style.zIndex = '99999'; } });
                fetchHistory(); // Refresh modal internal data
                if (onUpdate) onUpdate(); // Refresh parent component list
            } catch (error) {
                Swal.fire({ icon: 'error', title: t('error'), text: t('error_deleting_history'), customClass: { container: 'swal-above-modal' }, didOpen: () => { document.querySelector('.swal2-container').style.zIndex = '99999'; } });
            }
        }
    };

    const toggleRow = (id) => {
        setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const handlePrint = async () => {
        if (!historyData) return;
        try {
            const { printCreditStatement } = await import('../utils/printStatement');
            const type = entityType === 'fournisseur' ? 'supplier' : 'client';
            printCreditStatement(historyData, historyData.credit_history, startDate, endDate, storeInfo, type);
        } catch (error) {
            console.error('Print error:', error);
            Swal.fire({ icon: 'error', title: t('error'), text: "Erreur d'impression" });
        }
    };

    // Calculate summary statistics
    const stats = useMemo(() => {
        if (!historyData || !historyData.credit_history) return null;

        let totalPurchases = 0;
        let totalPayments = 0;

        historyData.credit_history.forEach(record => {
            const amount = Math.abs(record.amount);
            if (entityType === 'fournisseur') {
                if (record.amount > 0) totalPurchases += amount; // Purchase increases debt
                else totalPayments += amount; // Payment decreases debt
            } else {
                if (record.amount < 0) totalPayments += amount; // Payment decreases debt
                else totalPurchases += amount; // Sale increases debt
            }
        });

        return { totalPurchases, totalPayments, currentBalance: historyData.credit || 0 };
    }, [historyData, entityType]);

    // UI Helpers
    const formatCurrency = (val) => new Intl.NumberFormat('fr-DZ').format(val);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-[9999] animate-in fade-in duration-300">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl flex flex-col max-h-[95vh] overflow-hidden transform scale-100 transition-all border border-slate-200">
                {/* Header */}
                <div className="px-8 py-5 border-b border-slate-100 flex items-center justify-between bg-white relative z-10">
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <div className="bg-blue-600 p-3 rounded-2xl text-white shadow-lg shadow-blue-600/30">
                                <History size={24} strokeWidth={2.5} />
                            </div>
                            <div className="absolute -bottom-1 -right-1 bg-white p-0.5 rounded-full">
                                <div className={`w-3.5 h-3.5 rounded-full ${entityType === 'client' ? 'bg-indigo-500' : 'bg-emerald-500'}`}></div>
                            </div>
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                                {t('credit_history')}
                            </h2>
                            {historyData ? (
                                <p className="text-sm font-semibold text-slate-500 flex items-center gap-1.5 mt-0.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                    {historyData.nom}
                                </p>
                            ) : (
                                <div className="h-4 w-32 bg-slate-100 rounded animate-pulse mt-1"></div>
                            )}
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-2xl transition-all">
                        <X size={24} strokeWidth={2.5} />
                    </button>
                </div>

                {/* Dashboard Summary Cards */}
                {!loading && stats && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 p-6 bg-slate-50/50 border-b border-slate-100 z-10 shrink-0">
                        {/* Current Credit Card */}
                        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:border-blue-200 transition-colors">
                            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                                <CreditCard size={64} />
                            </div>
                            <div className="flex items-center gap-3 mb-2 relative z-10">
                                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                                    <DollarSign size={18} strokeWidth={3} />
                                </div>
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('current_credit', 'Total Dettes')}</span>
                            </div>
                            <div className="flex items-baseline gap-1 mt-2 relative z-10">
                                <span className={`text-3xl font-black tabular-nums ${stats.currentBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {formatCurrency(stats.currentBalance)}
                                </span>
                                <span className="text-sm font-bold text-slate-400">DA</span>
                            </div>
                        </div>

                        {/* Total Purchases/Sales */}
                        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:border-red-200 transition-colors">
                            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                                <TrendingUp size={64} />
                            </div>
                            <div className="flex items-center gap-3 mb-2 relative z-10">
                                <div className="p-2 bg-red-50 text-red-600 rounded-xl">
                                    <TrendingUp size={18} strokeWidth={3} />
                                </div>
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                                    {entityType === 'client' ? t('total_sales', 'Total Ventes (Ajouts)') : t('total_purchases', 'Total Achats (Ajouts)')}
                                </span>
                            </div>
                            <div className="flex items-baseline gap-1 mt-2 relative z-10">
                                <span className="text-2xl font-black text-slate-800 tabular-nums">
                                    {formatCurrency(stats.totalPurchases)}
                                </span>
                                <span className="text-sm font-bold text-slate-400">DA</span>
                            </div>
                        </div>

                        {/* Total Payments */}
                        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:border-emerald-200 transition-colors">
                            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                                <TrendingDown size={64} />
                            </div>
                            <div className="flex items-center gap-3 mb-2 relative z-10">
                                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                                    <TrendingDown size={18} strokeWidth={3} />
                                </div>
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                                    {t('total_payments', 'Total Versements')}
                                </span>
                            </div>
                            <div className="flex items-baseline gap-1 mt-2 relative z-10">
                                <span className="text-2xl font-black text-slate-800 tabular-nums">
                                    {formatCurrency(stats.totalPayments)}
                                </span>
                                <span className="text-sm font-bold text-slate-400">DA</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Filters */}
                <div className="px-6 py-4 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 z-10 shrink-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
                            <div className="relative">
                                <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="pl-9 pr-3 py-2 text-sm font-bold text-slate-700 bg-white border-0 shadow-sm rounded-xl focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                            <span className="text-slate-300 font-bold">-</span>
                            <div className="relative">
                                <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="pl-9 pr-3 py-2 text-sm font-bold text-slate-700 bg-white border-0 shadow-sm rounded-xl focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                        </div>
                        <button
                            onClick={fetchHistory}
                            disabled={loading}
                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white h-11 px-5 rounded-2xl transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 text-sm font-bold tracking-wide"
                        >
                        </button>
                    </div>
                    <button
                        onClick={handlePrint}
                        disabled={loading || !historyData || !historyData.credit_history || historyData.credit_history.length === 0}
                        className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none text-white h-11 px-5 rounded-2xl transition-all shadow-lg shadow-slate-800/20 flex items-center gap-2 text-sm font-bold tracking-wide"
                    >
                        <Printer size={16} strokeWidth={2.5} /> {t('print')}
                    </button>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-auto bg-slate-50 relative p-6">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className="relative w-16 h-16 flex items-center justify-center">
                                <div className="absolute inset-0 rounded-full border-4 border-slate-200"></div>
                                <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
                                <History size={20} className="text-blue-600 animate-pulse" />
                            </div>
                            <p className="mt-4 font-bold text-slate-500 uppercase tracking-widest text-xs animate-pulse text-center">
                                {t('loading', 'Chargement des données...')}
                            </p>
                        </div>
                    ) : historyData && historyData.credit_history && historyData.credit_history.length > 0 ? (
                        <div className="bg-white border text-left border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                            <table className="w-full text-left border-collapse table-fixed">
                                <thead className="bg-slate-100/80 border-b border-slate-200 sticky top-0 z-10 hidden sm:table-header-group">
                                    <tr>
                                        <th className="px-5 py-4 text-slate-500 font-black uppercase text-[10px] tracking-widest w-32">{t('date')}</th>
                                        <th className="px-5 py-4 text-slate-500 font-black uppercase text-[10px] tracking-widest">{t('description')}</th>
                                        <th className="px-5 py-4 text-right text-slate-500 font-black uppercase text-[10px] tracking-widest w-36">{t('montant')}</th>
                                        <th className="px-5 py-4 text-right text-slate-500 font-black uppercase text-[10px] tracking-widest w-36">{t('solde')}</th>
                                        <th className="px-5 py-4 text-center text-slate-500 font-black uppercase text-[10px] tracking-widest w-20">{t('actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {historyData.credit_history.map((record) => {
                                        let isPositive = false;
                                        if (entityType === 'fournisseur') {
                                            // For fournisseurs, amount > 0 is purchase (credit red), amount < 0 is payment (emerald)
                                            isPositive = record.amount > 0;
                                        } else {
                                            // For clients, amount > 0 is purchase (credit red), amount < 0 is payment (emerald)
                                            isPositive = record.amount < 0;
                                        }

                                        const isPayment = record.amount < 0;
                                        const displayAmount = new Intl.NumberFormat('fr-DZ').format(Math.abs(record.amount));
                                        const displayBalance = new Intl.NumberFormat('fr-DZ').format(record.balance_after);

                                        let desc = record.description || (record.type === 'vente' || record.type === 'achat' ? `${t(record.type)} #${record.ref_id || ''}` : t('versement'));
                                        const isLongText = desc.length > 60 || desc.includes('\n');
                                        const isExpanded = expandedRows[record.id];

                                        return (
                                            <tr key={record.id} className="hover:bg-slate-50 transition-colors group flex flex-col sm:table-row border-b sm:border-b-0 border-slate-100 p-4 sm:p-0">
                                                <td className="px-5 py-4 align-top sm:table-cell flex justify-between border-b sm:border-b border-slate-100 last:border-0">
                                                    <span className="sm:hidden font-bold text-[10px] text-slate-400 uppercase">{t('date')}</span>
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-2 h-2 rounded-full ${isPositive ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>
                                                        <span className="font-bold text-slate-700 text-xs">{new Date(record.date).toLocaleDateString('fr-FR')}</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 align-top break-words border-b sm:border-b border-slate-100 last:border-0">
                                                    <div className="flex flex-col items-start gap-2">
                                                        <div className={`text-xs font-bold text-slate-800 leading-relaxed ${!isExpanded && isLongText ? 'line-clamp-2' : 'whitespace-pre-line'}`}>
                                                            {desc}
                                                        </div>
                                                        {isLongText && (
                                                            <button onClick={() => toggleRow(record.id)} className="text-[10px] text-blue-600 hover:text-blue-800 focus:outline-none font-black uppercase flex items-center gap-1 transition-colors px-2 py-1 bg-blue-50 rounded-lg">
                                                                {isExpanded ? <><ChevronUp size={12} strokeWidth={3} /> {t('reduce', 'Réduire')}</> : <><ChevronDown size={12} strokeWidth={3} /> {t('load_more', 'Lire plus')}</>}
                                                            </button>
                                                        )}
                                                        <span className={`inline-flex px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-widest ${record.type === 'vente' || record.type === 'achat' ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'
                                                            }`}>
                                                            {record.type}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-right align-top sm:table-cell flex justify-between border-b sm:border-b border-slate-100 last:border-0">
                                                    <span className="sm:hidden font-bold text-[10px] text-slate-400 uppercase">{t('montant')}</span>
                                                    <span className={`text-sm font-black tabular-nums ${isPositive ? (entityType === 'client' ? 'text-emerald-600' : 'text-rose-600') : (entityType === 'client' ? 'text-rose-600' : 'text-emerald-600')}`}>
                                                        {isPayment ? '-' : '+'}{displayAmount}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 text-right align-top sm:table-cell flex justify-between border-b sm:border-b border-slate-100 last:border-0">
                                                    <span className="sm:hidden font-bold text-[10px] text-slate-400 uppercase">{t('solde')}</span>
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-[13px] font-black text-slate-900 tabular-nums">{displayBalance}</span>
                                                        <span className="text-[9px] font-black text-slate-400">DA</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-center align-middle sm:table-cell flex justify-end border-b sm:border-b border-slate-100 last:border-0">
                                                    <button
                                                        onClick={() => handleDelete(record.id)}
                                                        title={t('delete')}
                                                        className="p-2.5 text-rose-400 hover:text-rose-600 hover:bg-rose-100 rounded-xl transition-all sm:opacity-0 group-hover:opacity-100 focus:opacity-100 mx-auto"
                                                    >
                                                        <Trash2 size={16} strokeWidth={2.5} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-28 bg-white border-2 border-dashed border-slate-200 rounded-3xl m-4">
                            <div className="bg-slate-50 p-4 rounded-full mb-4">
                                <Filter className="w-12 h-12 text-slate-300" strokeWidth={2} />
                            </div>
                            <h3 className="text-slate-700 font-black text-lg mb-1 text-center">
                                {t('no_history_period', 'Aucun historique pour cette période')}
                            </h3>
                            <p className="text-slate-400 text-sm font-medium text-center px-4 max-w-md">
                                {t('try_adjusting_search', 'Modifiez les dates pour voir d\'autres résultats. Si aucun filtre n\'est appliqué, cet utilisateur n\'a pas encore d\'historique.')}
                            </p>
                            {(startDate || endDate) && (
                                <button
                                    onClick={() => { setStartDate(''); setEndDate(''); setTimeout(fetchHistory, 100); }}
                                    className="mt-6 text-sm font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 px-4 py-2 hover:bg-blue-50 rounded-xl transition-colors"
                                >
                                    <X size={16} strokeWidth={3} />
                                    {t('clear_filters', 'Effacer les filtres')}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CreditHistoryModal;
