import { useEffect, useMemo, useState } from 'react';
import { Search, Users, Phone, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api/client';

const formatDA = (val) => `${Number(val || 0).toLocaleString('fr-FR')} DA`;

export default function ClientsPage() {
  const { t } = useTranslation();
  const [clients, setClients] = useState([]);
  const [totalCredit, setTotalCredit] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [cRes, crRes] = await Promise.all([
          api.get('/api/clients'),
          api.get('/api/clients/total-credit').catch(() => ({ data: { total_credit: 0 } })),
        ]);
        setClients(Array.isArray(cRes.data) ? cRes.data : []);
        setTotalCredit(Number(crRes.data?.total_credit || crRes.data?.totalCredit || 0));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        (c.nom || '').toLowerCase().includes(q) ||
        (c.telephone || '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {t('Clients')}
        </h2>
        <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-500 text-xs font-black">
          {t('Crédit')}: {formatDA(totalCredit)}
        </span>
      </div>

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
          {filtered.map((c) => (
            <div
              key={c.id}
              className="card-mobile p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-500 flex items-center justify-center shrink-0">
                  <Users size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {c.nom}
                  </p>
                  {c.telephone && (
                    <a
                      href={`tel:${c.telephone}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-sky-500 mt-0.5"
                    >
                      <Phone size={11} />
                      <span>{c.telephone}</span>
                    </a>
                  )}
                </div>
              </div>
              <span
                className={`text-sm font-black shrink-0 ${
                  Number(c.credit || 0) > 0 ? 'text-amber-500' : 'text-emerald-500'
                }`}
              >
                {formatDA(c.credit)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
