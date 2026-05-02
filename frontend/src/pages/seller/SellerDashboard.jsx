// pages/seller/SellerDashboard.jsx
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import SellerLayout from './SellerLayout';
import api from '../../services/api';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  ResponsiveContainer, ReferenceLine
} from 'recharts';

const COMMISSION_RATE = 15;

// ─── Tooltip personnalisé ────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const isPredicted = payload[0]?.payload?.predicted;
  const fmt = v => new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0 }).format(v) + ' DA';
  return (
    <div className="bg-white border border-stone-200 rounded-lg px-3 py-2 shadow-md text-sm">
      <p className="text-stone-400 font-mono text-xs mb-1">{label}</p>
      <p className={`font-semibold ${isPredicted ? 'text-amber-600' : 'text-primary'}`}>
        {isPredicted ? '📊 Prédit : ' : '💰 Réel : '}{fmt(payload[0].value)}
      </p>
      {isPredicted && <p className="text-[10px] text-stone-400 mt-0.5">Modèle WLR + saisonnalité</p>}
    </div>
  );
};

export default function SellerDashboard() {
  const bottomRef = useRef(null);

  const [stats, setStats] = useState({ totalProducts: 0, totalOrders: 0, totalRevenue: 0, pendingOrders: 0, shippedOrders: 0, deliveredOrders: 0, cancelledOrders: 0 });
  const [recentOrders, setRecentOrders] = useState([]);
  const [mlPredictions, setMlPredictions] = useState(null);
  const [simplePredictions, setSimplePredictions] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('month');

  useEffect(() => { fetchDashboardData(); }, [selectedPeriod]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsRes, ordersRes, mlRes, simpleRes, topRes, recRes] = await Promise.all([
        api.get('/seller/stats').catch(e => { console.error('stats:', e?.response?.data); return { data: {} }; }),
        api.get('/seller/recent-orders').catch(() => ({ data: [] })),
        api.get('/seller/ml-predictions').catch(e => { console.error('ml:', e?.response?.data); return { data: null }; }),
        api.get('/seller/predictions').catch(() => ({ data: null })),
        api.get('/seller/top-products').catch(() => ({ data: [] })),
        api.get('/seller/recommendations').catch(() => ({ data: [] }))
      ]);

      setStats({
        totalProducts: statsRes.data.totalProducts || 0,
        totalOrders: statsRes.data.totalOrders || 0,
        totalRevenue: statsRes.data.totalRevenue || 0,
        pendingOrders: statsRes.data.pendingOrders || 0,
        shippedOrders: statsRes.data.shippedOrders || 0,
        deliveredOrders: statsRes.data.deliveredOrders || 0,
        cancelledOrders: statsRes.data.cancelledOrders || 0
      });
      setRecentOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);
      setMlPredictions(mlRes.data);
      setSimplePredictions(simpleRes.data);
      setTopProducts(Array.isArray(topRes.data) ? topRes.data : []);
      setRecommendations(Array.isArray(recRes.data) ? recRes.data : []);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const fmt = (p) => new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(p || 0);
  const estimatedCommission = stats.totalRevenue * COMMISSION_RATE / 100;
  const estimatedNet = stats.totalRevenue - estimatedCommission;

  // Données graphique ML
  const chartData = mlPredictions?.chartData || [];
  const firstPredictedIndex = chartData.findIndex(d => d.predicted);
  const splitMonth = firstPredictedIndex > 0 ? chartData[firstPredictedIndex].month : null;

  // Tendance
  const growthRate = mlPredictions?.summary?.growthRate ?? simplePredictions?.growthRate ?? 0;
  const trendColor = growthRate > 5 ? 'text-green-600' : growthRate < -5 ? 'text-red-500' : 'text-stone-500';
  const trendLabel = growthRate > 5 ? `↗ +${growthRate}%` : growthRate < -5 ? `↘ ${growthRate}%` : '→ Stable';

  // Icône recommandation
  const recIcon = (type) => ({
    orders: 'receipt_long', stock: 'inventory', products: 'inventory_2',
    trend: 'trending_up', info: 'info'
  }[type] || 'auto_awesome');

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          <p className="text-stone-500 ml-3">Chargement de votre tableau de bord...</p>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div className="p-6">
        <header className="mb-8">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Dashboard Vendeur</h1>
          <p className="text-sm text-stone-500 mt-1">Bienvenue dans votre espace de vente</p>
        </header>

        {/* Period Selector */}
        <div className="flex justify-end mb-6">
          <div className="flex bg-stone-100 rounded-lg p-1">
            {['week', 'month', 'year'].map(period => (
              <button key={period} onClick={() => setSelectedPeriod(period)}
                className={`px-4 py-1.5 text-sm rounded-md transition ${selectedPeriod === period ? 'bg-white shadow-sm text-primary' : 'text-stone-500'}`}>
                {period === 'week' ? 'Semaine' : period === 'month' ? 'Mois' : 'Année'}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">Mes produits</p><p className="font-headline text-2xl text-primary mt-1">{stats.totalProducts}</p></div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-primary">inventory_2</span></div>
            </div>
            <Link to="/seller/products" className="mt-3 text-xs text-primary hover:underline inline-block">Gérer mes produits →</Link>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">Commandes</p><p className="font-headline text-2xl text-primary mt-1">{stats.totalOrders}</p></div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-primary">receipt_long</span></div>
            </div>
            <div className="mt-3 text-xs text-stone-400">
              {stats.pendingOrders} en attente · {stats.shippedOrders} expédiées · {stats.deliveredOrders} livrées
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">CA brut</p><p className="font-headline text-2xl text-primary mt-1">{fmt(stats.totalRevenue)} DA</p></div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-primary">payments</span></div>
            </div>
            <div className="mt-3 text-xs text-stone-400">Commission : {fmt(estimatedCommission)} DA</div>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">Net à recevoir</p><p className="font-headline text-2xl text-green-600 mt-1">{fmt(estimatedNet)} DA</p></div>
              <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-green-600">account_balance_wallet</span></div>
            </div>
            <div className="mt-3 text-xs text-stone-400">Après commission {COMMISSION_RATE}%</div>
          </div>
        </div>

        {/* ML Prediction Chart + Insights */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          
          {/* Graphique ML */}
          <div className="lg:col-span-2 bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 shadow-sm border border-primary/10">
            <div className="flex items-center justify-between mb-1">
              <div className="inline-flex items-center px-3 py-1 bg-primary/10 rounded-full text-primary text-[10px] font-bold uppercase tracking-widest">
                🤖 IA Prédictive — WLR
              </div>
              <span className={`text-xs font-semibold ${trendColor}`}>{trendLabel}</span>
            </div>
            <h2 className="font-headline text-xl text-primary mb-1">Prédiction de revenus</h2>
            <p className="text-sm text-stone-600 mb-1">
              Prochain trimestre estimé : <strong className="text-primary">{fmt(mlPredictions?.summary?.totalPredicted || simplePredictions?.nextPeriodRevenue || 0)} DA</strong>
              {' · '}Moy. mensuelle : <strong>{fmt(mlPredictions?.summary?.monthlyAvg || 0)} DA</strong>
            </p>
            <p className="text-xs text-stone-400 mb-4 italic">{mlPredictions?.modelInfo || 'Modèle WLR + saisonnalité'}</p>

            {chartData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={chartData} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="sellerGradReal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#745757" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#745757" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0ece8" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => v > 0 ? `${Math.round(v / 1000)}k` : '0'} width={40} />
                    <Tooltip content={<CustomTooltip />} />
                    {splitMonth && (
                      <ReferenceLine x={splitMonth} stroke="#d97706" strokeDasharray="4 2"
                        label={{ value: 'Prédit', position: 'top', fontSize: 9, fill: '#d97706' }} />
                    )}
                    <Area type="monotone" dataKey="amount" stroke="#745757" fill="url(#sellerGradReal)" strokeWidth={2}
                      dot={(props) => {
                        const { cx, cy, payload } = props;
                        return payload.predicted
                          ? <circle key={`d-${cx}`} cx={cx} cy={cy} r={3} fill="#d97706" stroke="#fff" strokeWidth={1.5} />
                          : <circle key={`d-${cx}`} cx={cx} cy={cy} r={2.5} fill="#745757" stroke="#fff" strokeWidth={1.5} />;
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
                <div className="flex gap-4 mt-2 text-[10px] text-stone-400">
                  <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-primary rounded" /> Revenus réels</span>
                  <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-amber-500 rounded" /> Prédictions ML</span>
                </div>
              </>
            ) : (
              <div className="h-48 flex items-center justify-center text-stone-300 text-sm flex-col gap-2">
                <span className="material-symbols-outlined text-3xl">bar_chart</span>
                Passez vos premières ventes pour activer les prédictions
              </div>
            )}
          </div>

          {/* Insights ML */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 flex flex-col gap-5">
            <h2 className="font-headline text-lg text-primary">🧠 Insights ML</h2>

            <div>
              <p className="text-xs text-stone-400 uppercase tracking-wider mb-1">CA prédit (trimestre)</p>
              <p className="font-headline text-2xl text-primary">
                {fmt(mlPredictions?.summary?.totalPredicted || simplePredictions?.nextPeriodRevenue || 0)} DA
              </p>
            </div>

            <div>
              <p className="text-xs text-stone-400 uppercase tracking-wider mb-1">Confiance du modèle</p>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-stone-100 rounded-full h-2">
                  <div className="bg-green-500 h-2 rounded-full transition-all"
                    style={{ width: `${mlPredictions?.summary?.confidence || simplePredictions?.confidence || 0}%` }} />
                </div>
                <span className="text-sm font-medium text-stone-600">
                  {mlPredictions?.summary?.confidence || simplePredictions?.confidence || 0}%
                </span>
              </div>
            </div>

            {mlPredictions?.insights?.bestCategory && (
              <div className="border-t border-stone-100 pt-4">
                <p className="text-xs text-stone-400 uppercase tracking-wider mb-1">Catégorie tendance</p>
                <p className="font-medium">{mlPredictions.insights.bestCategory}</p>
                <p className="text-xs text-stone-400 mt-0.5">Meilleure performance</p>
              </div>
            )}

            {mlPredictions?.insights?.bestDay && (
              <div className="border-t border-stone-100 pt-4">
                <p className="text-xs text-stone-400 uppercase tracking-wider mb-1">Jour de pointe</p>
                <p className="font-medium capitalize">{mlPredictions.insights.bestDay}</p>
                <p className="text-xs text-stone-400 mt-0.5">Optimisez vos stocks ce jour</p>
              </div>
            )}
          </div>
        </div>

        {/* Recommandations IA */}
        {recommendations.length > 0 && (
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-8">
            <div className="flex items-center gap-2 mb-4">
              <span className="material-symbols-outlined text-primary">lightbulb</span>
              <h2 className="font-headline text-lg text-primary">Recommandations personnalisées</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recommendations.slice(0, 4).map((rec, idx) => (
                <div key={idx} className={`flex items-start gap-3 p-3 rounded-lg ${
                  rec.priority === 'high' ? 'bg-red-50 border border-red-100' :
                  rec.priority === 'medium' ? 'bg-amber-50 border border-amber-100' :
                  'bg-stone-50'
                }`}>
                  <span className={`material-symbols-outlined text-sm mt-0.5 ${
                    rec.priority === 'high' ? 'text-red-500' :
                    rec.priority === 'medium' ? 'text-amber-500' : 'text-primary'
                  }`}>{recIcon(rec.type)}</span>
                  <div>
                    <p className="font-medium text-sm">{rec.title}</p>
                    <p className="text-xs text-stone-500 mt-0.5">{rec.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Commandes récentes */}
        <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden mb-8">
          <div className="px-6 py-4 border-b border-stone-100 flex justify-between items-center">
            <h2 className="font-headline text-lg text-primary">Commandes récentes</h2>
            <Link to="/seller/orders" className="text-xs text-primary hover:underline">Voir toutes →</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr className="text-left text-xs uppercase tracking-wider text-stone-500">
                  <th className="px-6 py-3">N° commande</th>
                  <th className="px-6 py-3">Client</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Montant</th>
                  <th className="px-6 py-3">Commission</th>
                  <th className="px-6 py-3">Net</th>
                  <th className="px-6 py-3">Statut</th>
                  <th className="px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentOrders.length === 0 ? (
                  <tr><td colSpan="8" className="px-6 py-8 text-center text-stone-400">Aucune commande récente</td></tr>
                ) : (
                  recentOrders.slice(0, 5).map(order => {
                    const commission = (order.totalAmount || 0) * COMMISSION_RATE / 100;
                    const netAmount = (order.totalAmount || 0) - commission;
                    return (
                      <tr key={order._id} className="hover:bg-stone-50 transition">
                        <td className="px-6 py-3 font-mono text-sm">#{order.orderNumber?.slice(-8) || order._id?.slice(-8)}</td>
                        <td className="px-6 py-3">{order.userName || 'Client'}</td>
                        <td className="px-6 py-3 text-sm">{new Date(order.createdAt).toLocaleDateString('fr-FR')}</td>
                        <td className="px-6 py-3 font-bold text-primary">{fmt(order.totalAmount)} DA</td>
                        <td className="px-6 py-3 text-amber-600">{fmt(commission)} DA</td>
                        <td className="px-6 py-3 text-green-600">{fmt(netAmount)} DA</td>
                        <td className="px-6 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                            order.orderStatus === 'delivered' ? 'bg-green-100 text-green-700' :
                            order.orderStatus === 'shipped' ? 'bg-blue-100 text-blue-700' :
                            order.orderStatus === 'processing' ? 'bg-purple-100 text-purple-700' :
                            order.orderStatus === 'cancelled' ? 'bg-red-100 text-red-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                            {order.orderStatus === 'delivered' ? 'Livrée' :
                             order.orderStatus === 'shipped' ? 'Expédiée' :
                             order.orderStatus === 'processing' ? 'En traitement' :
                             order.orderStatus === 'cancelled' ? 'Annulée' : 'En attente'}
                          </span>
                        </td>
                        <td className="px-6 py-3">
                          <Link to={`/seller/orders/${order._id}`} className="text-primary text-sm hover:underline">Voir détails</Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actions rapides */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link to="/seller/products/new" className="bg-primary/5 p-4 rounded-xl text-center hover:bg-primary/10 transition group">
            <span className="material-symbols-outlined text-primary text-2xl group-hover:scale-110 transition block">add</span>
            <p className="text-sm font-medium mt-1">Ajouter un produit</p>
          </Link>
          <Link to="/seller/stock" className="bg-blue-50 p-4 rounded-xl text-center hover:bg-blue-100 transition group">
            <span className="material-symbols-outlined text-blue-500 text-2xl group-hover:scale-110 transition block">inventory</span>
            <p className="text-sm font-medium mt-1">Gérer le stock</p>
          </Link>
          <Link to="/seller/orders" className="bg-amber-50 p-4 rounded-xl text-center hover:bg-amber-100 transition group">
            <span className="material-symbols-outlined text-amber-500 text-2xl group-hover:scale-110 transition block">receipt_long</span>
            <p className="text-sm font-medium mt-1">Commandes</p>
          </Link>
          <Link to="/seller/sales" className="bg-purple-50 p-4 rounded-xl text-center hover:bg-purple-100 transition group">
            <span className="material-symbols-outlined text-purple-500 text-2xl group-hover:scale-110 transition block">bar_chart</span>
            <p className="text-sm font-medium mt-1">Mes ventes</p>
          </Link>
        </div>

        <div ref={bottomRef} className="h-4" />
        <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
            <span className="material-symbols-outlined text-base">arrow_upward</span>
          </button>
          <button onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
            <span className="material-symbols-outlined text-base">arrow_downward</span>
          </button>
        </div>
      </div>
    </SellerLayout>
  );
}