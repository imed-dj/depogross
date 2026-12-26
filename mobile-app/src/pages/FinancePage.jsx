import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api/client';

const formatDA = (val) => `${Number(val || 0).toLocaleString('fr-FR')} DA`;

export default function FinancePage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [sRes, tRes] = await Promise.all([
          api.get('/api/finance/stats').catch(() => ({ data: null })),
          api.get('/api/finance/transactions').catch(() => ({ data: [] })),
        ]);
        setStats(sRes.data);
        const list = Array.isArray(tRes.data) ? tRes.data : tRes.data?.transactions || [];
        setTransactions(list);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
        {t('Finance')}
      </h2>

      {stats && (
        <div className="grid grid-cols-2 gap-3">
          <div className="card-mobile p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              {t('Reçu / Entrée')}
            </p>
            <p className="text-lg font-black text-emerald-500 mt-1">
              {formatDA(stats.totalIncome || stats.total_entrees || stats.entrees || 0)}
            </p>
          </div>
          <div className="card-mobile p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              {t('Dépense')}
            </p>
            <p className="text-lg font-black text-rose-500 mt-1">
              {formatDA(stats.totalExpense || stats.total_sorties || stats.sorties || 0)}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 size={28} className="animate-spin text-sky-500" />
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tr) => {
            const isIncome =
              tr.type === 'entree' || tr.type === 'income' || tr.type === 'recette';
            return (
              <div
                key={tr.id}
                className="card-mobile p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      isIncome
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {isIncome ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {tr.description || tr.motif || tr.categorie || 'Transaction'}
                    </p>
                    <p className="text-[11px] font-bold text-slate-400">
                      {tr.date ? new Date(tr.date).toLocaleDateString('fr-FR') : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-sm font-black shrink-0 ${
                    isIncome ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {isIncome ? '+' : '-'}
                  {formatDA(tr.montant || tr.amount)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
