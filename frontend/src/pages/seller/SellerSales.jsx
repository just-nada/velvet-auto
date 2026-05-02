// pages/seller/SellerSales.jsx
import { useState, useEffect } from 'react';
import SellerLayout from './SellerLayout';
import api from '../../services/api';
import {
  ComposedChart, Area, Bar, Line,
  XAxis, YAxis, Tooltip, CartesianGrid,
  ResponsiveContainer, Legend, ReferenceLine
} from 'recharts';

// ─── Tooltip personnalisé ────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const fmt = v => new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0 }).format(v);
  return (
    <div className="bg-white border border-stone-200 rounded-lg px-3 py-2 shadow-md text-sm min-w-[160px]">
      <p className="text-stone-400 font-mono text-xs mb-2 border-b border-stone-100 pb-1">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex justify-between gap-4 text-xs py-0.5">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="font-semibold">
            {entry.name === 'Commandes' ? entry.value : `${fmt(entry.value)} DA`}
          </span>
        </div>
      ))}
    </div>
  );
};

export default function SellerSales() {
  const [salesData, setSalesData] = useState([]);
  const [mlData, setMlData] = useState([]);
  const [stats, setStats] = useState({
    totalRevenue: 0, totalOrders: 0, totalProductsSold: 0,
    avgOrderValue: 0, monthlyGrowth: 0, totalCommission: 0, totalNet: 0
  });
  const [topProducts, setTopProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');
  const [chartMode, setChartMode] = useState('sales'); // 'sales' | 'prediction'

  useEffect(() => { fetchSalesData(); }, [period]);

  const fetchSalesData = async () => {
    setLoading(true);
    try {
      const [salesRes, statsRes, topRes, mlRes] = await Promise.all([
        api.get(`/seller/sales-data?period=${period}`).catch(() => ({ data: [] })),
        api.get('/seller/sales-stats').catch(() => ({ data: {} })),
        api.get('/seller/top-products').catch(() => ({ data: [] })),
        api.get('/seller/ml-predictions').catch(() => ({ data: null }))
      ]);
      setSalesData(salesRes.data || []);
      setStats(statsRes.data || {});
      setTopProducts(topRes.data || []);
      setMlData(mlRes.data?.chartData || []);
    } catch (error) {
      console.error('Erreur chargement:', error);
    } finally {
      setLoading(false);
    }
  };

  const fmt = (p) => new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0 }).format(p || 0);

  // Données graphique ventes : revenue + orders sur double axe
  // On normalise "orders" pour l'affichage sur axe secondaire
  const chartSalesData = salesData.map(d => ({
    label: d.label,
    revenue: Math.round(d.revenue || 0),
    orders: d.orders || 0
  }));

  // Premier point prédit pour la ligne de séparation
  const firstPredIdx = mlData.findIndex(d => d.predicted);
  const splitMonth = firstPredIdx > 0 ? mlData[firstPredIdx].month : null;

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          <p className="text-stone-500 ml-3">Chargement des données...</p>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div className="p-6">
        <header className="mb-8">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Analyse des ventes</h1>
          <p className="text-sm text-stone-500 mt-1">Visualisez vos performances commerciales</p>
        </header>

        {/* Period selector */}
        <div className="flex justify-end mb-6">
          <div className="flex bg-stone-100 rounded-lg p-1">
            {['week', 'month', 'year'].map(p => (
              <button key={p} onClick={() => setPeriod(p)}
                className={`px-4 py-1.5 text-sm rounded-md transition ${period === p ? 'bg-white shadow-sm text-primary' : 'text-stone-500'}`}>
                {p === 'week' ? 'Semaine' : p === 'month' ? 'Mois' : 'Année'}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">CA brut</p>
            <p className="font-headline text-2xl text-primary mt-1">{fmt(stats.totalRevenue)} DA</p>
            {stats.monthlyGrowth !== 0 && (
              <p className={`text-xs mt-1 ${stats.monthlyGrowth > 0 ? 'text-green-600' : 'text-red-500'}`}>
                {stats.monthlyGrowth > 0 ? '↗' : '↘'} {Math.abs(stats.monthlyGrowth)}% vs mois précédent
              </p>
            )}
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">Commandes</p>
            <p className="font-headline text-2xl text-primary mt-1">{stats.totalOrders}</p>
            <p className="text-xs text-stone-400 mt-1">Moy. {fmt(stats.avgOrderValue)} DA / commande</p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">Commission (15%)</p>
            <p className="font-headline text-2xl text-amber-600 mt-1">{fmt(stats.totalCommission)} DA</p>
            <p className="text-xs text-stone-400 mt-1">{stats.totalProductsSold} produits vendus</p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">Net à recevoir</p>
            <p className="font-headline text-2xl text-green-600 mt-1">{fmt(stats.totalNet)} DA</p>
            <p className="text-xs text-stone-400 mt-1">Après déduction commission</p>
          </div>
        </div>

        {/* Graphique principal */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-headline text-lg text-primary">Évolution des ventes</h2>
            {/* Toggle Sales / ML Prediction */}
            <div className="flex bg-stone-100 rounded-lg p-1 text-xs">
              <button onClick={() => setChartMode('sales')}
                className={`px-3 py-1.5 rounded-md transition ${chartMode === 'sales' ? 'bg-white shadow-sm text-primary' : 'text-stone-500'}`}>
                📊 Ventes réelles
              </button>
              <button onClick={() => setChartMode('prediction')}
                className={`px-3 py-1.5 rounded-md transition ${chartMode === 'prediction' ? 'bg-white shadow-sm text-primary' : 'text-stone-500'}`}>
                🤖 Prédiction ML
              </button>
            </div>
          </div>

          {/* ── Mode ventes réelles : CA (barres) + commandes (ligne) sur double axe ── */}
          {chartMode === 'sales' && (
            <>
              {chartSalesData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={chartSalesData} margin={{ top: 5, right: 20, bottom: 5, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0ece8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    {/* Axe gauche : CA en DA */}
                    <YAxis
                      yAxisId="revenue"
                      orientation="left"
                      tick={{ fontSize: 10 }}
                      tickFormatter={v => v >= 1000 ? `${Math.round(v / 1000)}k` : v}
                      width={50}
                    />
                    {/* Axe droit : nombre de commandes */}
                    <YAxis
                      yAxisId="orders"
                      orientation="right"
                      tick={{ fontSize: 10 }}
                      width={35}
                      allowDecimals={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      yAxisId="revenue"
                      dataKey="revenue"
                      name="CA (DA)"
                      fill="#745757"
                      fillOpacity={0.8}
                      radius={[3, 3, 0, 0]}
                    />
                    <Line
                      yAxisId="orders"
                      type="monotone"
                      dataKey="orders"
                      name="Commandes"
                      stroke="#d97706"
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#d97706' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-48 flex items-center justify-center text-stone-300 flex-col gap-2">
                  <span className="material-symbols-outlined text-3xl">bar_chart</span>
                  <span className="text-sm">Aucune donnée pour cette période</span>
                </div>
              )}
              <div className="flex gap-4 mt-2 text-[10px] text-stone-400">
                <span className="flex items-center gap-1"><span className="inline-block w-3 h-2 bg-primary/80 rounded-sm" /> CA en DA (axe gauche)</span>
                <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-amber-500 rounded" /> Commandes (axe droit)</span>
              </div>
            </>
          )}

          {/* ── Mode prédiction ML : historique + prédictions futures ── */}
          {chartMode === 'prediction' && (
            <>
              {mlData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={mlData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                    <defs>
                      <linearGradient id="salesGradReal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#745757" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#745757" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0ece8" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => v >= 1000 ? `${Math.round(v / 1000)}k` : v} width={45} />
                    <Tooltip content={
                      ({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const isPredicted = payload[0]?.payload?.predicted;
                        return (
                          <div className="bg-white border border-stone-200 rounded-lg px-3 py-2 shadow-md text-sm">
                            <p className="text-stone-400 font-mono text-xs mb-1">{label}</p>
                            <p className={`font-semibold ${isPredicted ? 'text-amber-600' : 'text-primary'}`}>
                              {isPredicted ? '📊 Prédit : ' : '💰 Réel : '}
                              {fmt(payload[0].value)} DA
                            </p>
                            {isPredicted && <p className="text-[10px] text-stone-400 mt-0.5">Modèle WLR + saisonnalité</p>}
                          </div>
                        );
                      }
                    } />
                    {splitMonth && (
                      <ReferenceLine
                        x={splitMonth} stroke="#d97706" strokeDasharray="4 2"
                        label={{ value: 'Prédit →', position: 'insideTopRight', fontSize: 9, fill: '#d97706' }}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="amount"
                      stroke="#745757"
                      fill="url(#salesGradReal)"
                      strokeWidth={2}
                      name="CA"
                      dot={(props) => {
                        const { cx, cy, payload } = props;
                        return payload.predicted
                          ? <circle key={`pd-${cx}`} cx={cx} cy={cy} r={4} fill="#d97706" stroke="#fff" strokeWidth={1.5} />
                          : <circle key={`pd-${cx}`} cx={cx} cy={cy} r={3} fill="#745757" stroke="#fff" strokeWidth={1.5} />;
                      }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-48 flex items-center justify-center text-stone-300 flex-col gap-2">
                  <span className="material-symbols-outlined text-3xl">auto_awesome</span>
                  <span className="text-sm">Données insuffisantes pour le modèle ML</span>
                </div>
              )}
              <div className="flex gap-4 mt-2 text-[10px] text-stone-400">
                <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-primary rounded" /> Revenus réels</span>
                <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-amber-500 rounded" /> Prédictions ML</span>
              </div>
            </>
          )}
        </div>

        {/* Top produits */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
          <h2 className="font-headline text-lg text-primary mb-4">🏆 Meilleures ventes</h2>
          {topProducts.length > 0 ? (
            <div className="space-y-3">
              {topProducts.slice(0, 5).map((p, idx) => {
                const maxRevenue = topProducts[0]?.revenue || 1;
                const barWidth = Math.round((p.revenue / maxRevenue) * 100);
                return (
                  <div key={p._id} className="p-3 bg-stone-50 rounded-lg">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-3">
                        <span className={`text-sm font-bold w-6 text-center ${idx === 0 ? 'text-amber-500' : 'text-primary/40'}`}>
                          #{idx + 1}
                        </span>
                        <div>
                          <p className="font-medium text-sm">{p.name}</p>
                          {p.category && <p className="text-xs text-stone-400">{p.category}</p>}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary text-sm">{p.quantity} vendus</p>
                        <p className="text-xs text-stone-500">{fmt(p.revenue)} DA</p>
                      </div>
                    </div>
                    {/* Barre de progression relative */}
                    <div className="h-1 bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${idx === 0 ? 'bg-amber-400' : 'bg-primary/50'}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-stone-300 flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-3xl">emoji_events</span>
              <span className="text-sm">Aucune vente livrée pour le moment</span>
            </div>
          )}
        </div>
      </div>
    </SellerLayout>
  );
}