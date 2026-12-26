import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import LoginPage from './pages/LoginPage';
import VendrePage from './pages/VendrePage';
import VentesPage from './pages/VentesPage';
import StockPage from './pages/StockPage';
import FinancePage from './pages/FinancePage';
import ClientsPage from './pages/ClientsPage';
import FournisseursPage from './pages/FournisseursPage';
import DepensesPage from './pages/DepensesPage';

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user'));
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  if (!user) {
    return <LoginPage onLoginSuccess={(u) => setUser(u)} />;
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 selection:bg-sky-500/30 transition-colors duration-500">
        <Header
          theme={theme}
          toggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          user={user}
          onLogout={handleLogout}
        />

        <main className="container mx-auto px-4 sm:px-6 pt-24 pb-36 max-w-6xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={window.location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <Routes>
                <Route path="/vendre" element={<VendrePage user={user} />} />
                <Route path="/" element={<VentesPage user={user} />} />
                <Route path="/stock" element={<StockPage />} />
                <Route
                  path="/finance"
                  element={user?.role === 'admin' ? <FinancePage /> : <Navigate to="/" />}
                />
                <Route
                  path="/clients"
                  element={user?.role === 'admin' ? <ClientsPage /> : <Navigate to="/" />}
                />
                <Route
                  path="/fournisseurs"
                  element={user?.role === 'admin' ? <FournisseursPage /> : <Navigate to="/" />}
                />
                <Route
                  path="/depenses"
                  element={user?.role === 'admin' ? <DepensesPage /> : <Navigate to="/" />}
                />
                <Route path="*" element={<Navigate to="/vendre" />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </main>

        <BottomNav user={user} />
      </div>
    </BrowserRouter>
  );
}
