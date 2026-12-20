import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Swal from "sweetalert2";
import API_BASE from "../utils/api";
import {
    Search, UserPlus, Users, DollarSign, AlertCircle,
    History, CreditCard, Settings, Edit, Trash2,
    Plus, Minus, X, Filter, Printer, Download, Eye,
    TrendingDown, TrendingUp, Wallet
} from 'lucide-react';
import CreditHistoryModal from '../components/CreditHistoryModal';
import { clientService } from '../service/clientService';

const ClientList = () => {
    const { t } = useTranslation();

    const [clients, setClients] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [showCreditModal, setShowCreditModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [selectedHistoryEntity, setSelectedHistoryEntity] = useState(null);
    const [editingClient, setEditingClient] = useState(null);
    const [selectedClient, setSelectedClient] = useState(null);
    const [creditAction, setCreditAction] = useState('add'); // 'add', 'deduct', 'set', 'verssment'
    const [creditAmount, setCreditAmount] = useState('');
    const [formData, setFormData] = useState({
        nom: '',
        telephone: '',
        credit: ''
    });

    // Optimization: Cache store info to avoid redundant 
    const [cachedStoreInfo, setCachedStoreInfo] = useState(null);

    // Compute totals from the full unfiltered client list
    const allClientsForStats = clientService.getClients();
    const totalCredit = useMemo(() =>
        allClientsForStats.reduce((sum, c) => sum + (Number(c.credit) || 0), 0),
        [clients]
    );
    const debtorsCount = useMemo(() =>
        allClientsForStats.filter(c => Number(c.credit) > 0).length,
        [clients]
    );

    // Fetch store info once or return cached
    const getStoreInfo = async () => {
        if (cachedStoreInfo) return cachedStoreInfo;
        try {
            const res = await fetch(API_BASE + "/api/store-info");
            const data = await res.json();
            setCachedStoreInfo(data);
            return data;
        } catch (err) {
            console.error("Error fetching store info:", err);
            return null;
        }
    };

    // Fetch clients from API (with caching)
    const fetchClients = async (search = '') => {
        const allClients = clientService.getClients();

        if (search) {
            const filtered = allClients.filter(c =>
                c.nom.toLowerCase().includes(search.toLowerCase()) ||
                (c.telephone && c.telephone.includes(search))
            );
            setClients(filtered);
        } else {
            setClients(allClients);
        }
    };

    // Fetch total credit
    const fetchTotalCredit = async () => {
        try {
            const response = await fetch(API_BASE + '/api/clients/total-credit');
            if (!response.ok) throw new Error('Error fetching total credit');
            const data = await response.json();
            return data.total_credit || 0;
        } catch (err) {
            console.error('Error fetching total credit:', err);
            return 0;
        }
    };

    // Fetch high credit clients
    const fetchHighCreditClients = async (threshold = 1000) => {
        try {
            const response = await fetch(`${API_BASE}/api/clients/high-credit?threshold=${threshold}`);
            if (!response.ok) throw new Error('Error fetching high credit clients');
            const data = await response.json();
            return data;
        } catch (err) {
            console.error('Error fetching high credit clients:', err);
            return [];
        }
    };

    // Fetch client with history
    const fetchClientWithHistory = async (clientId, startDate = '', endDate = '') => {
        try {
            const url = new URL(`${API_BASE}/api/clients/${clientId}/history`);
            if (startDate) url.searchParams.append('startDate', startDate);
            if (endDate) url.searchParams.append('endDate', endDate);

            const response = await fetch(url);
            if (!response.ok) throw new Error('Error fetching client history');
            const data = await response.json();
            return data;
        } catch (err) {
            console.error('Error fetching client history:', err);
            return null;
        }
    };

    // 🔄 Subscribe to Caching Service
    useEffect(() => {
        const unsubscribe = clientService.subscribe(data => {
            const allClients = data.clients || [];

            // We apply the current search filter to the fresh data
            // This ensures that even while searching, the user sees the latest credit balances
            if (searchTerm.trim()) {
                const searchLower = searchTerm.toLowerCase();
                const filtered = allClients.filter(c =>
                    c.nom.toLowerCase().includes(searchLower) ||
                    (c.telephone && c.telephone.includes(searchTerm))
                );
                setClients(filtered);
            } else {
                setClients(allClients);
            }

            setLoading(data.isLoading);
        });
        return () => unsubscribe();
    }, [searchTerm]);

    // Initial fetch handled by service, but we ensure service is fresh
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchClients(searchTerm);
        }, searchTerm === '' ? 0 : 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Handle search input change
    const handleSearch = (e) => {
        setSearchTerm(e.target.value);
    };

    // Handle form input changes
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // Open modal for adding new client
    const openAddModal = () => {
        setEditingClient(null);
        setFormData({ nom: '', telephone: '', credit: '' });
        setShowModal(true);
    };

    // Open modal for editing client
    const openEditModal = (client) => {
        setEditingClient(client);
        setFormData({
            nom: client.nom,
            telephone: client.telephone,
            credit: client.credit
        });
        setShowModal(true);
    };

    // Open credit management modal
    const openCreditModal = (client, action = 'add') => {
        setSelectedClient(client);
        setCreditAction(action);
        setCreditAmount('');
        setShowCreditModal(true);
    };

    // Open client history modal
    const openClientHistory = (client) => {
        setSelectedHistoryEntity(client);
        setShowHistoryModal(true);
    };

    // Show high credit clients
    const showHighCreditClients = async () => {
        setLoading(true);
        try {
            const highCreditClients = await fetchHighCreditClients(500); // Threshold of 500
            if (highCreditClients.length > 0) {
                const highCreditContent = highCreditClients.map(client => `
                    <div class="flex justify-between items-center border-b border-gray-200 py-2">
                        <div>
                            <div class="font-medium">${client.nom}</div>
                            <div class="text-sm text-gray-600">${client.telephone || t('no_phone')}</div>
                        </div>
                        <span class="text-red-600 font-bold">${client.credit} ${t('currency')}</span>
                    </div>
                `).join('');

                Swal.fire({
                    title: t('high_credit_clients'),
                    html: `
                        <div class="text-left">
                            <div class="max-h-80 overflow-y-auto">
                                ${highCreditContent}
                            </div>
                        </div>
                    `,
                    width: '500px',
                    confirmButtonText: t('close'),
                    customClass: {
                        popup: 'rounded-xl shadow-2xl'
                    }
                });
            } else {
                Swal.fire({
                    title: t('no_high_credit_clients'),
                    text: t('no_clients_above_threshold'),
                    icon: 'info',
                    confirmButtonText: t('ok')
                });
            }
        } catch (err) {
            setError(t('error_loading_high_credit'));
        } finally {
            setLoading(false);
        }
    };

    // Show total credit
    const showTotalCredit = async () => {
        try {
            const totalCredit = await fetchTotalCredit();
            Swal.fire({
                title: t('total_credit'),
                html: `
                    <div class="text-center">
                        <div class="text-4xl font-bold text-blue-600 my-4">${totalCredit} ${t('currency')}</div>
                        <p class="text-gray-600">${t('total_credit_all_clients')}</p>
                    </div>
                `,
                icon: 'info',
                confirmButtonText: t('close'),
                customClass: {
                    popup: 'rounded-xl shadow-2xl'
                }
            });
        } catch (err) {
            setError(t('error_loading_total_credit'));
        }
    };

    // Close modals
    const closeModal = () => {
        setShowModal(false);
        setEditingClient(null);
    };

    const closeCreditModal = () => {
        setShowCreditModal(false);
        setSelectedClient(null);
        setCreditAmount('');
    };

    // Create or update client
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const url = editingClient
                ? `${API_BASE}/api/clients/${editingClient.id}`
                : API_BASE + '/api/clients';

            const method = editingClient ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...formData,
                    credit: parseFloat(formData.credit) || 0
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || t('error_saving'));
            }

            closeModal();

            // ⚡ Optimistic / Instant update for the list
            if (editingClient) {
                clientService.updateClientLocally(editingClient.id, {
                    ...formData,
                    credit: parseFloat(formData.credit) || 0
                });
            } else {
                // For new client, we don't have the ID yet from the server, 
                // but the background refresh will handle it once the response is processed.
                // Or better, we use the response data:
                const result = await response.json();
                clientService.addClientLocally(result);
            }

            // Still trigger a silent background refresh to be 100% sure
            clientService.refresh();

            // Show success message
            Swal.fire({
                title: t('success'),
                text: editingClient ? t('client_updated_success') : t('client_created_success'),
                icon: 'success',
                confirmButtonText: t('ok')
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    // Handle credit operations
    const handleCreditOperation = async (e) => {
        e.preventDefault();
        if (!creditAmount || parseFloat(creditAmount) <= 0) {
            setError(t('valid_amount_required'));
            return;
        }

        setLoading(true);
        try {
            let url = '';
            let message = '';

            switch (creditAction) {
                case 'add':
                    url = `${API_BASE}/api/clients/${selectedClient.id}/add-credit`;
                    message = t('credit_added_success');
                    break;
                case 'deduct':
                    url = `${API_BASE}/api/clients/${selectedClient.id}/deduct-credit`;
                    message = t('credit_deducted_success');
                    break;
                case 'set':
                    url = `${API_BASE}/api/clients/${selectedClient.id}/set-credit`;
                    message = t('credit_set_success');
                    break;
                case 'verssment':
                    url = `${API_BASE}/api/clients/${selectedClient.id}/verssment`;
                    message = t('payment_recorded_success');
                    break;
                default:
                    throw new Error('Invalid credit action');
            }

            const body = { amount: parseFloat(creditAmount) };
            if (creditAction === 'verssment') {
                const descInput = document.getElementById('credit-description');
                if (descInput) body.description = descInput.value;
            }

            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || t('error_credit_operation'));
            }

            const result = await response.json();

            // ⚡ Instant update for the specific client in the list
            clientService.updateClientLocally(selectedClient.id, {
                credit: result.new_credit
            });

            // Show success message with new credit balance
            Swal.fire({
                title: t('success'),
                html: `
                    <div class="text-center">
                        <p class="text-lg mb-2">${message}</p>
                        <p class="text-sm text-gray-600">${t('new_credit_balance')}:</p>
                        <p class="text-2xl font-bold text-green-600">${result.new_credit} ${t('currency')}</p>
                    </div>
                `,
                icon: 'success',
                confirmButtonText: t('ok')
            });

            closeCreditModal();
            fetchClients(searchTerm); // Refresh the list
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    // Delete client
    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: t('confirm_delete_client_title'),
            text: t('confirm_delete_client'),
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: t('yes_delete'),
            cancelButtonText: t('cancel'),
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6'
        });

        if (result.isConfirmed) {
            try {
                const response = await fetch(`${API_BASE}/api/clients/${id}`, {
                    method: 'DELETE'
                });

                if (!response.ok) throw new Error(t('error_deleting'));

                fetchClients(searchTerm); // Refresh the list

                // Show success message
                Swal.fire({
                    title: t('deleted'),
                    text: t('client_deleted_success'),
                    icon: 'success',
                    confirmButtonText: t('ok')
                });
            } catch (err) {
                setError(err.message);
            }
        }
    };

    // Get credit action title
    const getCreditActionTitle = () => {
        switch (creditAction) {
            case 'add': return t('add_credit');
            case 'deduct': return t('deduct_credit');
            case 'set': return t('set_credit');
            case 'verssment': return t('record_payment');
            default: return t('manage_credit');
        }
    };

    // Get credit action button text
    const getCreditActionButtonText = () => {
        switch (creditAction) {
            case 'add': return t('add');
            case 'deduct': return t('deduct');
            case 'set': return t('set');
            case 'verssment': return t('confirm_payment');
            default: return t('save');
        }
    };

    return (
        <div className="flex flex-col h-screen bg-white">
            {/* Simple Header */}
            <div className="bg-white px-6 py-4 border-b border-gray-200 flex justify-between items-center shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">{t('client_management')}</h1>
                    <p className="text-xs text-gray-500">{clients.length} {t('clients')}</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => clientService.refresh()}
                        className="p-2.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                        title={t('refresh')}
                    >
                        <History size={20} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={openAddModal}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-100 transition-all active:scale-95 flex items-center gap-2"
                    >
                        <UserPlus size={20} />
                        {t('new_client')}
                    </button>
                </div>
            </div>

            {/* Simple Search */}
            <div className="bg-white px-6 py-2 border-b border-gray-200 shrink-0">
                <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder={t('search_client_placeholder')}
                        value={searchTerm}
                        onChange={handleSearch}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                </div>
            </div>

            {/* Error Message */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-2xl mb-6">
                    <div className="flex items-center">
                        <span className="text-red-500 text-2xl mr-3">⚠️</span>
                        <div>
                            <p className="font-semibold">{t('error')}</p>
                            <p>{error}</p>
                        </div>
                        <button
                            onClick={() => setError('')}
                            className="ml-auto text-red-500 hover:text-red-700"
                        >
                            ×
                        </button>
                    </div>
                </div>
            )}

            {/* Total Credit Summary Card */}
            {!loading && (
                <div className="px-6 py-3 border-b border-gray-100 bg-gray-50/60 shrink-0">
                    <div className="flex flex-wrap gap-4">
                        <div className="flex items-center gap-3 bg-white border border-rose-100 rounded-2xl px-4 py-3 shadow-sm">
                            <div className="p-2 bg-rose-50 rounded-xl">
                                <CreditCard size={18} className="text-rose-500" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('total_credit', 'Total Dettes Clients')}</p>
                                <p className={`text-lg font-black tabular-nums ${totalCredit > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {new Intl.NumberFormat('fr-DZ').format(totalCredit)} DA
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 bg-white border border-gray-100 rounded-2xl px-4 py-3 shadow-sm">
                            <div className="p-2 bg-indigo-50 rounded-xl">
                                <Users size={18} className="text-indigo-500" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('debtors', 'Clients Débiteurs')}</p>
                                <p className="text-lg font-black text-indigo-600">{debtorsCount}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Full Height Table Area */}
            <div className="flex-grow overflow-auto bg-white pb-32">
                {loading ? (
                    <div className="flex justify-center items-center h-64">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                    </div>
                ) : (
                    <table className="w-full border-collapse">
                        <thead className="sticky top-0 z-10 bg-gray-800 text-white">
                            <tr>
                                <th className="px-6 py-3 text-left font-semibold text-sm">{t('name')}</th>
                                <th className="px-6 py-3 text-left font-semibold text-sm">{t('phone')}</th>
                                <th className="px-6 py-3 text-right font-semibold text-sm">{t('credit')}</th>
                                <th className="px-6 py-3 text-right font-semibold text-sm">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {clients.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="px-6 py-12 text-center text-gray-400 italic">
                                        {t('no_clients_found')}
                                    </td>
                                </tr>
                            ) : (
                                clients.map(client => (
                                    <tr key={client.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-3">
                                            <div className="font-bold text-gray-800 uppercase">{client.nom}</div>
                                            <div className="text-[10px] text-gray-400">#{client.id}</div>
                                        </td>
                                        <td className="px-6 py-3 text-gray-600 text-sm">
                                            {client.telephone || '---'}
                                        </td>
                                        <td className="px-6 py-3 text-right">
                                            <span className={`font-black text-lg ${client.credit < 0 ? 'text-emerald-600' :
                                                client.credit > 0 ? 'text-rose-600' :
                                                    'text-gray-400'
                                                }`}>
                                                {new Intl.NumberFormat('fr-DZ').format(client.credit)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-right">
                                            <div className="flex gap-2 justify-end">
                                                <button
                                                    onClick={() => openClientHistory(client)}
                                                    className="p-2 text-gray-400 hover:text-indigo-600 transition-colors"
                                                    title={t('view_history')}
                                                >
                                                    <History size={18} />
                                                </button>
                                                <button
                                                    onClick={() => openCreditModal(client, 'verssment')}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg font-bold text-xs"
                                                >
                                                    {t('versement')}
                                                </button>

                                                <div className="relative group/menu inline-block">
                                                    <button className="p-2 text-gray-400 hover:bg-gray-100 rounded-lg">
                                                        <Settings size={18} />
                                                    </button>
                                                    <div className="absolute right-0 w-40 mt-1 origin-top-right bg-white border border-gray-200 rounded-xl shadow-xl opacity-0 invisible group-hover/menu:opacity-100 group-hover/menu:visible transition-all z-[100] p-1">
                                                        <button
                                                            onClick={() => openCreditModal(client, 'add')}
                                                            className="flex w-full items-center gap-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 rounded-lg font-bold"
                                                        >
                                                            <TrendingUp size={14} />
                                                            {t('add_credit')}
                                                        </button>
                                                        <button
                                                            onClick={() => openCreditModal(client, 'deduct')}
                                                            className="flex w-full items-center gap-2 px-3 py-2 text-xs text-emerald-600 hover:bg-emerald-50 rounded-lg font-bold"
                                                        >
                                                            <TrendingDown size={14} />
                                                            {t('deduct_credit')}
                                                        </button>
                                                        <div className="border-t border-gray-100 my-1"></div>
                                                        <button
                                                            onClick={() => openEditModal(client)}
                                                            className="flex w-full items-center gap-2 px-3 py-2 text-xs text-blue-600 hover:bg-blue-50 rounded-lg font-bold"
                                                        >
                                                            <Edit size={14} />
                                                            {t('edit')}
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(client.id)}
                                                            className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 rounded-lg font-bold"
                                                        >
                                                            <Trash2 size={14} />
                                                            {t('delete')}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Add/Edit Client Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100 transform transition-all animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between p-6 border-b border-gray-50 bg-indigo-50/30">
                            <h2 className="text-xl font-extrabold text-gray-900 flex items-center gap-3">
                                {editingClient ? <Edit className="text-indigo-600" size={24} /> : <UserPlus className="text-indigo-600" size={24} />}
                                {editingClient ? t('edit_client') : t('new_client')}
                            </h2>
                            <button
                                onClick={closeModal}
                                className="p-2 hover:bg-white rounded-full text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('name')} *
                                </label>
                                <div className="relative">
                                    <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                                    <input
                                        type="text"
                                        name="nom"
                                        value={formData.nom}
                                        onChange={handleInputChange}
                                        required
                                        className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                                        placeholder={t('enter_client_name')}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('phone')}
                                </label>
                                <div className="relative">
                                    <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                                    <input
                                        type="tel"
                                        name="telephone"
                                        value={formData.telephone}
                                        onChange={handleInputChange}
                                        className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                                        placeholder={t('enter_phone_number')}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('credit')} ({t('currency')})
                                </label>
                                <div className="relative">
                                    <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                                    <input
                                        type="number"
                                        name="credit"
                                        value={formData.credit}
                                        onChange={handleInputChange}
                                        step="0.01"
                                        className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                                        placeholder={t('enter_client_credit')}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="flex-1 px-6 py-3 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                                >
                                    {t('cancel')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="flex-2 px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {loading ? (
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        editingClient ? t('update') : t('create')
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Credit Management Modal */}
            {showCreditModal && selectedClient && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100 transform transition-all animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between p-6 border-b border-gray-50 bg-indigo-50/30">
                            <h2 className="text-xl font-extrabold text-gray-900 flex items-center gap-3 uppercase tracking-tight">
                                {creditAction === 'verssment' ? <DollarSign className="text-emerald-600" /> : creditAction === 'add' ? <TrendingUp className="text-rose-600" /> : <TrendingDown className="text-emerald-600" />}
                                {getCreditActionTitle()}
                            </h2>
                            <button
                                onClick={closeCreditModal}
                                className="p-2 hover:bg-white rounded-full text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleCreditOperation} className="p-6 space-y-6">
                            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">{t('client')}</p>
                                    <p className="text-sm font-bold text-slate-900">{selectedClient.nom}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">{t('current_balance')}</p>
                                    <p className={`text-lg font-black ${selectedClient.credit > 0 ? 'text-rose-600' :
                                        selectedClient.credit < 0 ? 'text-emerald-600' :
                                            'text-slate-600'
                                        }`}>
                                        {new Intl.NumberFormat('fr-DZ').format(selectedClient.credit)} DA
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {creditAction === 'verssment' && (
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider ml-1">
                                            {t('description')}
                                        </label>
                                        <input
                                            type="text"
                                            name="description"
                                            id="credit-description"
                                            className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                                            placeholder={t('enter_description')}
                                        />
                                    </div>
                                )}

                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider ml-1">
                                        {t('amount')} ({t('currency')}) *
                                    </label>
                                    <div className="relative">
                                        <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                                        <input
                                            type="number"
                                            value={creditAmount}
                                            onChange={(e) => setCreditAmount(e.target.value)}
                                            step="0.01"
                                            min="0.01"
                                            required
                                            className="w-full pl-12 pr-4 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all text-2xl font-black text-indigo-700"
                                            placeholder="0.00"
                                            autoFocus
                                        />
                                    </div>
                                </div>
                            </div>

                            {creditAction === 'deduct' && parseFloat(creditAmount) > selectedClient.credit && (
                                <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 flex gap-3">
                                    <AlertCircle className="text-rose-600 shrink-0" />
                                    <p className="text-rose-700 text-xs font-medium">
                                        {t('insufficient_credit_warning')}
                                    </p>
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={closeCreditModal}
                                    className="flex-1 px-6 py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                                >
                                    {t('cancel')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading || (creditAction === 'deduct' && parseFloat(creditAmount) > selectedClient.credit)}
                                    className={`flex-2 px-8 py-4 text-white rounded-2xl font-bold shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 ${creditAction === 'verssment' ? 'bg-emerald-600 shadow-emerald-100 hover:bg-emerald-700' :
                                        creditAction === 'add' ? 'bg-rose-600 shadow-rose-100 hover:bg-rose-700' :
                                            'bg-indigo-600 shadow-indigo-100 hover:bg-indigo-700'
                                        }`}
                                >
                                    {loading ? (
                                        <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        getCreditActionButtonText()
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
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
                entityType="client"
                onUpdate={() => fetchClients(searchTerm)}
            />
        </div>
    );
};

export default ClientList;