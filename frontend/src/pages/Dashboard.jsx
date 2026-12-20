import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import GLOBAL_API_BASE from "../utils/api";
import {
  ShoppingCart, TrendingUp, Package, AlertTriangle,
  DollarSign, Users, Clock, Star, PieChart, Calendar,
  RefreshCw, Activity, Target, Award,
  ArrowUpRight, ArrowDownRight, Filter, Search, Bell, Settings,
  Globe
} from 'lucide-react';

const API_BASE = GLOBAL_API_BASE + '/api/dashboard';

export default function Dashboard() {
  const { t, i18n } = useTranslation();

  const savedUser = localStorage.getItem('user');
  const user = savedUser ? JSON.parse(savedUser) : null;
  const hideBenefit = user && user.role !== 'admin' && !!user.hide_benefit;
  const [data, setData] = useState({
    zeroStock: [],
    lowStock: [],
    todaySales: [],
    todayStats: {},
    todayTopProducts: [],
    stockOverview: {},
    weeklySales: [],
    yesterdayComparison: [],
    weeklyTopProducts: [],
    todayProfitTotal: {}
  });
  const [loadingStates, setLoadingStates] = useState({
    zeroStock: true,
    lowStock: true,
    todaySales: true,
    todayStats: true,
    todayTopProducts: true,
    stockOverview: true,
    weeklySales: true,
    yesterdayComparison: true,
    weeklyTopProducts: true,
    todayProfitTotal: true
  });
  const [errors, setErrors] = useState({});
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [overallLoading, setOverallLoading] = useState(true);

  const toggleLanguage = () => {
    const newLang = i18n.language === 'fr' ? 'en' : 'fr';
    i18n.changeLanguage(newLang);
  };

  // Individual data fetcher
  const fetchData = async (endpoint, dataKey) => {
    try {
      setLoadingStates(prev => ({ ...prev, [dataKey]: true }));
      setErrors(prev => ({ ...prev, [dataKey]: null }));

      const response = await fetch(`${API_BASE}${endpoint}`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

      const result = await response.json();

      setData(prev => ({ ...prev, [dataKey]: result }));
      setLoadingStates(prev => ({ ...prev, [dataKey]: false }));

    } catch (error) {
      console.error(`Error loading ${dataKey}:`, error);
      setErrors(prev => ({ ...prev, [dataKey]: t('loadError') }));
      setLoadingStates(prev => ({ ...prev, [dataKey]: false }));
    }
  };

  // Load all data in parallel but show individually
  const loadAllData = async () => {
    setOverallLoading(true);

    const endpoints = [
      { endpoint: '/alerts/zero', key: 'zeroStock' },
      { endpoint: '/alerts/low', key: 'lowStock' },
      { endpoint: '/today/sales', key: 'todaySales' },
      { endpoint: '/today/stats', key: 'todayStats' },
      { endpoint: '/today/top-products', key: 'todayTopProducts' },
      { endpoint: '/stock/overview', key: 'stockOverview' },
      { endpoint: '/weekly/sales', key: 'weeklySales' },
      { endpoint: '/comparison/yesterday', key: 'yesterdayComparison' },
      { endpoint: '/weekly/top-products', key: 'weeklyTopProducts' },
      { endpoint: '/today/profit/total', key: 'todayProfitTotal' }
    ];

    // Start all requests in parallel
    const promises = endpoints.map(({ endpoint, key }) => fetchData(endpoint, key));

    // Wait for all to complete, but they'll update individually
    await Promise.allSettled(promises);

    setLastUpdate(new Date());
    setOverallLoading(false);
  };

  // Load critical data first, then the rest
  const loadCriticalDataFirst = async () => {
    setOverallLoading(true);

    // Critical data (shown first)
    const criticalEndpoints = [
      { endpoint: '/today/stats', key: 'todayStats' },
      { endpoint: '/alerts/zero', key: 'zeroStock' },
      { endpoint: '/alerts/low', key: 'lowStock' }
    ];

    // Secondary data
    const secondaryEndpoints = [
      { endpoint: '/today/sales', key: 'todaySales' },
      { endpoint: '/today/top-products', key: 'todayTopProducts' },
      { endpoint: '/stock/overview', key: 'stockOverview' },
      { endpoint: '/today/profit/total', key: 'todayProfitTotal' }
    ];

    // Background data (less important)
    const backgroundEndpoints = [
      { endpoint: '/weekly/sales', key: 'weeklySales' },
      { endpoint: '/comparison/yesterday', key: 'yesterdayComparison' },
      { endpoint: '/weekly/top-products', key: 'weeklyTopProducts' }
    ];

    // Load critical data first
    await Promise.allSettled(
      criticalEndpoints.map(({ endpoint, key }) => fetchData(endpoint, key))
    );

    // Then load secondary data
    secondaryEndpoints.forEach(({ endpoint, key }) => fetchData(endpoint, key));

    // Then load background data
    backgroundEndpoints.forEach(({ endpoint, key }) => fetchData(endpoint, key));

    setLastUpdate(new Date());
    setOverallLoading(false);
  };

  useEffect(() => {
    loadCriticalDataFirst();
    const interval = setInterval(loadCriticalDataFirst, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const getTodayVsYesterday = () => {
    const today = data.yesterdayComparison.find(d => d.period === 'today');
    const yesterday = data.yesterdayComparison.find(d => d.period === 'yesterday');

    if (!today || !yesterday) return { revenueChange: 0, salesChange: 0 };

    const revenueChange = yesterday.revenue > 0
      ? ((today.revenue - yesterday.revenue) / yesterday.revenue * 100)
      : 0;
    const salesChange = yesterday.sales_count > 0
      ? ((today.sales_count - yesterday.sales_count) / yesterday.sales_count * 100)
      : 0;

    return { revenueChange, salesChange };
  };

  const comparison = getTodayVsYesterday();

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(i18n.language === 'fr' ? 'fr-FR' : 'en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'short'
    });
  };

  // Loading component for individual sections
  const LoadingSkeleton = ({ type = 'card', lines = 3 }) => {
    if (type === 'card') {
      return (
        <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border animate-pulse">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="h-4 bg-gray-200 rounded w-1/3 mb-4"></div>
              <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-2/3"></div>
            </div>
            <div className="w-12 h-12 bg-gray-200 rounded-2xl"></div>
          </div>
        </div>
      );
    }

    if (type === 'list') {
      return (
        <div className="space-y-3">
          {Array.from({ length: lines }).map((_, index) => (
            <div key={index} className="flex justify-between items-center p-4 bg-gray-100 rounded-xl animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                <div className="space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-24"></div>
                  <div className="h-3 bg-gray-200 rounded w-16"></div>
                </div>
              </div>
              <div className="w-12 h-6 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      );
    }

    if (type === 'alert') {
      return (
        <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border animate-pulse">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gray-200 rounded-xl"></div>
              <div className="space-y-2">
                <div className="h-5 bg-gray-200 rounded w-32"></div>
                <div className="h-3 bg-gray-200 rounded w-24"></div>
              </div>
            </div>
            <div className="w-12 h-8 bg-gray-200 rounded-full"></div>
          </div>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex justify-between items-center p-4 bg-gray-100 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                  <div className="space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-20"></div>
                    <div className="h-3 bg-gray-200 rounded w-16"></div>
                  </div>
                </div>
                <div className="w-8 h-6 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      );
    }
  };

  const StatCard = ({ title, value, subtitle, icon: Icon, gradient, trend, trendValue, highlight, loading }) => {
    if (loading) {
      return <LoadingSkeleton type="card" />;
    }

    return (
      <div className={`relative p-6 rounded-2xl shadow-lg border backdrop-blur-sm transition-all duration-300 hover:scale-105 hover:shadow-xl group overflow-hidden ${highlight ? 'bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 text-white' : 'bg-white/80'
        }`}>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className={`text-sm font-semibold mb-2 ${highlight ? 'text-white/80' : 'text-gray-600'}`}>
                {title}
              </p>
              <p className={`text-3xl font-bold mb-1 ${highlight ? 'text-white' : gradient}`}>
                {value}
              </p>
              {subtitle && (
                <p className={`text-sm ${highlight ? 'text-white/70' : 'text-gray-500'}`}>
                  {subtitle}
                </p>
              )}
              {trend && (
                <div className={`flex items-center mt-3 px-3 py-1 rounded-full text-sm font-medium ${trendValue >= 0
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-red-100 text-red-700'
                  }`}>
                  {trendValue >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                  <span className="ml-1">{t('vsYesterday', { value: Math.abs(trendValue).toFixed(1) })}</span>
                </div>
              )}
            </div>
            <div className={`p-4 rounded-2xl ${highlight
              ? 'bg-white/20 backdrop-blur-sm'
              : gradient.replace('text-', 'bg-').replace('600', '100')
              }`}>
              <Icon className={highlight ? 'text-white' : gradient} size={28} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  const AlertCard = ({ title, items, icon: Icon, colorScheme, type, loading }) => {
    if (loading) {
      return <LoadingSkeleton type="alert" />;
    }

    return (
      <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border hover:shadow-xl transition-all duration-300">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl ${colorScheme.bg}`}>
              <Icon className={colorScheme.text} size={24} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-800">{title}</h2>
              <p className="text-sm text-gray-600">
                {items.length} {t('products')}
              </p>
            </div>
          </div>
          <div className={`px-4 py-2 rounded-full ${colorScheme.badge} font-bold text-sm`}>
            {items.length}
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto">
          {items.length === 0 ? (
            <div className="text-center py-8">
              <div className={`w-16 h-16 mx-auto mb-4 rounded-full ${colorScheme.bg} flex items-center justify-center`}>
                <Icon className={colorScheme.text} size={32} />
              </div>
              <p className="text-gray-500 font-medium">{t('noProducts', { type })}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.slice(0, 6).map((product, index) => (
                <div key={product.produit_id}
                  className={`flex justify-between items-center p-4 rounded-xl ${colorScheme.itemBg} hover:scale-[1.02] transition-all duration-200`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full ${colorScheme.bg} flex items-center justify-center font-bold text-sm ${colorScheme.text}`}>
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-800">{product.name}</p>
                      <p className="text-xs text-gray-500">{product.reference}</p>
                    </div>
                  </div>
                  <div className={`px-3 py-2 rounded-lg ${colorScheme.badge} font-bold`}>
                    {product.qty}
                  </div>
                </div>
              ))}
              {items.length > 6 && (
                <div className="text-center pt-4">
                  <button className={`px-4 py-2 rounded-lg ${colorScheme.bg} ${colorScheme.text} font-medium hover:opacity-80 transition-opacity`}>
                    {t('viewMore', { count: items.length - 6 })}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const SalesList = ({ sales, loading }) => {
    if (loading) {
      return <LoadingSkeleton type="list" lines={5} />;
    }

    return (
      <div className="max-h-96 overflow-y-auto">
        {sales.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-20 h-20 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center">
              <ShoppingCart size={40} className="text-blue-600" />
            </div>
            <p className="text-gray-500 font-medium">{t('noSalesToday')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sales.slice(0, 10).map((sale, index) => (
              <div key={sale.id}
                className="flex justify-between items-center p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl hover:from-blue-100 hover:to-indigo-100 transition-all duration-200 hover:scale-[1.02]">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl flex items-center justify-center text-white font-bold">
                    #{sale.id}
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <span className="font-semibold text-gray-800">
                        {new Date(sale.date_vente).toLocaleTimeString(i18n.language === 'fr' ? 'fr-FR' : 'en-US')}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${sale.payment_type === 'cash'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-blue-100 text-blue-700'
                        }`}>
                        {sale.payment_type === 'cash' ? t('cash') : t('credit')}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{sale.items_count} {t('articles')}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-xl text-emerald-600">{Number(sale.prix_total || 0).toFixed(2)} DA</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const TopProductsList = ({ products, loading, title, subtitle }) => {
    if (loading) {
      return <LoadingSkeleton type="list" lines={5} />;
    }

    return (
      <div className="space-y-4">
        {products.length === 0 ? (
          <div className="text-center py-8">
            <Star size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500">{t('noSales')}</p>
          </div>
        ) : (
          products.slice(0, 5).map((product, index) => (
            <div key={index}
              className="flex items-center justify-between p-3 bg-gradient-to-r from-yellow-50 to-orange-50 rounded-xl hover:from-yellow-100 hover:to-orange-100 transition-all duration-200">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${index === 0 ? 'bg-gradient-to-r from-yellow-400 to-orange-400 text-white' :
                  index === 1 ? 'bg-gradient-to-r from-gray-300 to-gray-400 text-white' :
                    index === 2 ? 'bg-gradient-to-r from-orange-400 to-red-400 text-white' :
                      'bg-gradient-to-r from-blue-400 to-indigo-400 text-white'
                  }`}>
                  {index + 1}
                </div>
                <div>
                  <p className="font-semibold text-gray-800 text-sm">{product.nom}</p>
                  <p className="text-xs text-gray-500">{product.reference}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold text-gray-800">{product.total_sold}</p>
                <p className="text-xs text-emerald-600 font-semibold">{Number(product.revenue || 0).toFixed(0)} DA</p>
              </div>
            </div>
          ))
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header */}
      <header className="relative bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white shadow-2xl overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-transparent to-white/10 animate-pulse"></div>
        </div>

        <div className="relative container mx-auto p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="relative">
                <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                  <Activity size={36} className="text-white" />
                </div>
                <div className="absolute -top-1 -right-1 w-6 h-6 bg-emerald-400 rounded-full flex items-center justify-center">
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                </div>
              </div>
              <div>
                <h1 className="text-4xl font-bold mb-2">
                  {t('dashboard')}
                </h1>
                <p className="text-indigo-100 text-lg">
                  {t('storeOverview')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden md:block text-sm text-indigo-100 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-xl">
                <Clock size={16} className="inline mr-2" />
                {t('lastUpdate')}: {lastUpdate.toLocaleTimeString(i18n.language === 'fr' ? 'fr-FR' : 'en-US')}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={toggleLanguage}
                  className="bg-white/10 backdrop-blur-sm text-white px-4 py-3 rounded-xl hover:bg-white/20 flex items-center gap-2 font-semibold transition-all duration-200"
                >
                  <Globe size={18} />
                  {i18n.language.toUpperCase()}
                </button>

                <button
                  onClick={loadCriticalDataFirst}
                  disabled={overallLoading}
                  className="bg-white text-indigo-600 px-6 py-3 rounded-xl hover:bg-indigo-50 flex items-center gap-2 font-semibold transition-all duration-200 disabled:opacity-50 hover:scale-105"
                >
                  <RefreshCw className={overallLoading ? 'animate-spin' : ''} size={18} />
                  {t('refresh')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6">
        {/* Display individual errors */}
        {Object.entries(errors).map(([key, error]) => error && (
          <div key={key} className="bg-gradient-to-r from-red-500 to-pink-500 text-white border-0 rounded-2xl p-4 mb-4 flex items-center gap-3 shadow-lg">
            <AlertTriangle size={20} />
            <span className="font-semibold text-sm">{error} ({key})</span>
          </div>
        ))}

        {/* KPI Cards - Show immediately as they load */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <StatCard
            title={t('todaySales')}
            value={data.todayStats.items_sold || 0}
            subtitle={`${data.todayStats.total_sales || 0} ${t('transactions')}`}
            icon={ShoppingCart}
            gradient="text-blue-600"
            trend={!loadingStates.yesterdayComparison}
            trendValue={comparison.salesChange}
            highlight={false}
            loading={loadingStates.todayStats}
          />
          <StatCard
            title={t('revenue')}
            value={`${Number(data.todayStats.total_revenue || 0).toFixed(0)} DA`}
            subtitle={t('today')}
            icon={DollarSign}
            gradient="text-emerald-600"
            trend={!loadingStates.yesterdayComparison}
            trendValue={comparison.revenueChange}
            highlight={true}
            loading={loadingStates.todayStats}
          />
          {!hideBenefit && (
            <StatCard
              title={t('todayProfit')}
              value={`${Number(data.todayProfitTotal.total_profit || 0).toFixed(0)} DA`}
              subtitle={`${Number(data.todayProfitTotal.profit_margin || 0).toFixed(1)}% ${t('margin')}`}
              icon={TrendingUp}
              gradient="text-green-600"
              highlight={false}
              loading={loadingStates.todayProfitTotal}
            />
          )}
          <StatCard
            title={t('productsInStock')}
            value={data.stockOverview.total_products || 0}
            subtitle={`${data.stockOverview.total_stock_qty || 0} ${t('units')}`}
            icon={Package}
            gradient="text-indigo-600"
            loading={loadingStates.stockOverview}
          />
        </div>

        {/* Stock Alerts - Show immediately */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
          <AlertCard
            title={t('outOfStock')}
            items={data.zeroStock}
            icon={AlertTriangle}
            type="produit en rupture"
            colorScheme={{
              bg: 'bg-red-100',
              text: 'text-red-600',
              badge: 'bg-red-200 text-red-800',
              itemBg: 'bg-red-50'
            }}
            loading={loadingStates.zeroStock}
          />
          <AlertCard
            title={t('lowStock')}
            items={data.lowStock}
            icon={Package}
            type="stock faible"
            colorScheme={{
              bg: 'bg-amber-100',
              text: 'text-amber-600',
              badge: 'bg-amber-200 text-amber-800',
              itemBg: 'bg-amber-50'
            }}
            loading={loadingStates.lowStock}
          />
        </div>

        {/* Sales Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
          {/* Today's Sales */}
          <div className="lg:col-span-2 bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border hover:shadow-xl transition-all duration-300">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-blue-100 rounded-xl">
                  <ShoppingCart className="text-blue-600" size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">{t('todaysSales')}</h2>
                  <p className="text-gray-600">{data.todaySales.length} {t('salesMade')}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                  <Filter size={16} />
                </button>
                <button className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                  <Search size={16} />
                </button>
              </div>
            </div>

            <SalesList sales={data.todaySales} loading={loadingStates.todaySales} />
          </div>

          {/* Top Products */}
          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border hover:shadow-xl transition-all duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-yellow-100 rounded-xl">
                <Award className="text-yellow-600" size={24} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-800">{t('topSellers')}</h2>
                <p className="text-gray-600">{t('today')}</p>
              </div>
            </div>

            <TopProductsList
              products={data.todayTopProducts}
              loading={loadingStates.todayTopProducts}
              title={t('topSellers')}
              subtitle={t('today')}
            />
          </div>
        </div>

        {/* Analytics - These can load later */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
          {/* Weekly Sales */}
          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border hover:shadow-xl transition-all duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-indigo-100 rounded-xl">
                <Calendar className="text-indigo-600" size={24} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-800">{t('weeklySales')}</h2>
                <p className="text-gray-600">{t('weekTrend')}</p>
              </div>
            </div>

            {loadingStates.weeklySales ? (
              <LoadingSkeleton type="list" lines={5} />
            ) : data.weeklySales.length === 0 ? (
              <div className="text-center py-8">
                <Calendar size={48} className="mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500">{t('noData')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {data.weeklySales.map((day, index) => (
                  <div key={day.sale_date}
                    className="flex justify-between items-center p-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl hover:from-indigo-100 hover:to-purple-100 transition-all duration-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-800">
                          {formatDate(day.sale_date)}
                        </p>
                        <p className="text-sm text-gray-600">{day.sales_count} {t('sales')}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-xl text-emerald-600">{Number(day.revenue || 0).toFixed(2)} DA</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Weekly Top Products */}
          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-lg border hover:shadow-xl transition-all duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-purple-100 rounded-xl">
                <PieChart className="text-purple-600" size={24} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-800">{t('popular')}</h2>
                <p className="text-gray-600">{t('thisWeek')}</p>
              </div>
            </div>

            {loadingStates.weeklyTopProducts ? (
              <LoadingSkeleton type="list" lines={5} />
            ) : data.weeklyTopProducts.length === 0 ? (
              <div className="text-center py-8">
                <PieChart size={48} className="mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500">{t('noData')}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {data.weeklyTopProducts.map((product, index) => (
                  <div key={index}
                    className="flex items-center justify-between p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl hover:from-purple-100 hover:to-pink-100 transition-all duration-200">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center text-white font-bold">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-800">{product.nom}</p>
                        <p className="text-sm text-gray-600">{product.category_name}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-800">{product.total_sold} {t('sold')}</p>
                      <p className="text-sm text-emerald-600 font-semibold">{Number(product.revenue || 0).toFixed(0)} DA</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Payment Summary - Show immediately */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="bg-gradient-to-br from-emerald-500 to-green-600 p-6 rounded-2xl shadow-xl text-white hover:scale-105 transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-100 font-semibold mb-2">{t('cashPayments')}</p>
                <p className="text-3xl font-bold">
                  {Number(data.todayStats.cash_sales || 0).toFixed(0)} DA
                </p>
              </div>
              <div className="p-4 bg-white/20 backdrop-blur-sm rounded-xl">
                <DollarSign size={28} />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-6 rounded-2xl shadow-xl text-white hover:scale-105 transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 font-semibold mb-2">{t('creditPayments')}</p>
                <p className="text-3xl font-bold">
                  {Number(data.todayStats.credit_sales || 0).toFixed(0)} DA
                </p>
              </div>
              <div className="p-4 bg-white/20 backdrop-blur-sm rounded-xl">
                <Users size={28} />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-pink-600 p-6 rounded-2xl shadow-xl text-white hover:scale-105 transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 font-semibold mb-2">{t('avgStockPerProduct')}</p>
                <p className="text-3xl font-bold">
                  {Number(data.stockOverview.avg_stock_per_product || 0).toFixed(1)}
                </p>
              </div>
              <div className="p-4 bg-white/20 backdrop-blur-sm rounded-xl">
                <Package size={28} />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}