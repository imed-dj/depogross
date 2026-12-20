import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Swal from 'sweetalert2';
import {
    Search, Printer, Trash2, X,
    ChevronDown, ChevronUp, History,
    TrendingUp, TrendingDown, DollarSign,
    CreditCard, Calendar, Filter, Plus, Minus, Settings
} from 'lucide-react';
import { employeService } from '../service/employeService';
import API_BASE from "../utils/api";

const EmployeCreditModal = ({ isOpen, onClose, employe, onUpdate }) => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(true);
    const [historyData, setHistoryData] = useState(null);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [expandedRows, setExpandedRows] = useState({});

    // Payment/Adjustment states
    const [showOps, setShowOps] = useState(false);
    const [creditAction, setCreditAction] = useState('verssment'); // 'add', 'deduct', 'set', 'verssment'
    const [creditAmount, setCreditAmount] = useState('');
    const [description, setDescription] = useState('');
    const [opsLoading, setOpsLoading] = useState(false);

    const fetchHistory = useCallback(async () => {
        if (!employe?.id) return;
        setLoading(true);
        try {
            const data = await employeService.getHistory(employe.id, { startDate, endDate });
            setHistoryData(data);
        } catch (error) {
            console.error('Error fetching history:', error);
            Swal.fire({ icon: 'error', title: t('error'), text: t('error_loading_history') });
        } finally {
            setLoading(false);
        }
    }, [employe?.id, startDate, endDate, t]);

    useEffect(() => {
        if (isOpen) {
            fetchHistory();
            setExpandedRows({});
            setShowOps(false);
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
            didOpen: () => { if (document.querySelector('.swal2-container')) document.querySelector('.swal2-container').style.zIndex = '99999'; }
        });

        if (result.isConfirmed) {
            try {
                await employeService.deleteHistoryRecord(recordId);
                Swal.fire({ icon: 'success', title: t('deleted'), showConfirmButton: false, timer: 1500, customClass: { container: 'swal-above-modal' }, didOpen: () => { if (document.querySelector('.swal2-container')) document.querySelector('.swal2-container').style.zIndex = '99999'; } });
                fetchHistory();
                if (onUpdate) onUpdate();
            } catch (error) {
                Swal.fire({ icon: 'error', title: t('error'), text: t('error_deleting_history'), customClass: { container: 'swal-above-modal' }, didOpen: () => { if (document.querySelector('.swal2-container')) document.querySelector('.swal2-container').style.zIndex = '99999'; } });
            }
        }
    };

    const handleCreditOperation = async (e) => {
        e.preventDefault();
        if (!creditAmount || parseFloat(creditAmount) <= 0) {
            Swal.fire({ icon: 'warning', title: t('warning'), text: t('valid_amount_required') });
            return;
        }

        setOpsLoading(true);
        try {
            if (creditAction === 'verssment') {
                await employeService.addPayment(employe.id, {
                    amount: parseFloat(creditAmount),
                    description: description || t('payment')
                });
            } else {
                await employeService.updateCredit(employe.id, {
                    amount: parseFloat(creditAmount),
                    action: creditAction,
                    description: description
                });
            }

            Swal.fire({ icon: 'success', title: t('success'), timer: 1500, showConfirmButton: false });
            setCreditAmount('');
            setDescription('');
            setShowOps(false);
            fetchHistory();
            if (onUpdate) onUpdate();
        } catch (err) {
            Swal.fire({ icon: 'error', title: t('error'), text: err.response?.data?.message || t('error_operation') });
        } finally {
            setOpsLoading(false);
        }
    };

    const toggleRow = (id) => {
        setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const stats = useMemo(() => {
        if (!historyData || !historyData.history) return null;

        let totalPositive = 0;
        let totalNegative = 0;

        historyData.history.forEach(record => {
            const amt = Number(record.amount) || 0;
            if (amt > 0) totalPositive += amt;
            else totalNegative += Math.abs(amt);
        });

        return { 
            totalPositive, 
            totalNegative, 
            currentBalance: Number(historyData.current_credit) || 0 
        };
    }, [historyData]);

    const formatCurrency = (val) => {
        const num = Number(val);
        return isNaN(num) ? '0' : new Intl.NumberFormat('fr-DZ').format(num);
    };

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
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                                {t('employe_credit_history') || "Historique Crédit Employé"}
                            </h2>
                            <p className="text-sm font-semibold text-slate-500 flex items-center gap-1.5 mt-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                {employe?.username}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setShowOps(!showOps)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all ${showOps ? 'bg-slate-200 text-slate-700' : 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'}`}
                        >
                            <Settings size={18} />
                            {showOps ? t('hide_ops') || "Masquer" : t('manage_credit') || "Gérer Crédit"}
                        </button>
                        <button onClick={onClose} className="p-2.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-2xl transition-all">
                            <X size={24} strokeWidth={2.5} />
                        </button>
                    </div>
                </div>

                {/* Operations Panel */}
                {showOps && (
                    <div className="bg-slate-50 p-6 border-b border-slate-100 animate-in slide-in-from-top duration-300">
                        <form onSubmit={handleCreditOperation} className="flex flex-wrap items-end gap-4 max-w-4xl mx-auto">
                            <div className="flex-1 min-w-[200px]">
                                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5 ml-1">{t('action')}</label>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {[
                                        { id: 'verssment', icon: <DollarSign size={14} />, label: 'الدفعة', activeClass: 'bg-emerald-50 border-emerald-500 text-emerald-700' },
                                        { id: 'add', icon: <Plus size={14} />, label: 'إضافة دين', activeClass: 'bg-rose-50 border-rose-500 text-rose-700' },
                                        { id: 'set', icon: <Settings size={14} />, label: 'تعديل الرصيد', activeClass: 'bg-blue-50 border-blue-500 text-blue-700' }
                                    ].map(act => (
                                        <button
                                            key={act.id}
                                            type="button"
                                            onClick={() => setCreditAction(act.id)}
                                            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border-2 transition-all font-bold text-xs ${creditAction === act.id 
                                                ? act.activeClass
                                                : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                                        >
                                            {act.icon}
                                            {act.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="w-32">
                                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5 ml-1">{t('amount')}</label>
                                <input
                                    type="number"
                                    value={creditAmount}
                                    onChange={e => setCreditAmount(e.target.value)}
                                    className="w-full px-4 py-2 bg-white border-2 border-slate-200 rounded-xl focus:border-blue-500 outline-none font-bold tabular-nums"
                                    placeholder="0.00"
                                    step="0.01"
                                />
                            </div>
                            <div className="flex-1 min-w-[200px]">
                                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5 ml-1">{t('description')}</label>
                                <input
                                    type="text"
                                    value={description}
                                    onChange={e => setDescription(e.target.value)}
                                    className="w-full px-4 py-2 bg-white border-2 border-slate-200 rounded-xl focus:border-blue-500 outline-none font-medium"
                                    placeholder={t('description_placeholder') || "Note optionnelle..."}
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={opsLoading}
                                className="bg-slate-800 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-slate-900 disabled:opacity-50 transition-all shadow-lg shadow-slate-800/10"
                            >
                                {opsLoading ? t('loading') : t('confirm')}
                            </button>
                        </form>
                    </div>
                )}

                {/* Dashboard Summary Cards */}
                {!loading && stats && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 p-6 bg-slate-50/50 border-b border-slate-100 shrink-0">
                        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                                    <DollarSign size={18} strokeWidth={3} />
                                </div>
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('current_balance') || "الرصيد الحالي"}</span>
                            </div>
                            <div className="flex items-baseline gap-1 mt-2">
                                <span className={`text-3xl font-black tabular-nums ${stats.currentBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {formatCurrency(stats.currentBalance)}
                                </span>
                                <span className="text-sm font-bold text-slate-400">DA</span>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
                                    <TrendingUp size={18} strokeWidth={3} />
                                </div>
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('total_added') || "إجمالي الإضافات"}</span>
                            </div>
                            <div className="flex items-baseline gap-1 mt-2">
                                <span className="text-2xl font-black text-slate-800 tabular-nums">
                                    {formatCurrency(stats.totalPositive)}
                                </span>
                                <span className="text-sm font-bold text-slate-400">DA</span>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                                    <TrendingDown size={18} strokeWidth={3} />
                                </div>
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('total_payments') || "إجمالي المدفوعات"}</span>
                            </div>
                            <div className="flex items-baseline gap-1 mt-2">
                                <span className="text-2xl font-black text-slate-800 tabular-nums">
                                    {formatCurrency(stats.totalNegative)}
                                </span>
                                <span className="text-sm font-bold text-slate-400">DA</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Filters */}
                <div className="px-6 py-4 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 shrink-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
                            <div className="relative">
                                <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="pl-9 pr-3 py-2 text-sm font-bold text-slate-700 bg-white border-0 shadow-sm rounded-xl focus:ring-2 focus:ring-blue-500/20 outline-none"
                                />
                            </div>
                            <span className="text-slate-300 font-bold">-</span>
                            <div className="relative">
                                <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="pl-9 pr-3 py-2 text-sm font-bold text-slate-700 bg-white border-0 shadow-sm rounded-xl focus:ring-2 focus:ring-blue-500/20 outline-none"
                                />
                            </div>
                        </div>
                        <button
                            onClick={fetchHistory}
                            disabled={loading}
                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white h-11 px-5 rounded-2xl transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 text-sm font-bold tracking-wide"
                        >
                            <Filter size={16} />
                            {t('filter')}
                        </button>
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-auto bg-slate-50 relative p-6">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                            <p className="mt-4 font-bold text-slate-500 uppercase tracking-widest text-xs animate-pulse">
                                {t('loading')}
                            </p>
                        </div>
                    ) : historyData?.history?.length > 0 ? (
                        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-slate-100/80 border-b border-slate-200 sticky top-0 z-10">
                                    <tr>
                                        <th className="px-5 py-4 text-slate-500 font-black uppercase text-[10px] tracking-widest w-32">{t('date') || "التاريخ"}</th>
                                        <th className="px-5 py-4 text-slate-500 font-black uppercase text-[10px] tracking-widest">{t('description') || "الوصف"}</th>
                                        <th className="px-5 py-4 text-right text-slate-500 font-black uppercase text-[10px] tracking-widest w-36">{t('montant') || "المبلغ"}</th>
                                        <th className="px-5 py-4 text-right text-slate-500 font-black uppercase text-[10px] tracking-widest w-36">{t('solde') || "الرصيد"}</th>
                                        <th className="px-5 py-4 text-center text-slate-500 font-black uppercase text-[10px] tracking-widest w-20">{t('actions') || "الإجراءات"}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {historyData.history.map((record) => {
                                        const isPositive = record.amount > 0;
                                        const displayAmount = formatCurrency(Math.abs(record.amount));
                                        const displayBalance = formatCurrency(record.balance_after);
                                        const isExpanded = expandedRows[record.id];
                                        const desc = record.description || (record.type === 'vente' ? `${t('vente')} #${record.ref_id || ''}` : t(record.type));
                                        const isLongText = desc.length > 60 || desc.includes('\n');

                                        return (
                                            <tr key={record.id} className="hover:bg-slate-50 transition-colors group">
                                                <td className="px-5 py-4 align-top">
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-2 h-2 rounded-full ${isPositive ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>
                                                        <span className="font-bold text-slate-700 text-xs">{new Date(record.date).toLocaleDateString('fr-FR')}</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 align-top">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <div className={`text-xs font-bold text-slate-800 leading-relaxed ${!isExpanded && isLongText ? 'line-clamp-2' : 'whitespace-pre-line'}`}>
                                                            {desc}
                                                        </div>
                                                        {isLongText && (
                                                            <button onClick={() => toggleRow(record.id)} className="text-[10px] text-blue-600 hover:text-blue-800 font-black uppercase">
                                                                {isExpanded ? t('reduce') : t('load_more')}
                                                            </button>
                                                        )}
                                                        <span className={`inline-flex px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest ${record.type === 'vente' ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'}`}>
                                                            {t(record.type) || record.type}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-right align-top">
                                                    <span className={`text-sm font-black tabular-nums ${isPositive ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                        {isPositive ? '+' : '-'}{displayAmount}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 text-right align-top">
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-[13px] font-black text-slate-900 tabular-nums">{displayBalance}</span>
                                                        <span className="text-[9px] font-black text-slate-400">DA</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-center align-middle">
                                                    <button
                                                        onClick={() => handleDelete(record.id)}
                                                        className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20 bg-white border-2 border-dashed border-slate-200 rounded-3xl">
                            <History size={48} className="text-slate-200 mb-4" />
                            <h3 className="text-slate-700 font-black text-lg mb-1">{t('no_history')}</h3>
                            <p className="text-slate-400 text-sm">{t('no_history_description') || "Cet employé n'a pas encore de transactions de crédit."}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default EmployeCreditModal;
