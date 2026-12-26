import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { 
    DollarSign, 
    BarChart3, 
    TrendingUp, 
    Box, 
    Package, 
    Tag, 
    AlertCircle, 
    ShoppingBag,
    CreditCard,
    ArrowUpRight,
    ArrowDownRight,
    Zap,
    Target,
    Activity,
    Layers,
    Timer
} from 'lucide-react';
import API_BASE from "../utils/api";

// Register Chart.js
ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler);

const Statistiques = () => {
    const { t } = useTranslation();
    const [stats, setStats] = useState({
        cards: {
            finance: { income: 0, expense: 0, net_cash: 0, operating_expenses: 0 },
            sales: { billed: 0, profit: 0, count: 0, items: 0, margin: 0, net_result: 0 },
            inventory: { products: 0, stock: 0, alerts: 0 }
        },
        top_products: [],
        unsold_products: [],
        sales_evolution: [],
        transactions_evolution: [],
        sales_by_category: []
    });
    
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('month'); // day, month, year, custom
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [customStartDate, setCustomStartDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        return d.toISOString().split('T')[0];
    });
    const [customEndDate, setCustomEndDate] = useState(new Date().toISOString().split('T')[0]);
    const abortControllerRef = useRef(null);

    const formatNumber = (num) => new Intl.NumberFormat('fr-FR').format(num || 0);

    const dynamicTextSize = (val, baseClass = "text-xl") => {
        const len = String(val).length;
        if (len > 18) return "text-sm";
        if (len > 15) return "text-base";
        if (len > 12) return "text-lg";
        return baseClass;
    };

    const fetchData = async () => {
        if (abortControllerRef.current) abortControllerRef.current.abort();
        abortControllerRef.current = new AbortController();
        setLoading(true);

        try {
            let start, end;
            const now = new Date();
            
            if (activeTab === 'day') {
                start = selectedDate;
                end = selectedDate;
            } else if (activeTab === 'month') {
                const firstDay = new Date(selectedYear, selectedMonth - 1, 1);
                const lastDay = new Date(selectedYear, selectedMonth, 0);
                start = firstDay.toISOString().split('T')[0];
                end = lastDay.toISOString().split('T')[0];
            } else if (activeTab === 'year') {
                start = `${selectedYear}-01-01`;
                end = `${selectedYear}-12-31`;
            } else if (activeTab === 'custom') {
                start = customStartDate;
                end = customEndDate;
            } else {
                start = new Date(now.setDate(now.getDate() - 30)).toISOString().split('T')[0];
                end = new Date().toISOString().split('T')[0];
            }

            let url = `${API_BASE}/api/statistics/all?startDate=${start}&endDate=${end}`;
            
            if (activeTab === 'year') {
                url = `${API_BASE}/api/statistics/summary/yearly?year=${selectedYear}`;
            } else if (activeTab === 'month') {
                url = `${API_BASE}/api/statistics/summary/monthly?year=${selectedYear}&month=${selectedMonth}`;
            }

            const response = await fetch(url, { signal: abortControllerRef.current.signal });
            if (response.ok) {
                const data = await response.json();
                
                if (activeTab === 'year' || activeTab === 'month') {
                    const evolution = data.map(item => ({
                        date: activeTab === 'year' ? t(`months.${item.month}`) : (item.date ? item.date.split('T')[0] : ''),
                        revenue: Number(item.revenue || 0),
                        profit: Number(item.profit || 0),
                        income: Number(item.income || 0),
                        expense: Number(item.expense || 0),
                        expense_achat: Number(item.expense_achat || 0),
                        expense_charge_achat: Number(item.expense_charge_achat || 0),
                        expense_others: Number(item.expense_others || 0)
                    }));

                    const totals = data.reduce((acc, curr) => ({
                        income: acc.income + Number(curr.income || 0),
                        expense: acc.expense + Number(curr.expense || 0),
                        expense_achat: acc.expense_achat + Number(curr.expense_achat || 0),
                        expense_charge_achat: acc.expense_charge_achat + Number(curr.expense_charge_achat || 0),
                        expense_others: acc.expense_others + Number(curr.expense_others || 0),
                        revenue: acc.revenue + Number(curr.revenue || 0),
                        profit: acc.profit + Number(curr.profit || 0)
                    }), { income: 0, expense: 0, expense_achat: 0, expense_charge_achat: 0, expense_others: 0, revenue: 0, profit: 0 });

                    const cardsResp = await fetch(`${API_BASE}/api/statistics/cards?startDate=${start}&endDate=${end}`);
                    const cardsData = await cardsResp.json();

                    setStats(prev => ({
                        ...prev,
                        cards: {
                            ...cardsData,
                            finance: { 
                                income: totals.income || 0, 
                                expense: totals.expense || 0,
                                expense_achat: totals.expense_achat || 0,
                                expense_charge_achat: totals.expense_charge_achat || 0,
                                expense_others: totals.expense_others || 0,
                                net_cash: (totals.income || 0) - (totals.expense || 0),
                                operating_expenses: (totals.expense_charge_achat || 0) + (totals.expense_others || 0)
                            },
                            sales: {
                                ...cardsData.sales,
                                billed: totals.revenue || 0,
                                profit: totals.profit || 0,
                                margin: totals.revenue > 0 ? Number(((totals.profit / totals.revenue) * 100).toFixed(1)) : 0,
                                net_result: (totals.profit || 0) - ((totals.expense_charge_achat || 0) + (totals.expense_others || 0))
                            }
                        },
                        sales_evolution: evolution,
                        transactions_evolution: evolution
                    }));
                } else {
                    setStats(data);
                }
            }
        } catch (err) {
            if (err.name !== 'AbortError') setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        return () => abortControllerRef.current?.abort();
    }, [selectedYear, selectedMonth, selectedDate, customStartDate, customEndDate, activeTab]);

    const GlassCard = ({ children, className = "" }) => (
        <div className={`bg-white/80 backdrop-blur-md border border-white/20 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl ${className}`}>
            {children}
        </div>
    );

    const PremiumStat = ({ title, value, detail, icon, gradient, loading }) => {
        const valStr = String(value);
        const isLong = valStr.length > 12;
        const isVeryLong = valStr.length > 18;
        
        return (
            <GlassCard className="p-6 relative overflow-hidden group min-h-[160px] flex flex-col justify-between">
                <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${gradient} opacity-5 -mr-16 -mt-16 rounded-full group-hover:scale-110 transition-transform`}></div>
                <div className="flex items-start justify-between relative z-10 w-full">
                    <div className="flex-1 min-w-0 pr-2">
                        <p className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 truncate">{title}</p>
                        {loading ? (
                            <div className="h-10 w-32 bg-gray-100 animate-pulse rounded-lg mt-2"></div>
                        ) : (
                            <h3 className={`font-black text-gray-900 leading-tight break-all ${
                                isVeryLong ? 'text-lg' : isLong ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl lg:text-4xl'
                            }`}>
                                {value}
                            </h3>
                        )}
                    </div>
                    <div className={`p-2.5 md:p-3 rounded-xl bg-gradient-to-br ${gradient} text-white shadow-lg shadow-current/20 shrink-0`}>
                        {React.cloneElement(icon, { size: 18 })}
                    </div>
                </div>
                <div className="relative z-10 mt-4 pt-3 border-t border-gray-50">
                    <div className="text-[10px] md:text-xs font-medium text-gray-500 flex items-center">
                        {detail}
                    </div>
                </div>
            </GlassCard>
        );
    };

    const chartData = useMemo(() => ({
        sales: {
            labels: stats?.sales_evolution?.map(item => item.date) || [],
            datasets: [
                { 
                    label: 'Revenu Facturé', 
                    data: stats?.sales_evolution?.map(item => item.revenue) || [], 
                    borderColor: '#6366f1', 
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4,
                    pointHoverRadius: 6
                },
                { 
                    label: 'Bénéfice Net', 
                    data: stats?.sales_evolution?.map(item => item.profit) || [], 
                    borderColor: '#10b981', 
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        finance: {
            labels: stats?.transactions_evolution?.map(item => item.date) || [],
            datasets: [
                { label: 'Entrées (DA)', data: stats?.transactions_evolution?.map(item => item.income) || [], backgroundColor: '#10b981', borderRadius: 8 },
                { label: 'Sorties (DA)', data: stats?.transactions_evolution?.map(item => item.expense) || [], backgroundColor: '#ef4444', borderRadius: 8 }
            ]
        }
    }), [stats]);

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20, font: { weight: 'bold' } } },
            tooltip: { backgroundColor: '#1e293b', padding: 12, borderRadius: 12, titleFont: { size: 14 }, bodyFont: { size: 13 } }
        },
        scales: {
            y: { grid: { borderDash: [5, 5], color: '#f1f5f9' }, ticks: { font: { weight: 'bold' }, color: '#94a3b8' } },
            x: { grid: { display: false }, ticks: { font: { weight: 'bold' }, color: '#94a3b8' } }
        }
    };

    return (
        <div className="p-6 md:p-8 bg-[#f8fafc] min-h-screen">
            {/* Header Pro */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-12 gap-6">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight flex items-center">
                        <Activity className="mr-4 text-indigo-600" size={32} />
                        Analytics Center
                    </h1>
                    <p className="text-slate-500 font-medium text-base md:text-lg mt-1">Real-time Financial & Sales Intelligence</p>
                </div>
                
                <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto">
                    {/* Drill-down Selectors */}
                    {(activeTab === 'day' || activeTab === 'month' || activeTab === 'year' || activeTab === 'custom') && (
                        <div className="flex gap-2 bg-white p-1.5 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 items-center">
                            {activeTab === 'day' ? (
                                <input 
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                    className="bg-transparent border-none text-sm font-bold text-slate-600 focus:ring-0 cursor-pointer px-2"
                                />
                            ) : activeTab === 'custom' ? (
                                <div className="flex items-center gap-2 px-2">
                                    <input 
                                        type="date"
                                        value={customStartDate}
                                        onChange={(e) => setCustomStartDate(e.target.value)}
                                        className="bg-transparent border-none text-xs md:text-sm font-bold text-slate-600 focus:ring-0 cursor-pointer"
                                    />
                                    <span className="text-slate-300 font-black">→</span>
                                    <input 
                                        type="date"
                                        value={customEndDate}
                                        onChange={(e) => setCustomEndDate(e.target.value)}
                                        className="bg-transparent border-none text-xs md:text-sm font-bold text-slate-600 focus:ring-0 cursor-pointer"
                                    />
                                </div>
                            ) : (
                                <>
                                    <select 
                                        value={selectedYear} 
                                        onChange={(e) => setSelectedYear(Number(e.target.value))}
                                        className="bg-transparent border-none text-sm font-bold text-slate-600 focus:ring-0 cursor-pointer px-2"
                                    >
                                        {[2026, 2027, 2028, 2029, 2030].map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                    
                                    {activeTab === 'month' && (
                                        <select 
                                            value={selectedMonth} 
                                            onChange={(e) => setSelectedMonth(Number(e.target.value))}
                                            className="bg-transparent border-none text-sm font-bold text-slate-600 focus:ring-0 cursor-pointer px-2 border-l border-slate-100"
                                        >
                                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                                <option key={m} value={m}>{t(`months.${m}`)}</option>
                                            ))}
                                        </select>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    <div className="flex bg-white p-1.5 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-x-auto">
                        {['day', 'month', 'year', 'custom'].map(tab => (
                            <button 
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-4 md:px-6 py-2 rounded-xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${activeTab === tab ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-50'}`}
                            >
                                {tab.toUpperCase()}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* KPI Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8 mb-12">
                <PremiumStat 
                    title="Trésorerie Net" 
                    value={`${formatNumber(stats?.cards?.finance?.net_cash)} DA`}
                    detail={
                        <div className="flex flex-col gap-1 w-full">
                            <div className="flex justify-between items-center text-[10px] font-bold">
                                <span className="text-emerald-600 flex items-center"><ArrowUpRight size={10} className="mr-1"/> IN:</span>
                                <span className="text-slate-700">{formatNumber(stats?.cards?.finance?.income)} DA</span>
                            </div>
                            <div className="flex justify-between items-center text-[10px] font-bold">
                                <span className="text-rose-600 flex items-center"><ArrowDownRight size={10} className="mr-1"/> OUT:</span>
                                <span className="text-slate-700">{formatNumber(stats?.cards?.finance?.expense)} DA</span>
                            </div>
                        </div>
                    }
                    icon={<DollarSign size={20}/>}
                    gradient="from-emerald-500 to-teal-600"
                    loading={loading}
                />
                <PremiumStat 
                    title="Volume d'affaires" 
                    value={`${formatNumber(stats?.cards?.sales?.billed)} DA`}
                    detail={<><Activity size={14} className="mr-1 text-indigo-500"/> Total Facturé</>}
                    icon={<BarChart3 size={20}/>}
                    gradient="from-indigo-500 to-blue-600"
                    loading={loading}
                />
                <PremiumStat 
                    title="Marge sur Ventes" 
                    value={`${formatNumber(stats?.cards?.sales?.profit)} DA`}
                    detail={<><Target size={14} className="mr-1 text-purple-500"/> {stats?.cards?.sales?.margin}% de Marge Moy.</>}
                    icon={<TrendingUp size={20}/>}
                    gradient="from-purple-500 to-pink-600"
                    loading={loading}
                />
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 mb-8">
                {/* Evolution Chart */}
                <GlassCard className="xl:col-span-2 p-6 md:p-8">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
                        <h3 className="text-xl font-bold text-slate-800 flex items-center">
                            <Zap className="mr-3 text-amber-500" size={24}/>
                            Performance Evolution
                        </h3>
                        <div className="flex gap-4">
                            <div className="flex items-center text-[10px] md:text-xs font-bold text-slate-400">
                                <span className="w-2 md:w-3 h-2 md:h-3 bg-indigo-500 rounded-full mr-1 md:mr-2"></span> REVENU
                            </div>
                            <div className="flex items-center text-[10px] md:text-xs font-bold text-slate-400">
                                <span className="w-2 md:w-3 h-2 md:h-3 bg-emerald-500 rounded-full mr-1 md:mr-2"></span> PROFIT
                            </div>
                        </div>
                    </div>
                    <div className="h-80 md:h-96">
                        {loading ? <div className="h-full bg-slate-50 animate-pulse rounded-3xl"></div> : <Line data={chartData.sales} options={chartOptions} />}
                    </div>
                </GlassCard>

                {/* Categories & Financial Breakdown */}
                <div className="space-y-8">
                    <GlassCard className="p-6 md:p-8">
                        <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
                            <CreditCard className="mr-3 text-emerald-500" size={24}/>
                            Financial Analysis
                        </h3>
                        <div className="space-y-4">
                            {/* Income Breakdown */}
                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Total Encaissments</p>
                                <div className="flex justify-between items-end">
                                    <h4 className={`font-black text-emerald-700 ${dynamicTextSize(formatNumber(stats?.cards?.finance?.income))}`}>
                                        {formatNumber(stats?.cards?.finance?.income)} DA
                                    </h4>
                                    <p className="text-xs font-bold text-emerald-600/60">Ventes & Autres</p>
                                </div>
                            </div>

                            {/* Expense Breakdown */}
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Détail Décaissements</p>
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center text-xs font-bold">
                                        <span className="text-slate-600">Achats Stocks</span>
                                        <span className="text-rose-600">-{formatNumber(stats?.cards?.finance?.expense_achat)} DA</span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs font-bold">
                                        <span className="text-slate-600">Charges Achats</span>
                                        <span className="text-rose-600">-{formatNumber(stats?.cards?.finance?.expense_charge_achat)} DA</span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs font-bold">
                                        <span className="text-slate-600">Autres Charges</span>
                                        <span className="text-rose-600">-{formatNumber(stats?.cards?.finance?.expense_others)} DA</span>
                                    </div>
                                    <div className="pt-2 border-t border-slate-200 flex justify-between items-center font-black">
                                        <span className="text-slate-800 text-sm">TOTAL DÉCAISSÉ</span>
                                        <span className={`text-rose-700 ${dynamicTextSize(formatNumber(stats?.cards?.finance?.expense), "text-sm")}`}>
                                            {formatNumber(stats?.cards?.finance?.expense)} DA
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Net Profit Recap */}
                            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100">
                                <div className="flex justify-between items-center mb-2">
                                    <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Performance Réelle</p>
                                    <span className="px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-black rounded-full">Net</span>
                                </div>
                                <div className="space-y-4">
                                    <div>
                                        <p className="text-[9px] text-indigo-400 font-bold uppercase mb-1">Bénéfice (Marge - Charges)</p>
                                        <h4 className={`font-black ${stats?.cards?.sales?.net_result >= 0 ? 'text-indigo-700' : 'text-rose-700'} ${dynamicTextSize(formatNumber(stats?.cards?.sales?.net_result), "text-lg")}`}>
                                            {formatNumber(stats?.cards?.sales?.net_result)} DA
                                        </h4>
                                    </div>
                                    <div className="pt-3 border-t border-indigo-100">
                                        <p className="text-[9px] text-indigo-400 font-bold uppercase mb-1">Trésorerie Nette (Bénéfice Réel)</p>
                                        <h4 className={`font-black ${stats?.cards?.finance?.net_cash >= 0 ? 'text-indigo-700' : 'text-rose-700'} ${dynamicTextSize(formatNumber(stats?.cards?.finance?.net_cash), "text-lg")}`}>
                                            {formatNumber(stats?.cards?.finance?.net_cash)} DA
                                        </h4>
                                        <p className="text-[8px] text-indigo-300 mt-1">Total Encaissé - Total Décaissé</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </GlassCard>

                    <GlassCard className="p-6 md:p-8">
                        <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
                            <Layers className="mr-3 text-indigo-500" size={24}/>
                            Top Categories
                        </h3>
                        <div className="space-y-4">
                            {stats?.sales_by_category?.slice(0, 5).map((cat, i) => (
                                <div key={i} className="group">
                                    <div className="flex justify-between text-xs md:text-sm font-bold text-slate-600 mb-2">
                                        <span>{cat.category}</span>
                                        <span>{formatNumber(cat.value)} DA</span>
                                    </div>
                                    <div className="h-1.5 md:h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-1000" 
                                            style={{ width: `${stats?.cards?.sales?.billed > 0 ? (cat.value / stats.cards.sales.billed) * 100 : 0}%` }}
                                        ></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </GlassCard>

                    <GlassCard className="p-6 md:p-8">
                        <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
                            <Target className="mr-3 text-orange-500" size={24}/>
                            Top Velocity Items
                        </h3>
                        <div className="space-y-4">
                            {stats?.top_products?.slice(0, 3).map((p, i) => (
                                <div key={i} className="flex items-center gap-3 md:gap-4 p-2 md:p-3 rounded-2xl hover:bg-slate-50 transition-colors">
                                    <div className="w-10 h-10 md:w-12 md:h-12 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center font-black text-xs md:text-base">
                                        #{i+1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-slate-800 text-xs md:text-sm truncate">{p.product_name}</p>
                                        <p className="text-[10px] md:text-xs text-slate-400 font-medium">{p.total_sold} vendus</p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="font-bold text-indigo-600 text-xs md:text-sm">{formatNumber(p.revenue)}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </GlassCard>
                </div>
            </div>

            {/* Bottom Row */}
            <div className="w-full">
                <GlassCard className="p-6 md:p-8">
                    <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
                        <CreditCard className="mr-3 text-emerald-500" size={24}/>
                        Financial Velocity (Cash-In vs Cash-Out)
                    </h3>
                    <div className="h-80 md:h-96">
                        {loading ? <div className="h-full bg-slate-50 animate-pulse rounded-3xl"></div> : <Bar data={chartData.finance} options={chartOptions} />}
                    </div>
                </GlassCard>
            </div>
        </div>
    );
};

export default Statistiques;