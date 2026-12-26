import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Receipt, RefreshCw, CheckCircle2, Clock, X, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api/client';

const formatDA = (val) => `${Number(val || 0).toLocaleString('fr-FR')} DA`;

export default function VentesPage({ user }) {
  const { t } = useTranslation();
  const [ventes, setVentes] = useState([]);
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalSales: 0,
    cashSales: 0,
    creditSales: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selectedVente, setSelectedVente] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const fetchVentes = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/ventes', {
        params: { getStats: true, limit: 50 },
      });
      const list = Array.isArray(data) ? data : data?.ventes || data?.results || [];
      setVentes(list);

      if (data?.stats) {
        setStats(data.stats);
      } else {
        const totalRevenue = list.reduce((s, v) => s + Number(v.prix_total || 0), 0);
        const cashSales = list
          .filter((v) => v.type === 'cash')
          .reduce((s, v) => s + Number(v.prix_total || 0), 0);
        const creditSales = list
          .filter((v) => v.type === 'credit')
          .reduce((s, v) => s + Number(v.prix_total || 0), 0);
        setStats({
          totalRevenue,
          totalSales: list.length,
          cashSales,
          creditSales,
        });
      }
    } catch (err) {
      console.error('Error loading ventes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVentes();
  }, []);

  const openDetails = async (vente) => {
    setSelectedVente({ vente, items: [] });
    setDetailsLoading(true);
    try {
      const { data } = await api.get(`/api/ventes/${vente.id}`);
      setSelectedVente(data);
    } catch (err) {
      console.error('Error loading vente details:', err);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleValidate = async (id) => {
    try {
      await api.post(`/api/ventes/${id}/validate`, {
        user_id: user?.id,
        user_name: user?.username,
      });
      setSelectedVente(null);
      fetchVentes();
    } catch (err) {
      console.error('Error validating vente:', err);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {t('Ventes')}
          </h2>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
            {stats.totalSales} {t('Ventes')}
          </p>
        </div>
        <button
          onClick={fetchVentes}
          className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 active:scale-95 transition-transform"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin text-sky-500' : ''} />
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card-mobile p-4">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            {t("Chiffre d'affaires")}
          </p>
          <p className="text-lg font-black text-sky-500 mt-1">{formatDA(stats.totalRevenue)}</p>
        </div>
        <div className="card-mobile p-4">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            {t('Ventes cash')}
          </p>
          <p className="text-lg font-black text-emerald-500 mt-1">{formatDA(stats.cashSales)}</p>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 size={28} className="animate-spin text-sky-500" />
        </div>
      ) : (
        <div className="space-y-2.5">
          {ventes.map((v) => (
            <motion.div
              key={v.id}
              whileTap={{ scale: 0.99 }}
              onClick={() => openDetails(v)}
              className="card-mobile p-4 flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-500 flex items-center justify-center shrink-0">
                  <Receipt size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                    #{v.id} • {v.client_nom || t('Client de passage')}
                  </p>
                  <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                    {v.date_vente ? new Date(v.date_vente).toLocaleString('fr-FR') : ''}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-sm font-black text-slate-900 dark:text-white">
                  {formatDA(v.prix_total)}
                </p>
                <div className="flex items-center justify-end gap-1 mt-1">
                  {v.status === 'valide' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-500 text-[10px] font-black">
                      <CheckCircle2 size={10} /> {t('Validée')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-500 text-[10px] font-black">
                      <Clock size={10} /> {t('En attente')}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Details Modal */}
      <AnimatePresence>
        {selectedVente && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    {t('Détails')} #{selectedVente.vente?.id}
                  </h3>
                  <p className="text-xs font-bold text-slate-400">
                    {selectedVente.vente?.client_nom || t('Client de passage')}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedVente(null)}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>

              {detailsLoading ? (
                <div className="py-8 flex justify-center">
                  <Loader2 size={24} className="animate-spin text-sky-500" />
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {(selectedVente.items || []).map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs font-bold"
                      >
                        <div>
                          <p className="text-slate-900 dark:text-white font-black">
                            {item.produit_nom || `Produit #${item.produit_id}`}
                          </p>
                          <p className="text-slate-400">
                            {item.quantite} × {formatDA(item.prix_unitaire)}
                          </p>
                        </div>
                        <span className="font-black text-sky-500">
                          {formatDA(item.quantite * item.prix_unitaire)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between">
                    <span className="text-xs font-black uppercase text-slate-400">
                      {t('Total')}
                    </span>
                    <span className="text-lg font-black text-slate-900 dark:text-white">
                      {formatDA(selectedVente.vente?.prix_total)}
                    </span>
                  </div>

                  {selectedVente.vente?.status !== 'valide' && user?.role === 'admin' && (
                    <button
                      onClick={() => handleValidate(selectedVente.vente.id)}
                      className="w-full py-3.5 rounded-2xl bg-emerald-500 text-white font-black text-sm shadow-lg shadow-emerald-500/25"
                    >
                      {t('Valider')}
                    </button>
                  )}
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
