import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import frFR from 'antd/locale/fr_FR';
import enUS from 'antd/locale/en_US';
import arEG from 'antd/locale/ar_EG';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ProductPage from './pages/ProductPage';
import AchatsPage from './pages/AchatsPage';
import Stocklist from './pages/stocklist';
import Adminedit from './pages/AdminEditUser';
import FournisseurList from './pages/FournisseurList';
import FournisseurForm from './components/FournisseurForm';
import CategoryPage from "./pages/CategoryPage";
import StoreInfoPage from "./pages/StoreInfoPage";
import Account from "./pages/Account";
import './service/productService';
import Historique from "./pages/HistoriqueVentes";
import Client from "./pages/clientpage"
import Logs from "./pages/Logs";
import CaissePage from "./pages/CaissePage";
import DepensesPage from "./pages/DepensesPage";
// Components
import SidebarLayout from "./components/Sidebar";
import AuthGuard from './components/AuthGuard';
import VentePage from "./pages/VentePage";
import Finance from "./pages/Finance";
import Statistics from "./pages/Statistics";
import { productService } from './service/productService';
import { clientService } from './service/clientService';
import { useEffect } from 'react';

function App() {

    useEffect(() => {
        console.log("🌟 App: Starting global pre-fetch...");
        productService.loadAllData();
        clientService.loadAllData();
    }, []);


    const savedLang = localStorage.getItem("language") || "fr";

    // Mapping AntD locales
    const antdLocales = {
        fr: frFR,
        en: enUS,
        ar: arEG
    };

    return (
        <ConfigProvider locale={antdLocales[savedLang]}>
            <Router>
                <Routes>
                    {/* Public routes */}
                    <Route path="/" element={<Navigate to="/login" />} />
                    <Route path="/login" element={<Login />} />

                    {/* Protected routes */}
                    <Route element={<AuthGuard><SidebarLayout /></AuthGuard>}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/produits" element={<ProductPage />} />
                        <Route path="/categories" element={<CategoryPage />} />
                        <Route path="/info" element={<StoreInfoPage />} />
                        <Route path="/vente" element={<VentePage />} />
                        <Route path="/account" element={<Account />} />
                        <Route path="/achats" element={<AchatsPage />} />
                        <Route path="/stock" element={<Stocklist />} />
                        <Route path="/fournisseurs" element={<FournisseurList />} />
                        <Route path="/fournisseurs/new" element={<FournisseurForm />} />
                        <Route path="/fournisseurs/:id/edit" element={<FournisseurForm />} />
                        <Route path="/admin/users/:id/edit" element={<Adminedit />} />
                        <Route path="/Historique" element={<Historique />} />
                        <Route path="/logs" element={<Logs />} />
                        <Route path="/finance" element={<Finance />} />
                        <Route path="/caisses" element={<CaissePage />} />
                        <Route path="/depenses" element={<DepensesPage />} />
                        <Route path="/stat" element={<Statistics />} />
                        <Route path="/client" element={<Client />} />
                    </Route>

                    {/* 404 fallback */}
                    <Route path="*" element={
                        <div style={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            height: '100vh',
                            background: '#F8FAFC'
                        }}>
                            <div style={{
                                background: 'white',
                                padding: '40px',
                                borderRadius: '12px',
                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                                textAlign: 'center'
                            }}>
                                <h1 style={{ color: '#EF4444', marginBottom: '16px' }}>404</h1>
                                <p style={{ color: '#6B7280' }}>Page non trouvée</p>
                            </div>
                        </div>
                    } />
                </Routes>
            </Router>
        </ConfigProvider>
    );
}

export default App;
