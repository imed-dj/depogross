import React, { useState, useEffect } from 'react';
import { Layout, Menu, Drawer, Button } from 'antd';
import { MenuUnfoldOutlined, MenuFoldOutlined, CloseOutlined } from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
    LayoutDashboard,
    Package,
    Tags,
    ShoppingCart,
    Warehouse,
    Users,
    Store,
    LogOut,
    User,
    Languages,
    History,
    TrendingUp,
    BarChart3,
    CreditCard,
    Activity,
    Wallet,
    Receipt
} from 'lucide-react';
import { useTranslation } from "react-i18next";

const { Sider, Content } = Layout;

const SidebarLayout = () => {
    const [collapsed, setCollapsed] = useState(false);
    const [user, setUser] = useState(null);
    const [currentLanguage, setCurrentLanguage] = useState('fr');
    const [isMobile, setIsMobile] = useState(false);
    const [mobileSidebarVisible, setMobileSidebarVisible] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { t, i18n } = useTranslation();

    const toggleCollapsed = () => {
        if (isMobile) {
            setMobileSidebarVisible(!mobileSidebarVisible);
        } else {
            setCollapsed(!collapsed);
        }
    };

    useEffect(() => {
        const checkIsMobile = () => {
            setIsMobile(window.innerWidth < 768);
            if (window.innerWidth < 768) {
                setCollapsed(true);
            }
        };

        checkIsMobile();
        window.addEventListener('resize', checkIsMobile);

        return () => {
            window.removeEventListener('resize', checkIsMobile);
        };
    }, []);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }

        // Récupérer la langue sauvegardée
        const savedLanguage = localStorage.getItem("language") || 'fr';
        setCurrentLanguage(savedLanguage);
        i18n.changeLanguage(savedLanguage);
    }, [i18n]);

    // ✅ Always include Dashboard
    let menuItems = [
        { key: '/dashboard', icon: <LayoutDashboard size={18} />, label: t('dashboard') }
    ];

    if (user) {
        if (user.role === "admin") {
            menuItems.push(
                { key: '/historique', icon: <History size={18} />, label: t('historique_de_vente') },
                { key: '/finance', icon: <TrendingUp size={18} />, label: t('finance') },
                { key: '/caisses', icon: <Wallet size={18} />, label: t('caisses') || 'Caisses' },
                { key: '/depenses', icon: <Receipt size={18} />, label: 'Dépenses (المصاريف)' },
                { key: '/stat', icon: <BarChart3 size={18} />, label: t('statistics') },
                { key: '/vente', icon: <CreditCard size={18} />, label: t('pos') },
                { key: '/produits', icon: <Package size={18} />, label: t('produits') },
                { key: '/categories', icon: <Tags size={18} />, label: t('categories') },
                { key: '/achats', icon: <ShoppingCart size={18} />, label: t('achats') },
                { key: '/stock', icon: <Warehouse size={18} />, label: t('stock') },
                { key: '/client', icon: <Users size={18} />, label: t('client') },
                { key: '/fournisseurs', icon: <Users size={18} />, label: t('fournisseurs') },
                { key: '/info', icon: <Store size={18} />, label: t('infos') },
                { key: '/logs', icon: <Activity size={18} />, label: "Suivi" },
                { key: '/account', icon: <User size={18} />, label: t('account') },
            );
        } else {
            if (user.vente_stock) {
                menuItems.push(
                    { key: '/historique', icon: <History size={18} />, label: t('historique') },
                    { key: '/vente', icon: <CreditCard size={18} />, label: t('pos') },
                    { key: '/stock', icon: <Warehouse size={18} />, label: t('stock') },
                );
            }
            if (user.achat_produit) {
                menuItems.push(
                    { key: '/produits', icon: <Package size={18} />, label: t('produits') },
                    { key: '/categories', icon: <Tags size={18} />, label: t('categories') },
                    { key: '/achats', icon: <ShoppingCart size={18} />, label: t('achats') },
                );
            }
            // Add the new routes for non-admin users if needed
            if (user.vente_access) {
                menuItems.push(
                    { key: '/historique', icon: <History size={18} />, label: t('historique') },
                    { key: '/finance', icon: <TrendingUp size={18} />, label: t('finance') },
                    { key: '/vente', icon: <CreditCard size={18} />, label: t('vente') }
                );
            }
        }
    }

    const changeLanguage = (lng) => {
        i18n.changeLanguage(lng);
        localStorage.setItem("language", lng);
        setCurrentLanguage(lng);
    };

    const languageOptions = [
        { code: 'fr', flag: '🇫🇷', label: 'Français' },
        { code: 'en', flag: '🇬🇧', label: 'English' },
        { code: 'ar', flag: '🇸🇦', label: 'العربية' }
    ];

    const handleMenuSelect = ({ key }) => {
        if (key === 'logout') {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            navigate('/login');
        } else {
            navigate(key);
            if (isMobile) {
                setMobileSidebarVisible(false);
            }
        }
    };

    // Sidebar content component
    const sidebarContent = (isCollapsed = false) => (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100vh',
            overflow: 'hidden'
        }}>
            {/* Logo */}
            <div style={{
                padding: '16px',
                textAlign: 'center',
                borderBottom: '1px solid #334155',
                height: 64,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
            }}>
                <div style={{
                    width: 40, height: 40, borderRadius: '50%',
                    background: 'linear-gradient(135deg, #3B82F6 0%, #1D4ed8 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'white', fontWeight: 'bold', fontSize: '16px'
                }}>DS</div>
                {!isCollapsed && (
                    <span style={{
                        color: 'white', fontWeight: 'bold', fontSize: '18px',
                        marginLeft: '10px',
                        background: 'linear-gradient(135deg, #fff 0%, #e2e8f0 100%)',
                        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
                    }}>Dominosoft</span>
                )}
            </div>

            {/* Scrollable Menu Area */}
            <div 
                className="hide-scrollbar"
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    overflowX: 'hidden',
                    display: 'flex',
                    flexDirection: 'column'
                }}
            >
                {/* Menu */}
                <Menu
                    theme="dark"
                    mode="inline"
                    selectedKeys={[location.pathname]}
                    items={menuItems.map(item => ({
                        ...item,
                        icon: React.cloneElement(item.icon, {
                            style: { width: '18px', height: '18px', strokeWidth: isCollapsed ? 2 : 2.5 }
                        })
                    }))}
                    onSelect={handleMenuSelect}
                    style={{
                        background: '#1E293B',
                        marginTop: '10px',
                        border: 'none',
                        flex: 1
                    }}
                />

                {/* Language Selector */}
                <div style={{
                    padding: '16px',
                    borderTop: '1px solid #334155',
                    borderBottom: '1px solid #334155',
                    flexShrink: 0
                }}>
                    {!isCollapsed ? (
                        <>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                color: '#94A3B8',
                                marginBottom: '8px',
                                fontSize: '12px',
                                fontWeight: '500'
                            }}>
                                <Languages size={14} />
                                {t('language')}
                            </div>
                            <div style={{ display: 'flex', gap: '4px' }}>
                                {languageOptions.map((lang) => (
                                    <button
                                        key={lang.code}
                                        onClick={() => changeLanguage(lang.code)}
                                        style={{
                                            flex: 1,
                                            padding: '6px 8px',
                                            border: 'none',
                                            borderRadius: '6px',
                                            background: currentLanguage === lang.code
                                                ? '#3B82F6'
                                                : 'transparent',
                                            color: currentLanguage === lang.code
                                                ? 'white'
                                                : '#94A3B8',
                                            cursor: 'pointer',
                                            fontSize: '16px',
                                            transition: 'all 0.2s ease',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '4px'
                                        }}
                                        title={lang.label}
                                    >
                                        <span>{lang.flag}</span>
                                        <span style={{ fontSize: '11px', fontWeight: '500' }}>
                                            {lang.code.toUpperCase()}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        // ✅ Mode réduit : montrer seulement la langue sélectionnée
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            color: '#94A3B8',
                            fontSize: '12px',
                            fontWeight: '500'
                        }}>
                            {languageOptions
                                .filter(lang => lang.code === currentLanguage)
                                .map(lang => (
                                    <button
                                        key={lang.code}
                                        onClick={() => changeLanguage(lang.code)}
                                        style={{
                                            padding: '6px 8px',
                                            border: 'none',
                                            borderRadius: '6px',
                                            background: '#3B82F6',
                                            color: 'white',
                                            cursor: 'pointer',
                                            fontSize: '16px',
                                            transition: 'all 0.2s ease'
                                        }}
                                        title={lang.label}
                                    >
                                        {lang.flag}
                                    </button>
                                ))
                            }
                        </div>
                    )}
                </div>

                {/* Logout Button */}
                <div style={{
                    padding: '16px',
                    borderTop: '1px solid #334155',
                    flexShrink: 0
                }}>
                    <button
                        onClick={() => handleMenuSelect({ key: 'logout' })}
                        style={{
                            width: '100%',
                            padding: '10px 16px',
                            background: 'transparent',
                            border: '1px solid #dc2626',
                            borderRadius: '8px',
                            color: '#dc2626',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            transition: 'all 0.2s ease',
                            fontWeight: '500'
                        }}
                        onMouseEnter={(e) => {
                            e.target.style.background = '#dc2626';
                            e.target.style.color = 'white';
                        }}
                        onMouseLeave={(e) => {
                            e.target.style.background = 'transparent';
                            e.target.style.color = '#dc2626';
                        }}
                    >
                        <LogOut size={16} />
                        {!isCollapsed && t('logout')}
                    </button>
                </div>
            </div>

            {/* Collapse button */}
            <div style={{
                padding: '16px',
                textAlign: 'center',
                borderTop: '1px solid #334155',
                background: '#1E293B',
                flexShrink: 0
            }}>
                <button
                    onClick={toggleCollapsed}
                    style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'white',
                        cursor: 'pointer',
                        padding: '8px',
                        borderRadius: '6px',
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'background-color 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.target.style.background = '#334155'}
                    onMouseLeave={(e) => e.target.style.background = 'transparent'}
                >
                    {isCollapsed ? (
                        <MenuUnfoldOutlined style={{ fontSize: '16px' }} />
                    ) : (
                        <MenuFoldOutlined style={{ fontSize: '16px' }} />
                    )}
                </button>
            </div>
        </div>
    );

    return (
        <Layout style={{ minHeight: '100vh' }}>
            {/* Desktop Sidebar */}
            {!isMobile && (
                <Sider
                    collapsible
                    collapsed={collapsed}
                    trigger={null}
                    width={250}
                    theme="dark"
                    style={{
                        background: '#1E293B',
                        position: 'fixed',
                        height: '100vh',
                        zIndex: 1000,
                        left: 0,
                        top: 0,
                        overflow: 'hidden'
                    }}
                >
                    {sidebarContent(collapsed)}
                </Sider>
            )}

            {/* Mobile Sidebar Drawer */}
            {isMobile && (
                <Drawer
                    placement="left"
                    closable={false}
                    onClose={() => setMobileSidebarVisible(false)}
                    open={mobileSidebarVisible}
                    styles={{
                        body: {
                            padding: 0,
                            overflow: 'hidden'
                        }
                    }}
                    width={250}
                    style={{ zIndex: 1001 }}
                >
                    <div style={{
                        background: '#1E293B',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column'
                    }}>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            padding: '16px',
                            flexShrink: 0
                        }}>
                            <Button
                                type="text"
                                icon={<CloseOutlined style={{ color: 'white' }} />}
                                onClick={() => setMobileSidebarVisible(false)}
                            />
                        </div>
                        {sidebarContent(false)}
                    </div>
                </Drawer>
            )}

            {/* Mobile menu toggle button */}
            {isMobile && !mobileSidebarVisible && (
                <Button
                    type="primary"
                    icon={<MenuUnfoldOutlined />}
                    onClick={() => setMobileSidebarVisible(true)}
                    style={{
                        position: 'fixed',
                        top: 16,
                        left: 16,
                        zIndex: 999
                    }}
                />
            )}

            <Content style={{
                marginLeft: isMobile ? 0 : (collapsed ? 80 : 250),
                transition: 'all 0.2s',
                minHeight: '100vh',
                background: '#F8FAFC',
                overflow: location.pathname === '/vente' ? 'hidden' : 'auto'
            }}>
                <div style={{
                    background: 'white',
                    borderRadius: location.pathname === '/vente' ? '0' : '12px',
                    padding: location.pathname === '/vente' ? '0' : '24px',
                    height: location.pathname === '/vente' ? 'calc(100vh)' : 'auto',
                    minHeight: location.pathname === '/vente' ? '100vh' : 'calc(100vh - 48px)',
                    boxShadow: location.pathname === '/vente' ? 'none' : '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
                    overflow: location.pathname === '/vente' ? 'hidden' : 'visible'
                }}>
                    <Outlet />
                </div>
            </Content>
        </Layout>
    );
};

export default SidebarLayout;