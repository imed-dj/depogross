import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useTranslation } from 'react-i18next';
import API_BASE from "../utils/api";


const api = axios.create({
  baseURL: API_BASE + '/api/finance',
});

const Finance = () => {
  const { t } = useTranslation();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');

  const [formData, setFormData] = useState({
    amount: '',
    description: '',
    type: '',
    category: '',
    date: '',
    receipt: null,
    caisse_id: '1'
  });

  // --- Edit modal state ---
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editData, setEditData] = useState({
    id: null,
    amount: '',
    description: '',
    type: '',
    category: '',
    date: '',
    receipt: null,
    currentReceipt: null,
    caisse_id: '1'
  });

  const [filters, setFilters] = useState({
    type: '',
    category: '',
    minAmount: '',
    maxAmount: '',
    startDate: '',
    endDate: ''
  });

  // --- Pagination state ---
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 50,
    hasNext: false,
    hasPrev: false
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [caisses, setCaisses] = useState([]);

  const categories = [
    'purchases',
    'sales',
    'charge_achat',
    'fixed_charges',
    'salaries',
    'others',
  ];

  // AJOUT DES LOGS POUR DÉBOGUER
  console.log('🌍 Catégories traduites:', categories);
  console.log('🔍 Filtres actuels:', filters);

  const fetchTransactions = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      setErrMsg('');

      const params = {
        page,
        limit: 50,
        ...Object.fromEntries(
          Object.entries(filters).filter(([, v]) => v !== '' && v != null)
        )
      };

      console.log('🔄 Fetching transactions with params:', params);

      const { data } = await api.get('/transactions', { params });

      if (data.success) {
        const list = data.data || [];
        const paginationData = data.pagination || {
          currentPage: 1,
          totalPages: 1,
          totalItems: 0,
          itemsPerPage: 50,
          hasNext: false,
          hasPrev: false
        };

        console.log('✅ Transactions loaded:', {
          count: list.length,
          pagination: paginationData
        });

        setTransactions(list);
        setPagination(paginationData);
      } else {
        throw new Error(data.message || 'Erreur lors du chargement');
      }
    } catch (error) {
      console.error('❌ Error loading transactions:', error);
      setErrMsg(t("error_loading_transactions"));
      setTransactions([]);

      Swal.fire({
        icon: 'error',
        title: t('error'),
        text: t('unable_to_load_transactions'),
        confirmButtonColor: '#6366f1',
      });
    } finally {
      setLoading(false);
    }
  }, [filters, t]);

  useEffect(() => {
    fetchTransactions(1);
    const fetchCaisses = async () => {
      try {
        const { data } = await axios.get(API_BASE + '/api/caisses');
        if (data.success) setCaisses(data.data);
      } catch (err) {
        console.error("Error fetching caisses:", err);
      }
    };
    fetchCaisses();
  }, [fetchTransactions]);

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: t('are_you_sure'),
      text: t('cannot_undo_action'),
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#6366f1',
      cancelButtonColor: '#d33',
      confirmButtonText: t('yes_delete'),
      cancelButtonText: t('cancel')
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${API_BASE}/api/finance/transactions/${id}`);

        Swal.fire({
          title: t('deleted'),
          text: t('transaction_deleted'),
          icon: 'success',
          confirmButtonColor: '#6366f1',
        });

        // Recharger les transactions
        fetchTransactions(pagination.currentPage);
      } catch (error) {
        console.error("Delete error:", error);
        Swal.fire({
          icon: 'error',
          title: t('error'),
          text: t('delete_failed'),
          confirmButtonColor: '#6366f1',
        });
      }
    }
  };

  // CORRECTION DE handleSubmit AVEC LOGS
  const handleSubmit = async (e) => {
    e.preventDefault();

    console.log('🚀 Soumission formulaire - Catégorie sélectionnée:', formData.category);
    console.log('📦 Toutes les données:', formData);

    const data = new FormData();
    const dateTime = formData.date ? formData.date.replace('T', ' ') : '';

    Object.entries({
      ...formData,
      date: dateTime
    }).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) {
        data.append(key, value);
        console.log(`📝 Ajout au FormData: ${key} = ${value}`);
      }
    });

    try {
      const response = await api.post('/transactions', data, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      console.log('✅ Réponse serveur:', response.data);

      Swal.fire({
        icon: 'success',
        title: t('success'),
        text: t('transaction_added_success'),
        confirmButtonColor: '#6366f1',
      });

      setFormData({
        amount: '',
        description: '',
        type: '',
        category: '',
        date: '',
        receipt: null,
        caisse_id: '1'
      });
      setIsFormOpen(false);

      // Recharger la première page après ajout
      fetchTransactions(1);
    } catch (error) {
      console.error('❌ Erreur soumission:', error.response?.data || error);
      Swal.fire({
        icon: 'error',
        title: t('error'),
        text: t('error_adding_transaction'),
        confirmButtonColor: '#6366f1',
      });
    }
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: files ? files[0] : value
    }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  // CORRECTION DE handleApplyFilters AVEC LOGS
  const handleApplyFilters = () => {
    console.log('🔍 Filtres appliqués:', filters);
    console.log('🔍 Catégorie filtre:', filters.category);
    fetchTransactions(1);
  };

  // FONCTION POUR RÉINITIALISER LES FILTRES
  const handleResetFilters = () => {
    setFilters({
      type: '',
      category: '',
      minAmount: '',
      maxAmount: '',
      startDate: '',
      endDate: ''
    });
    fetchTransactions(1);
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      fetchTransactions(newPage);
    }
  };

  const formatDate = (d) => {
    if (!d) return '—';
    if (typeof d === 'string') {
      if (d.includes('T')) {
        const dt = new Date(d);
        return isNaN(dt) ? d : dt.toLocaleString();
      }
      return d;
    }
    try {
      return new Date(d).toLocaleString();
    } catch {
      return '—';
    }
  };

  // CORRECTION DE buildReceiptUrl
  const buildReceiptUrl = (receipt) => {
    if (!receipt) return null;
    // Maintenant le chemin est relatif et sera servi par la route /api/finance/uploads/
    return `${API_BASE}/api/finance/uploads/${receipt}`;
  };

  // ---------- EDIT FLOW ----------
  const openEdit = (tx) => {
    let dateForInput = '';
    if (typeof tx.date === 'string') {
      // Si c'est déjà formaté YYYY-MM-DD HH:mm:ss ou ISO
      dateForInput = tx.date.substring(0, 16).replace(' ', 'T');
    } else {
      const d = new Date(tx.date);
      if (!isNaN(d)) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        dateForInput = `${yyyy}-${mm}-${dd}T${hh}:${min}`;
      }
    }

    setEditData({
      id: tx.id,
      amount: String(tx.amount ?? ''),
      description: tx.description ?? '',
      type: tx.type ?? '',
      category: tx.category ?? '',
      date: dateForInput,
      receipt: null,
      currentReceipt: tx.receipt ?? null,
      caisse_id: String(tx.caisse_id || '1')
    });
    setIsEditOpen(true);
  };

  const handleEditChange = (e) => {
    const { name, value, files } = e.target;
    setEditData(prev => ({
      ...prev,
      [name]: files ? files[0] : value
    }));
  };

  // CORRECTION DE handleUpdate AVEC LOGS
  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editData.id) return;

    console.log('🔄 Mise à jour - Catégorie sélectionnée:', editData.category);
    console.log('📦 Toutes les données:', editData);

    const data = new FormData();
    const toSend = {
      amount: editData.amount,
      description: editData.description,
      type: editData.type,
      category: editData.category,
      date: editData.date ? editData.date.replace('T', ' ') : ''
    };

    console.log('📤 Données à envoyer:', toSend);

    Object.entries(toSend).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) {
        data.append(k, v);
        console.log(`📝 Ajout au FormData: ${k} = ${v}`);
      }
    });

    if (editData.receipt && typeof editData.receipt === 'object') {
      data.append('receipt', editData.receipt);
    }

    try {
      const response = await api.put(`/transactions/${editData.id}`, data, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      console.log('✅ Réponse mise à jour:', response.data);

      setIsEditOpen(false);

      Swal.fire({
        icon: 'success',
        title: t('success'),
        text: t('transaction_updated_success'),
        confirmButtonColor: '#6366f1',
      });

      fetchTransactions(pagination.currentPage);
    } catch (err) {
      console.error('❌ Erreur mise à jour:', err.response?.data || err);
      Swal.fire({
        icon: 'error',
        title: t('error'),
        text: t('error_updating_transaction'),
        confirmButtonColor: '#6366f1',
      });
    }
  };

  // Générer les boutons de pagination
  const renderPaginationButtons = () => {
    const buttons = [];
    const maxVisibleButtons = 5;
    let startPage = Math.max(1, pagination.currentPage - Math.floor(maxVisibleButtons / 2));
    let endPage = Math.min(pagination.totalPages, startPage + maxVisibleButtons - 1);

    if (endPage - startPage + 1 < maxVisibleButtons) {
      startPage = Math.max(1, endPage - maxVisibleButtons + 1);
    }

    // Bouton Précédent
    buttons.push(
      <button
        key="prev"
        onClick={() => handlePageChange(pagination.currentPage - 1)}
        disabled={!pagination.hasPrev}
        className={`px-3 py-1 rounded-md ${pagination.hasPrev
          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
          : 'bg-gray-300 text-gray-500 cursor-not-allowed'
          }`}
      >
        {t('previous')}
      </button>
    );

    // Première page
    if (startPage > 1) {
      buttons.push(
        <button
          key={1}
          onClick={() => handlePageChange(1)}
          className="px-3 py-1 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
        >
          1
        </button>
      );
      if (startPage > 2) {
        buttons.push(
          <span key="ellipsis1" className="px-2 py-1">...</span>
        );
      }
    }

    // Pages numérotées
    for (let i = startPage; i <= endPage; i++) {
      buttons.push(
        <button
          key={i}
          onClick={() => handlePageChange(i)}
          className={`px-3 py-1 rounded-md ${i === pagination.currentPage
            ? 'bg-indigo-600 text-white'
            : 'bg-white border border-gray-300 hover:bg-gray-50'
            }`}
        >
          {i}
        </button>
      );
    }

    // Dernière page
    if (endPage < pagination.totalPages) {
      if (endPage < pagination.totalPages - 1) {
        buttons.push(
          <span key="ellipsis2" className="px-2 py-1">...</span>
        );
      }
      buttons.push(
        <button
          key={pagination.totalPages}
          onClick={() => handlePageChange(pagination.totalPages)}
          className="px-3 py-1 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
        >
          {pagination.totalPages}
        </button>
      );
    }

    // Bouton Suivant
    buttons.push(
      <button
        key="next"
        onClick={() => handlePageChange(pagination.currentPage + 1)}
        disabled={!pagination.hasNext}
        className={`px-3 py-1 rounded-md ${pagination.hasNext
          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
          : 'bg-gray-300 text-gray-500 cursor-not-allowed'
          }`}
      >
        {t('next')}
      </button>
    );

    return buttons;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Main Content */}
        <div className="bg-white rounded-2xl shadow-lg p-6 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="p-3 bg-indigo-100 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-800">{t('finance')}</h1>
              <p className="text-gray-600">{t('manage_transactions') || 'Gérez vos transactions financières'}</p>
            </div>
          </div>
          <button
            onClick={() => setIsFormOpen(true)}
            className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition flex items-center shadow-md shadow-indigo-200"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            {t('new_transaction')}
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white p-6 rounded-2xl shadow-lg">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">{t('filters')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('type')}</label>
              <select
                name="type"
                value={filters.type}
                onChange={handleFilterChange}
                className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="">{t('all')}</option>
                <option value="encaissement">{t('income')}</option>
                <option value="décaissement">{t('expenses')}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('category')}</label>
              <select
                name="category"
                value={filters.category}
                onChange={handleFilterChange}
                className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="">{t('all')}</option>
                {categories.map((cat, index) => (
                  <option key={index} value={cat}>
                    {t(cat)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('amount')}</label>
              <div className="flex space-x-2">
                <input
                  type="number"
                  name="minAmount"
                  value={filters.minAmount}
                  onChange={handleFilterChange}
                  placeholder={t('min')}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                />
                <input
                  type="number"
                  name="maxAmount"
                  value={filters.maxAmount}
                  onChange={handleFilterChange}
                  placeholder={t('max')}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('date')}</label>
              <div className="flex space-x-2">
                <input
                  type="date"
                  name="startDate"
                  value={filters.startDate}
                  onChange={handleFilterChange}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                />
                <input
                  type="date"
                  name="endDate"
                  value={filters.endDate}
                  onChange={handleFilterChange}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          </div>
          <div className="mt-4 flex justify-end space-x-3">
            <button
              onClick={handleResetFilters}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              {t('reset_filters') || 'Réinitialiser'}
            </button>
            <button
              onClick={handleApplyFilters}
              className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition flex items-center"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
              {t('apply_filters')}
            </button>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="bg-white shadow-lg rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('date')}</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('type')}</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">{t('amount')}</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('category')}</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('description')}</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('receipt')}</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-4 text-center">
                      <div className="flex justify-center items-center">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                        <span className="ml-2">{t('loading')}</span>
                      </div>
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-4 text-center text-sm text-gray-500">
                      {t('no_transactions_found')}
                    </td>
                  </tr>
                ) : (
                  transactions.map(tx => {
                    const receiptUrl = buildReceiptUrl(tx.receipt);
                    return (
                      <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(tx.date)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${tx.type === 'encaissement' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                            {tx.type === 'encaissement' ? t('income') : t('expenses')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900 text-right tabular-nums">
                          {Number(tx.amount).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {tx.category ? t(tx.category) : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                          {tx.description || '—'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {receiptUrl ? (
                            <a
                              href={receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-600 hover:text-indigo-900 flex items-center"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                              </svg>
                              {t('view')}
                            </a>
                          ) : '—'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => openEdit(tx)}
                              className="px-3 py-1 rounded-md bg-indigo-100 text-indigo-700 hover:bg-indigo-200 transition-colors flex items-center"
                              title={t('edit')}
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                              </svg>
                              {t('edit')}
                            </button>
                            <button
                              onClick={() => handleDelete(tx.id)}
                              className="px-3 py-1 rounded-md bg-red-100 text-red-700 hover:bg-red-200 transition-colors flex items-center"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                              {t('delete')}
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

          {/* Pagination */}
          {!loading && transactions.length > 0 && (
            <div className="bg-white px-6 py-4 border-t border-gray-200">
              <div className="flex flex-col sm:flex-row justify-between items-center space-y-4 sm:space-y-0">
                <div className="text-sm text-gray-600">
                  {t('showing')} <span className="font-medium">{(pagination.currentPage - 1) * pagination.itemsPerPage + 1}</span> - <span className="font-medium">{Math.min(pagination.currentPage * pagination.itemsPerPage, pagination.totalItems)}</span> {t('of')} <span className="font-medium">{pagination.totalItems}</span> {t('transactions')}
                </div>

                <div className="flex items-center space-x-2">
                  {renderPaginationButtons()}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Transaction Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-screen overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">{t('new_transaction')}</h2>
                <button
                  onClick={() => setIsFormOpen(false)}
                  className="text-gray-400 hover:text-gray-500 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('amount_da')}</label>
                  <input
                    type="number"
                    name="amount"
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={handleChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                    required
                    step="0.01"
                    min="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('description')}</label>
                  <input
                    type="text"
                    name="description"
                    placeholder={t('transaction_description_placeholder')}
                    value={formData.description}
                    onChange={handleChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('type')}</label>
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleChange}
                      className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                      required
                    >
                      <option value="">{t('select')}</option>
                      <option value="encaissement">{t('income')}</option>
                      <option value="décaissement">{t('expenses')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('category')}</label>
                    <select
                      name="category"
                      value={formData.category}
                      onChange={handleChange}
                      className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value="">{t('select')}</option>
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{t(cat)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('caisse') || 'Caisse'}</label>
                  <select
                    name="caisse_id"
                    value={formData.caisse_id}
                    onChange={handleChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 font-bold"
                    required
                  >
                    {caisses.length > 0 ? (
                      caisses.map(c => (
                        <option key={c.id} value={c.id}>{c.nom} ({Number(c.balance).toFixed(2)} DA)</option>
                      ))
                    ) : (
                      <option value="1">Caisse Principale</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('date')}</label>
                  <input
                    type="datetime-local"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('receipt')}</label>
                  <div className="mt-1 flex items-center">
                    <label className="cursor-pointer bg-white py-2 px-3 border border-gray-300 rounded-md shadow-sm text-sm leading-4 font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors">
                      <span>{t('choose_file')}</span>
                      <input
                        type="file"
                        name="receipt"
                        onChange={handleChange}
                        accept="image/*,application/pdf"
                        className="sr-only"
                      />
                    </label>
                    <span className="ml-2 text-sm text-gray-500">
                      {typeof formData.receipt === 'object' && formData.receipt?.name
                        ? formData.receipt.name
                        : t('no_file_selected')}
                    </span>
                  </div>
                </div>
                <div className="pt-4 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                  >
                    {t('save')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Transaction Modal */}
      {isEditOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-screen overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">{t('edit_transaction')}</h2>
                <button
                  onClick={() => setIsEditOpen(false)}
                  className="text-gray-400 hover:text-gray-500 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <form onSubmit={handleUpdate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('amount_da')}</label>
                  <input
                    type="number"
                    name="amount"
                    placeholder="0.00"
                    value={editData.amount}
                    onChange={handleEditChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                    required
                    step="0.01"
                    min="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('description')}</label>
                  <input
                    type="text"
                    name="description"
                    placeholder={t('transaction_description_placeholder')}
                    value={editData.description}
                    onChange={handleEditChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('type')}</label>
                    <select
                      name="type"
                      value={editData.type}
                      onChange={handleEditChange}
                      className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                      required
                    >
                      <option value="">{t('select')}</option>
                      <option value="encaissement">{t('income')}</option>
                      <option value="décaissement">{t('expenses')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('category')}</label>
                    <select
                      name="category"
                      value={editData.category}
                      onChange={handleEditChange}
                      className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value="">{t('select')}</option>
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{t(cat)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('date')}</label>
                  <input
                    type="datetime-local"
                    name="date"
                    value={editData.date}
                    onChange={handleEditChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('receipt')}</label>
                  <div className="space-y-2">
                    {editData.currentReceipt ? (
                      <a
                        href={buildReceiptUrl(editData.currentReceipt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 hover:text-indigo-900 text-sm flex items-center"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                        </svg>
                        {t('view_current_receipt')}
                      </a>
                    ) : (
                      <div className="text-sm text-gray-500">{t('no_receipt_uploaded')}</div>
                    )}

                    <div className="mt-1 flex items-center">
                      <label className="cursor-pointer bg-white py-2 px-3 border border-gray-300 rounded-md shadow-sm text-sm leading-4 font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors">
                        <span>{t('replace_file')}</span>
                        <input
                          type="file"
                          name="receipt"
                          onChange={handleEditChange}
                          accept="image/*,application/pdf"
                          className="sr-only"
                        />
                      </label>
                      <span className="ml-2 text-sm text-gray-500">
                        {typeof editData.receipt === 'object' && editData.receipt?.name
                          ? editData.receipt.name
                          : t('no_file_selected')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                  >
                    {t('update')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Finance;