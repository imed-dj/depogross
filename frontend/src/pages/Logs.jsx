import React, { useState, useEffect, useCallback } from 'react';
import {
    Activity, Shield, Clock, User, FileText, Search, RefreshCw,
    ChevronLeft, ChevronRight, Filter, Calendar, X, Trash2
} from 'lucide-react';
import Swal from 'sweetalert2';
import API_BASE from "../utils/api";


const Logs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
    const [employees, setEmployees] = useState([]);

    const savedUser = localStorage.getItem('user');
    const user = savedUser ? JSON.parse(savedUser) : null;
    const isAdmin = user && user.role === 'admin';

    // Filters
    const [actionFilter, setActionFilter] = useState('');
    const [excludeCreation, setExcludeCreation] = useState(true); // Hide CRÉATION by default
    const [employeeFilter, setEmployeeFilter] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    const fetchLogs = useCallback(async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams({ page, pageSize: 50 });

            if (actionFilter) params.append('action', actionFilter);
            if (!actionFilter && excludeCreation) params.append('exclude_action', 'CREATE_VENTE');
            if (employeeFilter) params.append('employe_nom', employeeFilter);
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);

            const res = await fetch(`${API_BASE}/api/logs?${params}`);
            const data = await res.json();
            if (data.success) {
                setLogs(data.logs);
                setPagination(data.pagination);
                if (data.employees) setEmployees(data.employees);
            }
        } catch (err) {
            console.error("Error fetching logs:", err);
        } finally {
            setLoading(false);
        }
    }, [page, actionFilter, excludeCreation, employeeFilter, dateFrom, dateTo]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const resetFilters = () => {
        setActionFilter('');
        setExcludeCreation(true);
        setEmployeeFilter('');
        setDateFrom('');
        setDateTo('');
        setPage(1);
    };

    const handleDeleteLog = async (id) => {
        const result = await Swal.fire({
            title: 'Supprimer ce log ?',
            text: "Cette action est irréversible.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Oui, supprimer',
            cancelButtonText: 'Annuler'
        });

        if (result.isConfirmed) {
            try {
                const res = await fetch(`${API_BASE}/api/logs/${id}`, { method: 'DELETE' });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Supprimé !', 'Le log a été supprimé.', 'success');
                    fetchLogs();
                }
            } catch (err) {
                console.error("Error deleting log:", err);
                Swal.fire('Erreur', 'Impossible de supprimer le log.', 'error');
            }
        }
    };

    const handleClearLogs = async () => {
        const result = await Swal.fire({
            title: 'Voulez-vous tout supprimer ?',
            text: "Tous les logs d'activité seront définitivement effacés.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Oui, tout supprimer',
            cancelButtonText: 'Annuler'
        });

        if (result.isConfirmed) {
            try {
                const res = await fetch(`${API_BASE}/api/logs`, { method: 'DELETE' });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Succès', 'Tout le suivi a été effacé.', 'success');
                    fetchLogs();
                }
            } catch (err) {
                console.error("Error clearing logs:", err);
                Swal.fire('Erreur', 'Impossible d\'effacer les logs.', 'error');
            }
        }
    };

    const getActionBadge = (action) => {
        switch (action) {
            case 'CREATE_VENTE':
                return <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold tracking-wide">CRÉATION</span>;
            case 'EDIT_VENTE':
                return <span className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-bold tracking-wide">MODIFICATION</span>;
            case 'DELETE_VENTE':
                return <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold tracking-wide">SUPPRESSION</span>;
            default:
                return <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-bold tracking-wide">{action}</span>;
        }
    };

    const hasActiveFilters = actionFilter || !excludeCreation || employeeFilter || dateFrom || dateTo;

    return (
        <div className="p-6 min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 font-sans">
            {/* Header */}
            <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-800 flex items-center gap-3">
                        <Shield className="w-8 h-8 text-blue-600" />
                        Suivi d'Activité
                    </h1>
                    <p className="text-slate-500 mt-1 flex items-center gap-2 text-sm">
                        <Activity className="w-4 h-4" />
                        Historique des actions réalisées par les employés
                        <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-bold ml-1">
                            {pagination.total} entrée(s)
                        </span>
                    </p>
                </div>
                <div className="flex gap-2">
                    {isAdmin && logs.length > 0 && (
                        <button
                            onClick={handleClearLogs}
                            className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-600 font-medium rounded-xl border border-red-100 shadow-sm hover:bg-red-100 transition-all"
                        >
                            <Trash2 className="w-4 h-4" />
                            Supprimer tout
                        </button>
                    )}
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`flex items-center gap-2 px-4 py-2.5 font-medium rounded-xl border shadow-sm transition-all ${
                            showFilters || hasActiveFilters
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <Filter className="w-4 h-4" />
                        Filtres
                        {hasActiveFilters && (
                            <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                        )}
                    </button>
                    <button
                        onClick={fetchLogs}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2.5 bg-white text-slate-700 font-medium rounded-xl border border-slate-200 shadow-sm hover:bg-slate-50 transition-all disabled:opacity-50"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
                        Actualiser
                    </button>
                </div>
            </div>

            {/* Filter Panel */}
            {showFilters && (
                <div className="mb-6 bg-white rounded-2xl shadow-sm border border-slate-200 p-5 animate-in">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-slate-700 flex items-center gap-2">
                            <Filter className="w-4 h-4" /> Filtres
                        </h3>
                        {hasActiveFilters && (
                            <button onClick={resetFilters} className="text-sm text-red-500 hover:text-red-700 flex items-center gap-1">
                                <X className="w-3 h-3" /> Réinitialiser
                            </button>
                        )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Action Type Filter */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Type d'action</label>
                            <select
                                value={actionFilter}
                                onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">Tous les types</option>
                                <option value="CREATE_VENTE">Création</option>
                                <option value="EDIT_VENTE">Modification</option>
                                <option value="DELETE_VENTE">Suppression</option>
                            </select>
                        </div>

                        {/* Employee Filter */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Employé</label>
                            <select
                                value={employeeFilter}
                                onChange={(e) => { setEmployeeFilter(e.target.value); setPage(1); }}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">Tous les employés</option>
                                {employees.map(emp => (
                                    <option key={emp} value={emp}>{emp}</option>
                                ))}
                            </select>
                        </div>

                        {/* Date From */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Date début</label>
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>

                        {/* Date To */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Date fin</label>
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>
                    </div>

                    {/* Hide Creation Toggle */}
                    <div className="mt-4 pt-3 border-t border-slate-100">
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={excludeCreation}
                                onChange={(e) => { setExcludeCreation(e.target.checked); setPage(1); }}
                                disabled={!!actionFilter}
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span className="text-sm text-slate-600">
                                Masquer les créations de ventes par défaut
                            </span>
                        </label>
                    </div>
                </div>
            )}

            {/* Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                                <th className="px-6 py-4 font-semibold">Date & Heure</th>
                                <th className="px-6 py-4 font-semibold">Employé</th>
                                <th className="px-6 py-4 font-semibold">Action</th>
                                <th className="px-6 py-4 font-semibold">Description</th>
                                {isAdmin && <th className="px-6 py-4 font-semibold text-center">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={isAdmin ? "5" : "4"} className="px-6 py-12 text-center text-slate-500">
                                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
                                        Chargement...
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td colSpan={isAdmin ? "5" : "4"} className="px-6 py-12 text-center text-slate-400">
                                        Aucun log trouvé pour ces filtres.
                                    </td>
                                </tr>
                            ) : (
                                logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                                            <div className="flex items-center gap-2">
                                                <Clock className="w-4 h-4 text-slate-400" />
                                                {new Date(log.created_at).toLocaleString('fr-FR', {
                                                    day: '2-digit', month: '2-digit', year: 'numeric',
                                                    hour: '2-digit', minute: '2-digit', second: '2-digit'
                                                })}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="font-medium text-slate-800 flex items-center gap-2">
                                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xs uppercase">
                                                    {log.employe_nom ? log.employe_nom.substring(0, 2) : '?'}
                                                </div>
                                                {log.employe_nom || 'Inconnu'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {getActionBadge(log.action)}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-slate-700 max-w-md">
                                            <div className="font-mono bg-slate-50 p-3 rounded-lg border border-slate-200/60 break-words whitespace-pre-wrap text-xs leading-relaxed">
                                                {log.description}
                                            </div>
                                        </td>
                                        {isAdmin && (
                                            <td className="px-6 py-4 whitespace-nowrap text-center">
                                                <button
                                                    onClick={() => handleDeleteLog(log.id)}
                                                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                    title="Supprimer ce log"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                    <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                        <p className="text-sm text-slate-500">
                            Page {pagination.page} sur {pagination.totalPages} ({pagination.total} résultats)
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={page <= 1}
                                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                            >
                                <ChevronLeft className="w-4 h-4" /> Précédent
                            </button>
                            <button
                                onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                                disabled={page >= pagination.totalPages}
                                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                            >
                                Suivant <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Logs;
