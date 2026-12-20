import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useTranslation } from 'react-i18next';
import API_BASE from "../utils/api";


const api = axios.create({
  baseURL: API_BASE + '/api/caisses',
});

const CaissePage = () => {
  const { t } = useTranslation();
  const [caisses, setCaisses] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCaisseOpen, setIsCaisseOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('caisses'); // 'caisses' or 'history'

  // Filter & Pagination states
  const [historyFilters, setHistoryFilters] = useState({
    startDate: '',
    endDate: '',
    fromCaisseId: '',
    toCaisseId: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [newCaisse, setNewCaisse] = useState({ nom: '', initialBalance: '' });
  const [transferData, setTransferData] = useState({ fromId: '', toId: '', amount: '', description: '' });

  const fetchCaisses = useCallback(async () => {
    try {
      const { data } = await api.get('/');
      if (data.success) {
        setCaisses(data.data);
      }
    } catch (error) {
      console.error("Error fetching caisses:", error);
    }
  }, []);

  const fetchHistory = useCallback(async (page = 1) => {
    try {
      const params = new URLSearchParams({
        page,
        per_page: 50,
        ...historyFilters
      });
      const { data } = await api.get(`/history?${params}`);
      if (data.success) {
        setHistory(data.results);
        setTotalPages(data.total_pages);
        setTotalCount(data.total);
        setCurrentPage(data.page);
      }
    } catch (error) {
      console.error("Error fetching history:", error);
    }
  }, [historyFilters]);

  useEffect(() => {
    const initLoad = async () => {
      setLoading(true);
      await Promise.all([fetchCaisses(), fetchHistory(1)]);
      setLoading(false);
    };
    initLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        fetchHistory(1);
      }, 500);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyFilters]);

  const handleCreateCaisse = async (e) => {
    e.preventDefault();
    try {
      await api.post('/', newCaisse);
      Swal.fire({ icon: 'success', title: t('success'), text: t('caisse_added') || 'Caisse ajoutée avec succès', confirmButtonColor: '#6366f1' });
      setNewCaisse({ nom: '', initialBalance: '' });
      setIsCaisseOpen(false);
      fetchCaisses();
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'Error', text: error.response?.data?.message || error.message });
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (transferData.fromId === transferData.toId) {
      return Swal.fire({ icon: 'error', title: 'Error', text: t('transfer_same_caisse') || 'Impossible de transférer vers la même caisse' });
    }
    try {
      await api.post('/transfer', transferData);
      Swal.fire({ icon: 'success', title: t('success'), text: t('transfer_done') || 'Transfert effectué' });
      setTransferData({ fromId: '', toId: '', amount: '', description: '' });
      setIsTransferOpen(false);
      fetchCaisses();
      fetchHistory();
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'Error', text: error.response?.data?.message || error.message });
    }
  };

  const handleDeleteCaisse = async (id) => {
    const result = await Swal.fire({
      title: t('are_you_sure'),
      text: t('delete_caisse_confirm') || "Voulez-vous supprimer cette caisse ?",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: t('yes_delete'),
      cancelButtonText: t('cancel'),
      confirmButtonColor: '#d33'
    });

    if (result.isConfirmed) {
      try {
        await api.delete(`/${id}`);
        Swal.fire(t('deleted'), '', 'success');
        fetchCaisses();
      } catch (error) {
        Swal.fire({ icon: 'error', title: 'Error', text: error.response?.data?.message || error.message });
      }
    }
  };

  const handleAdjustBalance = async (caisse) => {
    const { value: formValues } = await Swal.fire({
      title: t('adjust_balance') || 'Ajustement de solde',
      html: `
        <div class="bg-amber-50 border-l-4 border-amber-400 p-4 mb-4 text-left">
          <p class="text-amber-700 font-bold mb-1">⚠️ Attention / تنبيه</p>
          <p class="text-amber-600 text-sm">
            Modifier le solde directement est inhabituel. Il est conseillé d'utiliser le <b>Transfert</b> pour une traçabilité totale.<br/>
            تعديل الرصيد مباشرة أمر غير معتاد. يُنصح باستخدام <b>التحويل</b> لضمان التتبع الكامل.
          </p>
        </div>
        <div style="text-align: left; margin-bottom: 10px;">
          <label style="display: block; font-weight: bold;">Ancien solde: ${caisse.balance} DA</label>
        </div>
        <input id="swal-input1" class="swal2-input" placeholder="Nouveau solde (DA)" type="number" step="0.01">
        <input id="swal-input2" class="swal2-input" placeholder="Raison (optionnel)">
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Sauvegarder / حفظ',
      cancelButtonText: 'Annuler / إلغاء',
      preConfirm: () => {
        return [
          document.getElementById('swal-input1').value,
          document.getElementById('swal-input2').value
        ]
      }
    });

    if (formValues && formValues[0] !== '') {
      try {
        await api.put(`/${caisse.id}/adjust`, { newBalance: formValues[0], reason: formValues[1] });
        Swal.fire(t('success'), '', 'success');
        fetchCaisses();
      } catch (error) {
        Swal.fire('Error', error.message, 'error');
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin h-12 w-12 text-indigo-600 mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
          <p className="text-gray-600 font-medium">{t('loading') || 'Chargement des données...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-lg p-6 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="p-3 bg-blue-100 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-800">{t('caisses') || 'Gestion des Caisses'}</h1>
              <p className="text-gray-600">{t('manage_treasury') || 'Gérez vos caisses et transferts d\'argent'}</p>
            </div>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={() => setIsTransferOpen(true)}
              className="bg-green-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-green-700 transition flex items-center shadow-md shadow-green-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor"><path d="M8 5a1 1 0 100 2h5.586l-1.293 1.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L13.586 5H8zM12 15a1 1 0 100-2H6.414l1.293-1.293a1 1 0 00-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L6.414 15H12z" /></svg>
              {t('transfer') || 'Transférer'}
            </button>
            <button
              onClick={() => setIsCaisseOpen(true)}
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition flex items-center shadow-md shadow-indigo-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg>
              {t('new_caisse') || 'Nouvelle Caisse'}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex space-x-4 border-b border-gray-200 px-4">
          <button
            onClick={() => setActiveTab('caisses')}
            className={`py-2 px-4 font-medium transition ${activeTab === 'caisses' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {t('my_caisses') || 'Mes Caisses'}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-2 px-4 font-medium transition ${activeTab === 'history' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {t('transfer_history') || 'Historique des Transferts'}
          </button>
        </div>

        {activeTab === 'caisses' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {caisses.map(c => (
              <div key={c.id} className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-xl transition-shadow border border-gray-100">
                <div className={`p-1 ${c.is_default ? 'bg-indigo-500' : 'bg-blue-500'}`}></div>
                <div className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800">{c.nom}</h3>
                      {c.is_default && <span className="text-xs bg-indigo-100 text-indigo-700 font-bold px-2 py-0.5 rounded-full uppercase tracking-tighter">Par Défaut</span>}
                    </div>
                    <div className="flex space-x-1">
                      <button
                        onClick={() => handleAdjustBalance(c)}
                        className="p-2 text-gray-400 hover:text-blue-600 transition"
                        title="Ajuster le solde"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>
                      </button>
                      {!c.is_default && (
                        <button
                          onClick={() => handleDeleteCaisse(c.id)}
                          className="p-2 text-gray-400 hover:text-red-600 transition"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2">
                    <p className="text-gray-500 text-sm uppercase font-semibold tracking-wider">{t('solde_actuel') || 'Solde Actuel'}</p>
                    <p className={`text-3xl font-black ${parseFloat(c.balance) < 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {Number(c.balance).toLocaleString()} <span className="text-lg">DA</span>
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Filters Bar */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-wrap gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{t('start_date') || 'Date Début'}</label>
                <input
                  type="date"
                  value={historyFilters.startDate}
                  onChange={e => setHistoryFilters({ ...historyFilters, startDate: e.target.value })}
                  className="p-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{t('end_date') || 'Date Fin'}</label>
                <input
                  type="date"
                  value={historyFilters.endDate}
                  onChange={e => setHistoryFilters({ ...historyFilters, endDate: e.target.value })}
                  className="p-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{t('from') || 'Depuis'}</label>
                <select
                  value={historyFilters.fromCaisseId}
                  onChange={e => setHistoryFilters({ ...historyFilters, fromCaisseId: e.target.value })}
                  className="p-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="">{t('all') || 'Tout'}</option>
                  {caisses.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{t('to') || 'Vers'}</label>
                <select
                  value={historyFilters.toCaisseId}
                  onChange={e => setHistoryFilters({ ...historyFilters, toCaisseId: e.target.value })}
                  className="p-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="">{t('all') || 'Tout'}</option>
                  {caisses.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </div>
              <button
                onClick={() => setHistoryFilters({ startDate: '', endDate: '', fromCaisseId: '', toCaisseId: '' })}
                className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg text-sm font-medium transition"
              >
                {t('clear_filters') || 'Réinitialiser'}
              </button>

              <div className="ml-auto text-sm text-gray-500 font-medium">
                {totalCount} {t('transfers') || 'transferts'}
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('date')}</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('from')} / {t('to')}</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('montant')}</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('description')}</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200 text-sm">
                    {history.map(h => (
                      <tr key={h.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-gray-900 font-medium">
                          {new Date(h.date).toLocaleString()}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-red-600">{h.from_nom}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                            <span className="font-bold text-green-600">{h.to_nom}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap font-black text-gray-900">
                          {Number(h.amount).toFixed(2)} DA
                        </td>
                        <td className="px-6 py-4 text-gray-600 italic">
                          {h.description || '—'}
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={async () => {
                              const res = await Swal.fire({ title: 'Supprimer ce transfert ?', text: 'Le solde des caisses sera rectifié.', icon: 'warning', showCancelButton: true });
                              if (res.isConfirmed) {
                                await api.delete(`/transfer/${h.id}`);
                                Swal.fire('Supprimé', '', 'success');
                                fetchCaisses();
                                fetchHistory();
                              }
                            }}
                            className="text-red-500 hover:text-red-700"
                          >
                            Annuler
                          </button>
                        </td>
                      </tr>
                    ))}
                    {history.length === 0 && (
                      <tr>
                        <td colSpan="5" className="px-6 py-10 text-center text-gray-500">Aucun historique de transfert.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination UI */}
              {totalPages > 1 && (
                <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                  <div className="text-sm text-gray-600 font-medium">
                    Page <span className="font-bold text-indigo-600">{currentPage}</span> sur <span className="font-bold">{totalPages}</span>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => fetchHistory(currentPage - 1)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition ${currentPage === 1 ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 shadow-sm'}`}
                    >
                      {t('previous') || 'Précédent'}
                    </button>
                    <button
                      disabled={currentPage === totalPages}
                      onClick={() => fetchHistory(currentPage + 1)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition ${currentPage === totalPages ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 shadow-sm'}`}
                    >
                      {t('next') || 'Suivant'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal: New Caisse */}
        {isCaisseOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
              <h2 className="text-xl font-bold mb-4">{t('new_caisse') || 'Nouvelle Caisse'}</h2>
              <form onSubmit={handleCreateCaisse} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">{t('nom_caisse') || 'Nom de la caisse'}</label>
                  <input
                    type="text"
                    value={newCaisse.nom}
                    onChange={e => setNewCaisse({ ...newCaisse, nom: e.target.value })}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    placeholder="ex: Coffre"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">{t('solde_initial') || 'Solde Initial'}</label>
                  <input
                    type="number"
                    value={newCaisse.initialBalance}
                    onChange={e => setNewCaisse({ ...newCaisse, initialBalance: e.target.value })}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    placeholder="0.00"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={() => setIsCaisseOpen(false)} className="px-4 py-2 text-gray-600 transition hover:bg-gray-100 rounded-md">{t('cancel')}</button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition shadow-lg shadow-indigo-200 font-bold">{t('save')}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Transfer */}
        {isTransferOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
              <h2 className="text-xl font-bold mb-4">{t('transfer_money') || 'Transférer de l\'argent'}</h2>
              <form onSubmit={handleTransfer} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Depuis</label>
                    <select
                      value={transferData.fromId}
                      onChange={e => setTransferData({ ...transferData, fromId: e.target.value })}
                      className="w-full p-2 border border-blue-200 rounded-md bg-red-50"
                      required
                    >
                      <option value="">Source</option>
                      {caisses.map(c => <option key={c.id} value={c.id}>{c.nom} ({c.balance})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Vers</label>
                    <select
                      value={transferData.toId}
                      onChange={e => setTransferData({ ...transferData, toId: e.target.value })}
                      className="w-full p-2 border border-green-200 rounded-md bg-green-50"
                      required
                    >
                      <option value="">Destination</option>
                      {caisses.map(c => <option key={c.id} value={c.id}>{c.nom} ({c.balance})</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">{t('montant')}</label>
                  <input
                    type="number"
                    value={transferData.amount}
                    onChange={e => setTransferData({ ...transferData, amount: e.target.value })}
                    className="w-full p-2 border border-gray-300 rounded-md font-bold text-lg"
                    placeholder="0.00"
                    required
                    min="0.01"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Description</label>
                  <textarea
                    value={transferData.description}
                    onChange={e => setTransferData({ ...transferData, description: e.target.value })}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    placeholder="Motif du transfert..."
                    rows="2"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={() => setIsTransferOpen(false)} className="px-4 py-2 text-gray-600 transition hover:bg-gray-100 rounded-md">{t('cancel')}</button>
                  <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition shadow-lg shadow-green-200 font-bold">Confirmer / تأكيد</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CaissePage;
