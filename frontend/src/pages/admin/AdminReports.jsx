// pages/admin/AdminReports.jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, CartesianGrid,
  AreaChart, Area, ComposedChart, Legend
} from 'recharts';

const COLORS = ['#745757', '#e8c2c2', '#d4af37', '#a67c7c', '#c4a4a4', '#8B5E3C', '#C19A6B', '#A0522D'];

const formatCurrency = (v) =>
  new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v || 0);
const formatNumber = (v) => new Intl.NumberFormat('fr-DZ').format(v || 0);

export default function AdminReports() {
  const navigate = useNavigate();
  const [period, setPeriod]           = useState('month');
  const [loading, setLoading]         = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [exporting, setExporting]     = useState(false);
  const [activeTab, setActiveTab]     = useState('overview');

  // ── Chart data ──────────────────────────────────────────────────────────
  const [revenueData, setRevenueData]       = useState([]);   // [{label, revenue, orders}]
  const [dailyStats, setDailyStats]         = useState([]);   // [{date, revenue, orders}]
  const [categoryData, setCategoryData]     = useState([]);   // [{name, value}]
  const [topProducts, setTopProducts]       = useState([]);
  const [topSellers, setTopSellers]         = useState([]);
  const [customerStats, setCustomerStats]   = useState({ newCustomers: [], newCount: 0, returningCount: 0 });
  const [predictionData, setPredictionData] = useState(null);

  // ── KPIs ─────────────────────────────────────────────────────────────────
  const [totalRevenue, setTotalRevenue]   = useState(0);
  const [totalOrders, setTotalOrders]     = useState(0);
  const [avgOrderValue, setAvgOrderValue] = useState(0);
  const [growthRate, setGrowthRate]       = useState(0);
  const [activeSellers, setActiveSellers] = useState(0);

  const intervalRef = useRef(null);

  // ── Build predictions from daily data ───────────────────────────────────
  const buildPredictions = useCallback((daily, catArray) => {
    if (daily.length < 3) { setPredictionData(null); return; }
    const recent = daily.slice(-6).map(d => d.revenue);
    const n = recent.length;
    const x = recent.map((_, i) => i);
    const sumX  = x.reduce((a, b) => a + b, 0);
    const sumY  = recent.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((a, v, i) => a + v * recent[i], 0);
    const sumX2 = x.reduce((a, v) => a + v * v, 0);
    const denom = n * sumX2 - sumX * sumX;
    const slope     = denom ? (n * sumXY - sumX * sumY) / denom : 0;
    const intercept = (sumY - slope * sumX) / n;
    const next = [1, 2, 3].map(i => Math.max(0, Math.round(slope * (n - 1 + i) + intercept)));
    const nextTotal = next.reduce((a, b) => a + b, 0);
    const growth = sumY ? (((nextTotal - sumY) / sumY) * 100).toFixed(1) : 0;
    setPredictionData({
      nextQuarter: nextTotal,
      growth,
      topCategory: catArray[0]?.name || 'Général',
      categoryGrowth: 12,
      confidence: Math.min(95, 60 + Math.floor(daily.length * 1.5)),
      chartData: [
        { month: 'M-2', actual: recent[n - 2] || 0, predicted: null },
        { month: 'M-1', actual: recent[n - 1] || 0, predicted: null },
        { month: 'M+1', actual: null, predicted: next[0] },
        { month: 'M+2', actual: null, predicted: next[1] },
        { month: 'M+3', actual: null, predicted: next[2] },
      ],
    });
  }, []);

  // ── Main loader — calls the dedicated backend endpoints ──────────────────
  const loadAllData = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      // 1. Revenue chart  →  /admin/sales-data?period=
      // 2. Daily stats    →  /admin/daily-stats
      // 3. Categories     →  /admin/reports/categories
      // 4. Top products   →  /admin/top-products
      // 5. Top sellers    →  /admin/reports/top-sellers
      // 6. Transactions   →  /admin/transactions?type=order_payment&status=completed
      //    (for KPIs + customer stats)
      const [
        salesRes,
        dailyRes,
        catRes,
        productsRes,
        sellersRes,
        txRes,
      ] = await Promise.allSettled([
        api.get(`/admin/sales-data?period=${period}`),
        api.get('/admin/daily-stats'),
        api.get('/admin/reports/categories'),
        api.get('/admin/top-products'),
        api.get('/admin/reports/top-sellers'),
        api.get('/admin/transactions?type=order_payment&status=completed'),
      ]);

      // ── Revenue chart data ─────────────────────────────────────────────
      if (salesRes.status === 'fulfilled') {
        const raw = salesRes.value.data;
        // backend returns [{label, revenue, orders}]
        const chart = Array.isArray(raw) ? raw : [];
        setRevenueData(chart);
      }

      // ── Daily stats ────────────────────────────────────────────────────
      if (dailyRes.status === 'fulfilled') {
        const raw = dailyRes.value.data;
        // backend returns [{date, revenue, orders}]
        const daily = Array.isArray(raw) ? raw : [];
        setDailyStats(daily);

        // Growth: first half vs second half
        if (daily.length > 1) {
          const mid = Math.floor(daily.length / 2);
          const first  = daily.slice(0, mid).reduce((s, d) => s + d.revenue, 0);
          const second = daily.slice(mid).reduce((s, d) => s + d.revenue, 0);
          setGrowthRate(first ? ((second - first) / first) * 100 : 0);
        }

        // Customer new-per-day estimate
        setCustomerStats(prev => ({
          ...prev,
          newCustomers: daily.map(d => ({
            period: d.date,
            count: Math.max(1, Math.ceil(d.orders * 0.7)),
          })),
        }));

        // Build predictions using daily data + categories (async, best-effort)
        const catArr = catRes.status === 'fulfilled'
          ? (Array.isArray(catRes.value.data) ? catRes.value.data : [])
          : [];
        buildPredictions(daily, catArr);
      }

      // ── Categories ────────────────────────────────────────────────────
      if (catRes.status === 'fulfilled') {
        const raw = catRes.value.data;
        // backend returns [{name, value}]
        const cats = Array.isArray(raw) ? raw.filter(c => c.name && c.value > 0) : [];
        setCategoryData(cats.length ? cats : [{ name: 'Général', value: 1 }]);
      }

      // ── Top products ──────────────────────────────────────────────────
      if (productsRes.status === 'fulfilled') {
        const raw = productsRes.value.data;
        setTopProducts(Array.isArray(raw) ? raw : []);
      }

      // ── Top sellers ───────────────────────────────────────────────────
      if (sellersRes.status === 'fulfilled') {
        const raw = sellersRes.value.data;
        // /reports/top-sellers returns User docs sorted by sellerInfo.totalEarnings
        // Normalise to {_id, name, revenue, orders}
        const sellers = Array.isArray(raw) ? raw.map(s => ({
          _id:     s._id,
          name:    s.name || s.storeName || 'Vendeur',
          revenue: s.sellerInfo?.totalEarnings || s.revenue || 0,
          orders:  s.sellerInfo?.totalSales    || s.orders  || 0,
        })).filter(s => s.revenue > 0) : [];
        setTopSellers(sellers);
        setActiveSellers(sellers.length);
      }

      // ── KPIs from order_payment transactions ──────────────────────────
      if (txRes.status === 'fulfilled') {
        // /admin/transactions returns a plain array (res.json(transactions))
        let txList = txRes.value.data;
        if (!Array.isArray(txList)) txList = txList?.transactions || [];

        const paid = txList.filter(tx => tx.status === 'completed');
        const totalRev = paid.reduce((s, tx) => s + (tx.amount || 0), 0);
        const totalOrd = paid.length;
        setTotalRevenue(totalRev);
        setTotalOrders(totalOrd);
        setAvgOrderValue(totalOrd ? totalRev / totalOrd : 0);

        // Unique buyers
        const buyers = new Set(paid.map(tx => tx.buyerId?._id || tx.buyerId).filter(Boolean));
        setCustomerStats(prev => ({
          ...prev,
          newCount:       buyers.size,
          returningCount: Math.max(0, totalOrd - buyers.size),
        }));
      }

      setLastUpdated(new Date());
    } catch (err) {
      console.error('Erreur chargement rapports:', err);
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [period, buildPredictions]);

  // ── Auth + initial load + 30s polling ────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    if (!token || user.role !== 'admin') { navigate('/auth'); return; }
    loadAllData(true);
    intervalRef.current = setInterval(() => loadAllData(false), 30000);
    return () => clearInterval(intervalRef.current);
  }, []); // eslint-disable-line

  // ── Reload when period changes ────────────────────────────────────────────
  useEffect(() => {
    if (!loading) loadAllData(false);
  }, [period]); // eslint-disable-line

  // ── CSV export ────────────────────────────────────────────────────────────
  const handleExport = async () => {
    setExporting(true);
    const headers = ['Date', 'Revenu (DZD)', 'Commandes'];
    const rows    = revenueData.map(d => [d.label, d.revenue, d.orders]);
    const content = [headers, ...rows].map(r => r.join(';')).join('\n');
    const blob    = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url     = URL.createObjectURL(blob);
    const a       = document.createElement('a');
    a.href        = url;
    a.download    = `rapport_${period}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExporting(false);
  };

  // ── Loading screen ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          <p className="text-stone-500 ml-3">Chargement des rapports...</p>
        </div>
      </AdminLayout>
    );
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  const EmptyChart = ({ msg = 'Aucune donnée pour cette période' }) => (
    <div className="flex flex-col items-center justify-center h-full text-stone-300 gap-2">
      <span className="material-symbols-outlined text-4xl">bar_chart</span>
      <p className="text-sm">{msg}</p>
    </div>
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <AdminLayout>
      <div className="p-6">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">
              Rapports & Analyses
            </h1>
            <p className="text-sm text-stone-500 flex items-center gap-2">
              Données en temps réel
              {lastUpdated && (
                <span className="text-xs text-green-600 flex items-center gap-1">
                  <span className="w-2 h-2 bg-green-500 rounded-full inline-block animate-pulse" />
                  {lastUpdated.toLocaleTimeString('fr-DZ')}
                </span>
              )}
            </p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <select
              value={period}
              onChange={e => setPeriod(e.target.value)}
              className="px-4 py-2 border rounded-lg text-sm"
            >
              <option value="week">📊 Cette semaine</option>
              <option value="month">📈 Ce mois</option>
              <option value="quarter">📉 Ce trimestre</option>
              <option value="year">📅 Cette année</option>
            </select>
            <button
              onClick={() => loadAllData(false)}
              className="px-4 py-2 bg-primary text-white rounded-lg flex items-center gap-2 hover:bg-primary/90 transition text-sm"
            >
              <span className="material-symbols-outlined text-base">refresh</span>
              Actualiser
            </button>
            <button
              onClick={handleExport}
              disabled={exporting || !revenueData.length}
              className="px-4 py-2 bg-green-600 text-white rounded-lg flex items-center gap-2 text-sm disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-base">table_view</span>
              {exporting ? 'Export...' : 'CSV'}
            </button>
          </div>
        </div>

        {/* ── Tabs ───────────────────────────────────────────────────────── */}
        <div className="flex gap-2 border-b mb-6 overflow-x-auto">
          {[
            ['overview',    "📊 Vue d'ensemble"],
            ['sales',       '💰 Ventes & Revenus'],
            ['products',    '🏷️ Produits'],
            ['sellers',     '👥 Vendeurs'],
            ['customers',   '🧑‍🤝‍🧑 Clients'],
            ['predictions', '🔮 Prédictions IA'],
          ].map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 font-medium transition whitespace-nowrap text-sm ${
                activeTab === tab
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ── KPI Cards ──────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          {[
            {
              label: 'CA total',
              value: formatCurrency(totalRevenue),
              sub: (
                <span className={`text-xs ${growthRate >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {growthRate >= 0 ? '↑' : '↓'} {Math.abs(growthRate).toFixed(1)}% vs préc.
                </span>
              ),
            },
            {
              label: 'Commandes',
              value: formatNumber(totalOrders),
              sub: <span className="text-xs text-stone-400">Payées &amp; complétées</span>,
            },
            { label: 'Panier moyen', value: formatCurrency(avgOrderValue) },
            { label: 'Taux conversion', value: '3.2%', sub: <span className="text-xs text-stone-400">estimation</span> },
            { label: 'Vendeurs actifs', value: activeSellers },
          ].map(({ label, value, sub }) => (
            <div key={label} className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border">
              <p className="text-xs text-stone-400 uppercase tracking-wide">{label}</p>
              <p className="text-2xl font-bold text-primary mt-1">{value}</p>
              {sub && <div className="mt-1">{sub}</div>}
            </div>
          ))}
        </div>

        {/* ══════════════════ VUE D'ENSEMBLE ══════════════════ */}
        {activeTab === 'overview' && (
          <>
            {/* Composed: area revenue + bar orders */}
            <div className="bg-white rounded-xl p-6 shadow-sm border mb-6">
              <h2 className="font-headline text-xl text-primary mb-6">Évolution des ventes</h2>
              {revenueData.length ? (
                <ResponsiveContainer width="100%" height={350}>
                  <ComposedChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="left" tickFormatter={formatCurrency} tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(v, name) =>
                        name === 'revenue' ? [formatCurrency(v), 'CA'] : [`${v} cmd`, 'Commandes']
                      }
                    />
                    <Legend />
                    <Area
                      yAxisId="left" type="monotone" dataKey="revenue"
                      stroke="#745757" fill="#745757" fillOpacity={0.12}
                      name="CA (DZD)"
                    />
                    <Bar
                      yAxisId="right" dataKey="orders"
                      fill="#e8c2c2" radius={[4, 4, 0, 0]} name="Commandes"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[350px] flex items-center justify-center">
                  <EmptyChart />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pie — categories */}
              <div className="bg-white rounded-xl p-6 shadow-sm border">
                <h2 className="font-headline text-xl text-primary mb-6">Ventes par catégorie</h2>
                {categoryData.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%" cy="50%"
                        labelLine
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={90}
                        dataKey="value"
                      >
                        {categoryData.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center"><EmptyChart /></div>
                )}
              </div>

              {/* Line — daily perf */}
              <div className="bg-white rounded-xl p-6 shadow-sm border">
                <h2 className="font-headline text-xl text-primary mb-6">Performance quotidienne (7j)</h2>
                {dailyStats.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={dailyStats.slice(-7)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={formatCurrency} />
                      <Legend />
                      <Line type="monotone" dataKey="revenue" stroke="#745757" strokeWidth={2} name="Revenus" dot={false} />
                      <Line type="monotone" dataKey="orders"  stroke="#e8c2c2" strokeWidth={2} name="Commandes" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center"><EmptyChart /></div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ══════════════════ VENTES & REVENUS ══════════════════ */}
        {activeTab === 'sales' && (
          <>
            <div className="bg-white rounded-xl p-6 shadow-sm border mb-6">
              <h2 className="font-headline text-xl text-primary mb-6">Tendance des revenus</h2>
              {revenueData.length ? (
                <ResponsiveContainer width="100%" height={400}>
                  <AreaChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v, name) => name === 'revenue' ? [formatCurrency(v), 'Revenus'] : [v, 'Commandes']} />
                    <Legend />
                    <Area type="monotone" dataKey="revenue" stroke="#745757" fill="#745757" fillOpacity={0.3} name="Revenus" />
                    <Area type="monotone" dataKey="orders"  stroke="#e8c2c2" fill="#e8c2c2" fillOpacity={0.3} name="Commandes" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[400px] flex items-center justify-center"><EmptyChart /></div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gradient-to-br from-emerald-50 to-white rounded-xl p-6 border">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                    <span className="material-symbols-outlined text-emerald-600">trending_up</span>
                  </div>
                  <h3 className="font-headline text-primary">Croissance</h3>
                </div>
                <p className={`text-3xl font-bold ${growthRate >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                  {growthRate >= 0 ? '+' : ''}{growthRate.toFixed(1)}%
                </p>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-white rounded-xl p-6 border">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                    <span className="material-symbols-outlined text-blue-600">shopping_cart</span>
                  </div>
                  <h3 className="font-headline text-primary">Commandes</h3>
                </div>
                <p className="text-3xl font-bold text-blue-600">{formatNumber(totalOrders)}</p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-white rounded-xl p-6 border">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
                    <span className="material-symbols-outlined text-purple-600">receipt_long</span>
                  </div>
                  <h3 className="font-headline text-primary">Panier moyen</h3>
                </div>
                <p className="text-3xl font-bold text-purple-600">{formatCurrency(avgOrderValue)}</p>
              </div>
            </div>
          </>
        )}

        {/* ══════════════════ PRODUITS ══════════════════ */}
        {activeTab === 'products' && (
          <>
            <div className="bg-white rounded-xl p-6 shadow-sm border mb-6">
              <h2 className="font-headline text-xl text-primary mb-6">🏆 Meilleures ventes</h2>
              <div className="space-y-3">
                {topProducts.length ? topProducts.map((p, idx) => (
                  <div key={p._id} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-primary/40 w-8">#{idx + 1}</span>
                      <div>
                        <p className="font-medium text-sm">{p.name}</p>
                        <p className="text-xs text-stone-400">{p.category || 'Général'}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary text-sm">{formatNumber(p.sales)} ventes</p>
                      <p className="text-xs text-stone-400">{formatCurrency(p.revenue)}</p>
                    </div>
                  </div>
                )) : (
                  <p className="text-center text-stone-400 py-10">
                    Aucun produit avec des ventes pour cette période
                  </p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <h2 className="font-headline text-xl text-primary mb-6">Performance par catégorie</h2>
              {categoryData.map(cat => {
                const maxVal = Math.max(...categoryData.map(c => c.value), 1);
                return (
                  <div key={cat.name} className="flex items-center gap-3 mb-3">
                    <div className="w-32 text-sm truncate">{cat.name}</div>
                    <div className="flex-1 bg-stone-100 rounded-full h-6 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-primary to-primary/60 h-full rounded-full flex items-center justify-end pr-2 text-xs text-white font-medium transition-all duration-500"
                        style={{ width: `${(cat.value / maxVal) * 100}%` }}
                      >
                        {cat.value}
                      </div>
                    </div>
                    <div className="w-24 text-right text-sm font-medium">{cat.value} produits</div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ══════════════════ VENDEURS ══════════════════ */}
        {activeTab === 'sellers' && (
          <>
            <div className="bg-white rounded-xl p-6 shadow-sm border mb-6">
              <h2 className="font-headline text-xl text-primary mb-6">🏅 Top vendeurs (CA)</h2>
              {topSellers.length ? topSellers.map((s, idx) => (
                <div key={s._id} className="flex items-center justify-between p-4 bg-gradient-to-r from-stone-50 to-white rounded-xl border mb-2">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
                      idx === 0 ? 'bg-yellow-100 text-yellow-600' :
                      idx === 1 ? 'bg-gray-100 text-gray-600' :
                      idx === 2 ? 'bg-orange-100 text-orange-600' :
                      'bg-primary/10 text-primary'
                    }`}>
                      #{idx + 1}
                    </div>
                    <div>
                      <p className="font-medium">{s.name}</p>
                      <p className="text-sm text-stone-500">{formatNumber(s.orders)} commandes</p>
                    </div>
                  </div>
                  <p className="font-bold text-primary">{formatCurrency(s.revenue)}</p>
                </div>
              )) : (
                <p className="text-center text-stone-400 py-10">Aucun vendeur avec des ventes enregistrées</p>
              )}
            </div>

            {topSellers.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="font-headline text-primary mb-4">📈 CA par vendeur</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={topSellers.slice(0, 5)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" angle={-30} textAnchor="end" height={70} tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={formatCurrency} />
                      <Bar dataKey="revenue" fill="#745757" name="CA" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                  <h3 className="font-headline text-primary mb-4">🎯 Répartition du CA</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={topSellers.slice(0, 5).map(s => ({ name: s.name, value: s.revenue }))}
                        cx="50%" cy="50%"
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80} dataKey="value"
                      >
                        {topSellers.slice(0, 5).map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={formatCurrency} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}

        {/* ══════════════════ CLIENTS ══════════════════ */}
        {activeTab === 'customers' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <h2 className="font-headline text-xl text-primary mb-6">👥 Acheteurs / jour</h2>
              {customerStats.newCustomers.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={customerStats.newCustomers}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="count" stroke="#745757" fill="#745757" fillOpacity={0.2} name="Acheteurs" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center"><EmptyChart /></div>
              )}
            </div>
            <div className="bg-white rounded-xl p-6 shadow-sm border">
              <h2 className="font-headline text-xl text-primary mb-6">📊 Acheteurs uniques vs récurrents</h2>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Acheteurs uniques', value: Math.max(customerStats.newCount, 1) },
                      { name: 'Récurrents', value: Math.max(customerStats.returningCount, 0) },
                    ]}
                    cx="50%" cy="50%"
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80} dataKey="value"
                  >
                    <Cell fill="#745757" />
                    <Cell fill="#e8c2c2" />
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ══════════════════ PRÉDICTIONS IA ══════════════════ */}
        {activeTab === 'predictions' && (
          predictionData ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 shadow-sm border border-primary/20">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary text-2xl">psychology</span>
                  </div>
                  <h2 className="font-headline text-2xl text-primary">Prédictions IA</h2>
                </div>
                <div className="space-y-5">
                  <div>
                    <p className="text-sm text-stone-500">CA prévu (3 prochaines périodes)</p>
                    <p className="text-4xl font-bold text-primary mt-1">{formatCurrency(predictionData.nextQuarter)}</p>
                    <p className="text-sm text-green-600 mt-1">+{predictionData.growth}% vs période actuelle</p>
                  </div>
                  <div className="pt-4 border-t">
                    <p className="text-sm text-stone-500">Catégorie tendance</p>
                    <p className="text-xl font-bold text-primary">{predictionData.topCategory}</p>
                  </div>
                  <div>
                    <p className="text-sm text-stone-500 mb-2">Confiance du modèle</p>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 bg-stone-100 rounded-full h-2">
                        <div
                          className="bg-green-500 h-2 rounded-full transition-all duration-700"
                          style={{ width: `${predictionData.confidence}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium">{predictionData.confidence}%</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-sm border">
                <h2 className="font-headline text-xl text-primary mb-6">📈 Projections</h2>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={predictionData.chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={v => v != null ? formatCurrency(v) : '-'} />
                    <Legend />
                    <Line type="monotone" dataKey="actual"    stroke="#745757" strokeWidth={2} name="Réel"       connectNulls={false} />
                    <Line type="monotone" dataKey="predicted" stroke="#d4af37" strokeWidth={2} strokeDasharray="5 5" name="Prédiction" connectNulls={false} />
                  </LineChart>
                </ResponsiveContainer>
                <div className="mt-4 p-3 bg-amber-50 rounded-lg">
                  <p className="text-sm text-amber-700 flex items-center gap-2">
                    <span className="material-symbols-outlined text-base">info</span>
                    Régression linéaire sur {dailyStats.slice(-6).length} périodes récentes
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 text-stone-400">
              <span className="material-symbols-outlined text-5xl mb-3 block">query_stats</span>
              <p>Pas assez de données pour générer des prédictions</p>
              <p className="text-sm mt-1">(minimum 3 jours de commandes requis)</p>
            </div>
          )
        )}

      </div>
    </AdminLayout>
  );
}