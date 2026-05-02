import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import {
  ResponsiveContainer, AreaChart, Area, CartesianGrid,
  XAxis, YAxis, Tooltip, ReferenceLine, Legend
} from 'recharts';
import ClientLayout from './ClientLayout';

// ─── Tooltip personnalisé pour le graphique ───────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const isPredicted = payload[0]?.payload?.predicted;
  return (
    <div className="bg-white border border-stone-200 rounded-lg px-3 py-2 shadow-md text-sm">
      <p className="text-stone-500 font-mono text-xs mb-1">{label}</p>
      <p className={`font-semibold ${isPredicted ? 'text-amber-600' : 'text-primary'}`}>
        {isPredicted ? '📊 Prédit : ' : '💳 Réel : '}
        {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(payload[0].value)}
      </p>
      {isPredicted && <p className="text-[10px] text-stone-400 mt-0.5">Modèle WLR + saisonnalité</p>}
    </div>
  );
};

// ─── Composant principal ──────────────────────────────────────────
function DashboardContent() {
  const bottomRef = useRef(null);

  const [stats, setStats] = useState({
    totalOrders: 0,
    totalSpent: 0,
    wishlistCount: 0,
    unreadNotifications: 0
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [budgetPrediction, setBudgetPrediction] = useState({
    monthlyAvg: 0,
    nextQuarter: 0,
    trend: 'neutral',
    trendPercent: 0,
    recommendation: '',
    chartData: [],
    predictions: [],
    modelInfo: ''
  });
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('month');

  useEffect(() => {
    fetchDashboardData();
  }, [selectedPeriod]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsRes, ordersRes, budgetRes] = await Promise.all([
        api.get('/dashboard/stats').catch(e => {
          console.error('Stats error:', e?.response?.data || e.message);
          return { data: { totalOrders: 0, totalSpent: 0, wishlistCount: 0, unreadNotifications: 0 } };
        }),
        api.get('/orders/my-orders?limit=3').catch(e => {
          console.error('Orders error:', e?.response?.data || e.message);
          return { data: [] };
        }),
        api.get('/dashboard/budget-prediction').catch(e => {
          console.error('Budget error:', e?.response?.data || e.message);
          return { data: { monthlyAvg: 0, nextQuarter: 0, trend: 'neutral', trendPercent: 0, recommendation: '', chartData: [], predictions: [] } };
        })
      ]);

      setStats(statsRes.data);
      // my-orders peut retourner tableau direct ou { orders: [...] }
      const ordersData = Array.isArray(ordersRes.data)
        ? ordersRes.data
        : (ordersRes.data?.orders || []);
      setRecentOrders(ordersData.slice(0, 3));
      setBudgetPrediction(budgetRes.data);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const fmt = (value) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value || 0);

  const getStatusColor = (status) => {
    switch (status) {
      case 'delivered': return 'bg-green-100 text-green-800';
      case 'shipped': return 'bg-blue-100 text-blue-800';
      case 'processing': return 'bg-purple-100 text-purple-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'delivered': return 'Livrée';
      case 'shipped': return 'Expédiée';
      case 'processing': return 'En traitement';
      case 'out_for_delivery': return 'En livraison';
      case 'cancelled': return 'Annulée';
      default: return 'En attente';
    }
  };

  const trendIcon = budgetPrediction.trend === 'up'
    ? '↗ +' + budgetPrediction.trendPercent + '%'
    : budgetPrediction.trend === 'down'
      ? '↘ ' + budgetPrediction.trendPercent + '%'
      : '→ Stable';
  const trendColor = budgetPrediction.trend === 'up'
    ? 'text-green-600'
    : budgetPrediction.trend === 'down'
      ? 'text-red-500'
      : 'text-stone-500';

  // Séparer données réelles et prédictions pour le graphique
  const firstPredictedIndex = budgetPrediction.chartData.findIndex(d => d.predicted);
  const splitMonth = firstPredictedIndex > 0
    ? budgetPrediction.chartData[firstPredictedIndex].month
    : null;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        <p className="text-stone-500 ml-3">Chargement de votre tableau de bord...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <header className="mb-8">
        <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Tableau de bord</h1>
        <p className="text-sm text-stone-500">Vue d'ensemble de votre activité</p>
      </header>

      {/* Period Selector */}
      <div className="flex justify-end mb-6">
        <div className="flex bg-stone-100 rounded-lg p-1">
          {['week', 'month', 'year'].map(period => (
            <button
              key={period}
              onClick={() => setSelectedPeriod(period)}
              className={`px-4 py-1.5 text-sm rounded-md transition ${
                selectedPeriod === period ? 'bg-white shadow-sm text-primary' : 'text-stone-500'
              }`}
            >
              {period === 'week' ? 'Semaine' : period === 'month' ? 'Mois' : 'Année'}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {[
          { label: 'Commandes', value: stats.totalOrders, icon: 'receipt_long' },
          { label: 'Dépenses totales', value: fmt(stats.totalSpent), icon: 'payments' },
          { label: 'Favoris', value: stats.wishlistCount, icon: 'favorite' },
          { label: 'Notifications', value: stats.unreadNotifications, icon: 'notifications' }
        ].map(({ label, value, icon }) => (
          <div key={label} className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">{label}</p>
                <p className="font-headline text-2xl text-primary mt-1">{value}</p>
              </div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">{icon}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Budget Prediction + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

        {/* ── Graphique prédictif ── */}
        <div className="lg:col-span-2 bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 shadow-sm border border-primary/10">
          <div className="flex items-center justify-between mb-1">
            <div className="inline-flex items-center px-3 py-1 bg-primary/10 rounded-full text-primary text-[10px] font-bold uppercase tracking-widest">
              🤖 IA Prédictive — WLR
            </div>
            <span className={`text-xs font-semibold ${trendColor}`}>{trendIcon}</span>
          </div>

          <h2 className="font-headline text-xl text-primary mb-1">Prédiction de budget</h2>
          <p className="text-sm text-stone-600 mb-1">
            Prochain trimestre estimé :{' '}
            <strong className="text-primary">{fmt(budgetPrediction.nextQuarter)}</strong>
            {' · '}Moyenne mensuelle :{' '}
            <strong>{fmt(budgetPrediction.monthlyAvg)}</strong>
          </p>
          <p className="text-xs text-stone-400 mb-4 italic">{budgetPrediction.recommendation}</p>

          {budgetPrediction.chartData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={budgetPrediction.chartData} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="colorReal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#745757" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#745757" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorPred" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#d97706" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0ece8" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={v => v > 0 ? `${v}€` : '0'} width={45} />
                  <Tooltip content={<CustomTooltip />} />
                  {splitMonth && (
                    <ReferenceLine x={splitMonth} stroke="#d97706" strokeDasharray="4 2" label={{ value: 'Prédit', position: 'top', fontSize: 9, fill: '#d97706' }} />
                  )}
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#745757"
                    fill="url(#colorReal)"
                    strokeWidth={2}
                    dot={(props) => {
                      const { cx, cy, payload } = props;
                      return payload.predicted
                        ? <circle key={`dot-${cx}-${cy}`} cx={cx} cy={cy} r={3} fill="#d97706" stroke="#fff" strokeWidth={1.5} />
                        : <circle key={`dot-${cx}-${cy}`} cx={cx} cy={cy} r={2.5} fill="#745757" stroke="#fff" strokeWidth={1.5} />;
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
              <div className="flex gap-4 mt-2 text-[10px] text-stone-400">
                <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-primary rounded" /> Dépenses réelles</span>
                <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-amber-500 rounded" /> Prédictions ML</span>
                <span className="ml-auto opacity-60">{budgetPrediction.modelInfo}</span>
              </div>
            </>
          ) : (
            <div className="h-48 flex items-center justify-center text-stone-300 text-sm">
              Aucune donnée disponible
            </div>
          )}
        </div>

        {/* ── Commandes récentes ── */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
          <h2 className="font-headline text-lg text-primary mb-4">📦 Commandes récentes</h2>
          <div className="space-y-4">
            {recentOrders.length > 0 ? (
              recentOrders.map(order => (
                <div key={order._id} className="p-3 bg-stone-50 rounded-lg hover:bg-stone-100 transition">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-mono text-xs text-stone-500">
                        #{order.orderNumber || order._id?.slice(-8)}
                      </p>
                      <p className="text-sm font-medium mt-1">
                        {fmt(order.totalAmount || order.total)}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusColor(order.orderStatus || order.status)}`}>
                      {getStatusText(order.orderStatus || order.status)}
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-400 mt-2">
                    {new Date(order.createdAt).toLocaleDateString('fr-FR')}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-center text-stone-400 py-8 text-sm">Aucune commande récente</p>
            )}
          </div>
          <Link to="/client/orders" className="mt-4 text-xs text-primary hover:underline block text-center">
            Voir toutes mes commandes →
          </Link>
        </div>
      </div>

      {/* Actions rapides */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { to: '/client/products', bg: 'bg-amber-50 hover:bg-amber-100', icon: 'search', color: 'text-amber-600', label: 'Explorer' },
          { to: '/client/orders', bg: 'bg-blue-50 hover:bg-blue-100', icon: 'receipt_long', color: 'text-blue-600', label: 'Commandes' },
          { to: '/client/favorites', bg: 'bg-rose-50 hover:bg-rose-100', icon: 'favorite', color: 'text-rose-600', label: 'Favoris' },
          { to: '/client/msg', bg: 'bg-emerald-50 hover:bg-emerald-100', icon: 'chat', color: 'text-emerald-600', label: 'Assistance' }
        ].map(({ to, bg, icon, color, label }) => (
          <Link key={to} to={to} className={`${bg} p-4 rounded-xl text-center transition group`}>
            <span className={`material-symbols-outlined ${color} text-2xl group-hover:scale-110 transition block`}>{icon}</span>
            <p className="text-sm font-medium mt-1">{label}</p>
          </Link>
        ))}
      </div>

      <div ref={bottomRef} className="h-4" />

      {/* Scroll buttons */}
      <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition"
        >
          <span className="material-symbols-outlined text-base">arrow_upward</span>
        </button>
        <button
          onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition"
        >
          <span className="material-symbols-outlined text-base">arrow_downward</span>
        </button>
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <ClientLayout>
      <DashboardContent />
    </ClientLayout>
  );
}