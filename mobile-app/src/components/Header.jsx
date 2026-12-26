import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sun, Moon, User, LogOut, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Header({ theme, toggleTheme, user, onLogout }) {
  const { t, i18n } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  const changeLanguage = (lang) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('lang', lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 glass border-b border-slate-200/70 dark:border-slate-800/70">
      <div className="container mx-auto px-4 sm:px-6 h-18 flex items-center justify-between max-w-6xl">
        <div className="flex items-center gap-3">
          <motion.div whileHover={{ rotate: 10 }} className="rounded-xl">
            <img src="/logo.png" alt="DominoPOS" className="h-10 w-auto rounded-xl" />
          </motion.div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-slate-900 dark:text-white leading-none">
              DominoPOS
            </h1>
            <p className="text-[10px] font-bold text-sky-500 uppercase tracking-widest mt-0.5">
              DominoSoft
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-10 h-10 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-400 transition-all hover:scale-105 active:scale-95"
          >
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>

          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="User menu"
              className="w-10 h-10 flex items-center justify-center bg-sky-500 rounded-xl text-white shadow-lg shadow-sky-500/20 transition-all hover:scale-105 active:scale-95"
            >
              <User size={20} />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className={`absolute top-13 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden z-50 ${
                      i18n.language === 'ar' ? 'left-0' : 'right-0'
                    }`}
                  >
                    <div className="p-5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-sky-500 flex items-center justify-center text-white font-bold text-sm uppercase">
                          {user?.username?.[0] || 'U'}
                        </div>
                        <div>
                          <p className="text-sm font-black text-slate-900 dark:text-white leading-none">
                            {user?.username}
                          </p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                            {user?.role}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="p-2">
                      <div className="px-3 py-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        {t('Langue')}
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-50 dark:bg-slate-800 rounded-2xl mb-2">
                        {['fr', 'ar', 'en'].map((lang) => (
                          <button
                            key={lang}
                            onClick={() => changeLanguage(lang)}
                            className={`py-2 rounded-xl text-xs font-bold transition-all ${
                              i18n.language === lang
                                ? 'bg-white dark:bg-slate-700 text-sky-500 shadow-md'
                                : 'text-slate-500'
                            }`}
                          >
                            {lang.toUpperCase()}
                          </button>
                        ))}
                      </div>

                      <div className="h-px bg-slate-100 dark:bg-slate-800 my-2" />

                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center justify-between p-4 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors rounded-2xl group"
                      >
                        <div className="flex items-center gap-3">
                          <LogOut
                            size={18}
                            className="transition-transform group-hover:-translate-x-1"
                          />
                          <span className="font-black text-sm">{t('Déconnexion')}</span>
                        </div>
                        <ChevronRight size={14} className="opacity-30" />
                      </button>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}
