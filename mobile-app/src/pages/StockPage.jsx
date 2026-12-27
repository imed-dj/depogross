import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Package, Loader2, ArrowLeftRight, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api/client';

const formatDA = (val) => `${Number(val || 0).toLocaleString('fr-FR')} DA`;

export default function StockPage() {
  const { t } = useTranslation();
  const [stocks, setStocks] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | low | out
  const [location, setLocation] = useState('constantine'); // constantine | sntp | all
  const [loading, setLoading] = useState(true);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferDir, setTransferDir] = useState('const_to_sntp');
  const [transferQty, setTransferQty] = useState('');
  const [transferErr, setTransferErr] = useState('');

  const fetchStocks = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/stocks', {
        params: {
          search: search || undefined,
          stock_filter: filter === 'all' ? undefined : filter,
          location: location === 'all' ? undefined : location,
          getStats: true,
          per_page: 100,
        },
      });
      setStocks(data?.results?.stocks || []);
      if (data?.stats) setStats(data.stats);
    } catch (err) {
      console.error('Error loading stocks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchStocks, 250);
    return () => clearTimeout(timer);
  }, [search, filter, location]);

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!transferTarget || !transferQty || Number(transferQty) <= 0) return;
    setTransferErr('');
    const from_location = transferDir === 'const_to_sntp' ? 'constantine' : 'sntp';
    const to_location = transferDir === 'const_to_sntp' ? 'sntp' : 'constantine';
    try {
      await api.post(`/api/stocks/${transferTarget.id}/transfer`, {
        from_location,
        to_location,
        quantite: Number(transferQty),
      });
      setTransferTarget(null);
      setTransferQty('');
      fetchStocks();
    } catch (err) {
      setTransferErr(err.response?.data?.message || err.message || 'Erreur transfert');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {t('Stock')}
        </h2>
        {stats && (
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
            {stats.total} {t('Articles')} • {stats.faibleCount} {t('Faible')} • {stats.ruptureCount}{' '}
            {t('Rupture')}
          </p>
        )}
      </div>

      {/* Location Navbar: Constantine (default) / SNTP / Tous */}
      <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-2xl">
        {[
          { id: 'constantine', label: 'Constantine' },
          { id: 'sntp', label: 'SNTP' },
          { id: 'all', label: t('Tous') },
        ].map((loc) => (
          <button
            key={loc.id}
            onClick={() => setLocation(loc.id)}
            className={`py-2.5 rounded-xl text-xs font-black transition-all ${
              location === loc.id
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {loc.label}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Rechercher un produit...')}
          className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 outline-none focus:border-sky-500 text-sm font-semibold"
        />
      </div>

      <div className="flex gap-2">
        {[
          { id: 'all', label: t('Tous') },
          { id: 'low', label: t('Faible') },
          { id: 'out', label: t('Rupture') },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
              filter === tab.id
                ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
                : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 size={28} className="animate-spin text-sky-500" />
        </div>
      ) : (
        <div className="space-y-2.5">
          {stocks.map((item) => {
            const qty = Number(item.total_quantite || 0);
            return (
              <div
                key={item.id || item.produit_id}
                className="card-mobile p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center shrink-0">
                    <Package size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {item.produit_nom || item.nom}
                    </p>
                    <p className="text-xs font-bold text-sky-500 mt-0.5">
                      {formatDA(item.prix_vente)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                      qty <= 0
                        ? 'bg-rose-500/15 text-rose-500'
                        : qty <= 10
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                    }`}
                  >
                    {qty}
                  </span>
                  <button
                    onClick={() => {
                      setTransferTarget(item);
                      setTransferDir(location === 'sntp' ? 'sntp_to_const' : 'const_to_sntp');
                      setTransferQty('');
                      setTransferErr('');
                    }}
                    className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center active:scale-95 transition-transform"
                    title="Transférer"
                  >
                    <ArrowLeftRight size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {transferTarget && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
            <motion.form
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              onSubmit={handleTransferSubmit}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Transférer • {transferTarget.produit_nom || transferTarget.nom}
                  </h3>
                  <p className="text-xs font-bold text-slate-400">
                    Constantine: {transferTarget.quantite_constantine ?? 0} • SNTP:{' '}
                    {transferTarget.quantite_sntp ?? 0}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTransferTarget(null)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setTransferDir('const_to_sntp')}
                  className={`py-2.5 rounded-xl text-xs font-black ${
                    transferDir === 'const_to_sntp'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-500'
                  }`}
                >
                  Constantine ➔ SNTP
                </button>
                <button
                  type="button"
                  onClick={() => setTransferDir('sntp_to_const')}
                  className={`py-2.5 rounded-xl text-xs font-black ${
                    transferDir === 'sntp_to_const'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-500'
                  }`}
                >
                  SNTP ➔ Constantine
                </button>
              </div>

              <input
                type="number"
                required
                min="1"
                value={transferQty}
                onChange={(e) => setTransferQty(e.target.value)}
                placeholder="Quantité à transférer (ex: 100)"
                className="w-full px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-base font-black outline-none"
              />

              {transferErr && (
                <p className="text-xs font-bold text-rose-500">{transferErr}</p>
              )}

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-sky-500 text-white font-black text-sm"
              >
                Confirmer le transfert
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
