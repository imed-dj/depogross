import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, User, Server, AlertCircle, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { getApiBaseUrl, setApiBaseUrl } from '../api/client';

export default function LoginPage({ onLoginSuccess }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState('admin');
  const [apiUrl, setApiUrl] = useState(() => getApiBaseUrl());
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      setApiBaseUrl(apiUrl);
      const endpoint = accountType === 'admin' ? '/api/login' : '/api/employes/login';
      const { data } = await api.post(endpoint, { username, password });

      const userObj = {
        ...data.user,
        role: data.user?.role || (accountType === 'admin' ? 'admin' : 'worker'),
      };

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(userObj));
      onLoginSuccess(userObj);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Identifiants incorrects ou serveur inaccessible'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md card-mobile p-6 sm:p-8 shadow-2xl"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <img src="/logo.png" alt="DominoPOS" className="h-16 w-auto rounded-2xl mb-4 shadow-lg" />
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            DominoPOS Mobile
          </h1>
          <p className="text-xs font-bold text-sky-500 uppercase tracking-widest mt-1">
            DominoSoft
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl mb-6">
          <button
            type="button"
            onClick={() => setAccountType('admin')}
            className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wide transition-all ${
              accountType === 'admin'
                ? 'bg-white dark:bg-slate-700 text-sky-500 shadow-sm'
                : 'text-slate-500'
            }`}
          >
            {t('Administrateur')}
          </button>
          <button
            type="button"
            onClick={() => setAccountType('worker')}
            className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wide transition-all ${
              accountType === 'worker'
                ? 'bg-white dark:bg-slate-700 text-sky-500 shadow-sm'
                : 'text-slate-500'
            }`}
          >
            {t('Employé')}
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              {t("Nom d'utilisateur")}
            </label>
            <div className="relative">
              <User
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-transparent focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 outline-none text-sm font-semibold text-slate-900 dark:text-white transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              {t('Mot de passe')}
            </label>
            <div className="relative">
              <Lock
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-transparent focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 outline-none text-sm font-semibold text-slate-900 dark:text-white transition-all"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowServerConfig(!showServerConfig)}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-sky-500 transition-colors pt-1"
          >
            <Server size={14} />
            <span>{t('Serveur API')}</span>
          </button>

          {showServerConfig && (
            <input
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="https://dominopos1.com/mehdigros123412341234"
              className="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 outline-none text-xs font-mono text-slate-700 dark:text-slate-300"
            />
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-2xl bg-sky-500 hover:bg-sky-600 active:scale-[0.99] text-white font-black text-sm shadow-xl shadow-sky-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 size={18} className="animate-spin" />}
            <span>{t('Se connecter')}</span>
          </button>
        </form>
      </motion.div>
    </div>
  );
}
