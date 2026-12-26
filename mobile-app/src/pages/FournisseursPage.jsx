import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Truck,
  Phone,
  Loader2,
  Coins,
  Banknote,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api/client';

const formatDA = (val) => `${Number(val || 0).toLocaleString('fr-FR')} DA`;

export default function FournisseursPage() {
  const { t } = useTranslation();
  const [fournisseurs, setFournisseurs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Exchange rates: 100 EUR -> DA, 100 USD -> DA
  const [eur100, setEur100] = useState(() => Number(localStorage.getItem('rate_eur_100')) || 27000);
  const [usd100, setUsd100] = useState(() => Number(localStorage.getItem('rate_usd_100')) || 24500);
  const [showRates, setShowRates] = useState(false);

  // Payment modal
  const [payTarget, setPayTarget] = useState(null);
  const [currency, setCurrency] = useState('EUR'); // DZD | EUR | USD
  const [rawAmount, setRawAmount] = useState('');
  const [payDesc, setPayDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fRes, rRes] = await Promise.all([
        api.get('/api/fournisseurs'),
        api.get('/api/depenses/rates').catch(() => ({ data: null })),
      ]);
      setFournisseurs(Array.isArray(fRes.data) ? fRes.data : []);
      if (rRes.data) {
        if (rRes.data.eur_100) {
          setEur100(Number(rRes.data.eur_100));
          localStorage.setItem('rate_eur_100', String(rRes.data.eur_100));
        }
        if (rRes.data.usd_100) {
          setUsd100(Number(rRes.data.usd_100));
          localStorage.setItem('rate_usd_100', String(rRes.data.usd_100));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveRates = async (e) => {
    e.preventDefault();
    localStorage.setItem('rate_eur_100', String(eur100));
    localStorage.setItem('rate_usd_100', String(usd100));
    try {
      await api.put('/api/depenses/rates', { eur_100: Number(eur100), usd_100: Number(usd100) });
    } catch {
      // localStorage fallback already saved
    }
    setShowRates(false);
    setFeedback({ type: 'success', message: 'Taux de change mis à jour !' });
    setTimeout(() => setFeedback(null), 3000);
  };

  const convertedDZD = useMemo(() => {
    const val = Number(rawAmount) || 0;
    if (currency === 'EUR') return (val * Number(eur100)) / 100;
    if (currency === 'USD') return (val * Number(usd100)) / 100;
    return val;
  }, [rawAmount, currency, eur100, usd100]);

  const handlePaySupplier = async (e) => {
    e.preventDefault();
    if (!payTarget || convertedDZD <= 0) return;
    setSubmitting(true);
    try {
      const rateLabel =
        currency === 'EUR'
          ? `${rawAmount} EUR (100 EUR = ${eur100} DA)`
          : currency === 'USD'
          ? `${rawAmount} USD (100 USD = ${usd100} DA)`
          : `${rawAmount} DA`;

      const fullDesc = [rateLabel, payDesc.trim()].filter(Boolean).join(' • ');

      await api.post(`/api/fournisseurs/${payTarget.id}/versement`, {
        amount: convertedDZD,
        description: fullDesc,
      });

      setPayTarget(null);
      setRawAmount('');
      setPayDesc('');
      setFeedback({
        type: 'success',
        message: `Paiement enregistré : ${formatDA(convertedDZD)}`,
      });
      setTimeout(() => setFeedback(null), 4000);
      loadData();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.error || 'Erreur paiement fournisseur',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return fournisseurs;
    return fournisseurs.filter(
      (f) =>
        (f.nom || '').toLowerCase().includes(q) ||
        (f.telephone || '').toLowerCase().includes(q)
    );
  }, [fournisseurs, search]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {t('Fournisseurs')}
        </h2>
        <button
          onClick={() => setShowRates(!showRates)}
          className="px-3.5 py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-black flex items-center gap-1.5"
        >
          <Coins size={15} />
          <span>100€ = {Number(eur100).toLocaleString('fr-FR')} DA</span>
        </button>
      </div>

      {/* Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`p-3.5 rounded-2xl flex items-center gap-2 text-xs font-bold ${
              feedback.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/20'
                : 'bg-rose-500/15 text-rose-500 border border-rose-500/20'
            }`}
          >
            {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{feedback.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Exchange Rate Config */}
      <AnimatePresence>
        {showRates && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={saveRates}
            className="card-mobile p-4 space-y-3 overflow-hidden"
          >
            <p className="text-xs font-black uppercase tracking-wider text-slate-400">
              Taux de change (pour 100 € / 100 $)
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-black text-slate-400 mb-1">
                  100 EUR (€) en DA
                </label>
                <input
                  type="number"
                  required
                  value={eur100}
                  onChange={(e) => setEur100(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-black outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 mb-1">
                  100 USD ($) en DA
                </label>
                <input
                  type="number"
                  required
                  value={usd100}
                  onChange={(e) => setUsd100(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-black outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-sky-500 text-white font-black text-xs"
            >
              Mettre à jour les taux
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Rechercher un client...')}
          className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 outline-none focus:border-sky-500 text-sm font-semibold"
        />
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 size={28} className="animate-spin text-sky-500" />
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((f) => (
            <div
              key={f.id}
              className="card-mobile p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                  <Truck size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {f.nom}
                  </p>
                  {f.telephone && (
                    <a
                      href={`tel:${f.telephone}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-sky-500 mt-0.5"
                    >
                      <Phone size={11} />
                      <span>{f.telephone}</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-sm font-black text-slate-700 dark:text-slate-200">
                  {formatDA(f.credit || f.solde || 0)}
                </span>
                <button
                  onClick={() => {
                    setPayTarget(f);
                    setCurrency('EUR');
                    setRawAmount('');
                  }}
                  className="px-3 py-2 rounded-xl bg-sky-500 text-white text-xs font-black flex items-center gap-1 active:scale-95 transition-transform"
                >
                  <Banknote size={14} />
                  <span>Payer</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pay Supplier Modal with EUR/USD -> DZD Conversion */}
      <AnimatePresence>
        {payTarget && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
            <motion.form
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              onSubmit={handlePaySupplier}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Payer • {payTarget.nom}
                  </h3>
                  <p className="text-xs font-bold text-slate-400">
                    Crédit actuel: {formatDA(payTarget.credit || payTarget.solde || 0)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Currency Selector */}
              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
                {[
                  { id: 'EUR', label: 'EUR (€)' },
                  { id: 'USD', label: 'USD ($)' },
                  { id: 'DZD', label: 'DZD (DA)' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCurrency(c.id)}
                    className={`py-2.5 rounded-xl text-xs font-black transition-all ${
                      currency === c.id
                        ? 'bg-white dark:bg-slate-700 text-sky-500 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                  Montant en {currency}
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={rawAmount}
                  onChange={(e) => setRawAmount(e.target.value)}
                  placeholder={currency === 'EUR' ? 'Ex: 10000' : 'Montant'}
                  className="w-full px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-lg font-black outline-none"
                />
              </div>

              {/* Live Conversion Box */}
              <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase text-sky-500">
                    Équivalent en Dinar Algérien
                  </p>
                  {currency !== 'DZD' && (
                    <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                      Taux: 100 {currency} ={' '}
                      {Number(currency === 'EUR' ? eur100 : usd100).toLocaleString('fr-FR')} DA
                    </p>
                  )}
                </div>
                <span className="text-xl font-black text-sky-500">{formatDA(convertedDZD)}</span>
              </div>

              <input
                type="text"
                value={payDesc}
                onChange={(e) => setPayDesc(e.target.value)}
                placeholder="Note optionnelle..."
                className="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold outline-none"
              />

              <button
                type="submit"
                disabled={submitting || convertedDZD <= 0}
                className="w-full py-4 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-black text-sm shadow-xl shadow-sky-500/25 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                <span>Enregistrer paiement ({formatDA(convertedDZD)})</span>
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
