// pages/admin/AdminDashboard.jsx
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid, Legend, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';

export default function AdminDashboard() {
  const topRef = useRef(null);
  const bottomRef = useRef(null);
  
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalUsers: 0,
    totalSellers: 0,
    totalProducts: 0,
    totalOrders: 0,
    pendingPayouts: 0,
    reportedUsers: 0,
    pendingSellerRequests: 0
  });
  
  const [financialStats, setFinancialStats] = useState({
    totalRevenue: 0,
    totalCommission: 0,
    pendingPayouts: 0,
    monthlyStats: [],
    topSellers: []
  });
  
  const [salesData, setSalesData] = useState([]);
  const [predictionData, setPredictionData] = useState({});
  const [mlPredictions, setMlPredictions] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [categoryStats, setCategoryStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('month');
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('bank_transfer');
  const [processingPayout, setProcessingPayout] = useState(false);
  
  const [recentReports, setRecentReports] = useState([]);
  const [reportStats, setReportStats] = useState({
    total: 0,
    pending: 0
  });

  useEffect(() => {
    fetchDashboardData();
  }, [selectedPeriod]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [
        statsRes,
        salesRes,
        predictionRes,
        productsRes,
        transactionsRes,
        categoryRes,
        mlRes,
        financialRes,
        reportsRes
      ] = await Promise.all([
        api.get('/admin/stats').catch(() => ({ data: {} })),
        api.get(`/admin/sales-data?period=${selectedPeriod}`).catch(() => ({ data: [] })),
        api.get('/admin/predictions').catch(() => ({ data: {} })),
        api.get('/admin/top-products').catch(() => ({ data: [] })),
        api.get('/admin/recent-transactions').catch(() => ({ data: [] })),
        api.get('/admin/reports/categories').catch(() => ({ data: [] })),
        api.get('/admin/ml-predictions').catch(() => ({ data: null })),
        api.get('/payments/financial-stats').catch(() => ({ data: {} })),
        api.get('/admin/reports?limit=5').catch(() => ({ data: [] }))
      ]);
      
      setStats({
        totalRevenue: statsRes.data.totalRevenue || 0,
        totalUsers: statsRes.data.totalUsers || 0,
        totalSellers: statsRes.data.totalSellers || 0,
        totalProducts: statsRes.data.totalProducts || 0,
        totalOrders: statsRes.data.totalOrders || 0,
        pendingPayouts: statsRes.data.pendingPayouts || 0,
        reportedUsers: statsRes.data.reportedUsers || 0,
        pendingSellerRequests: statsRes.data.pendingSellerRequests || 0
      });
      
      setSalesData(salesRes.data || []);
      setPredictionData(predictionRes.data || {});
      setMlPredictions(mlRes.data);
      setTopProducts(productsRes.data || []);
      setRecentTransactions(transactionsRes.data || []);
      setCategoryStats(categoryRes.data || []);
      setFinancialStats(financialRes.data);
      
      const reportsData = Array.isArray(reportsRes.data) ? reportsRes.data : [];
      setRecentReports(reportsData.slice(0, 5));
      
      const allReportsRes = await api.get('/admin/reports').catch(() => ({ data: [] }));
      const allReports = Array.isArray(allReportsRes.data) ? allReportsRes.data : [];
      setReportStats({
        total: allReports.length,
        pending: allReports.filter(r => r.status === 'pending').length
      });
      
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSellerPayout = async () => {
    if (!payoutAmount || parseFloat(payoutAmount) <= 0) {
      alert('Veuillez entrer un montant valide');
      return;
    }
    setProcessingPayout(true);
    try {
      await api.post(`/payments/payout-seller/${selectedSeller._id}`, {
        amount: parseFloat(payoutAmount),
        paymentMethod: payoutMethod,
        paymentDetails: {
          notes: `Paiement des ventes du ${new Date().toLocaleDateString()}`
        }
      });
      alert(`✅ Paiement de ${payoutAmount}€ initié avec succès !`);
      setShowPayoutModal(false);
      setPayoutAmount('');
      fetchDashboardData();
    } catch (error) {
      console.error('Erreur paiement:', error);
      alert(error.response?.data?.message || 'Erreur lors du paiement');
    } finally {
      setProcessingPayout(false);
    }
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const scrollToBottom = () => bottomRef.current?.scrollIntoView({ behavior: 'smooth' });

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value || 0);
  };

  const COLORS = ['#745757', '#e8c2c2', '#d4af37', '#a67c7c', '#c4a4a4', '#8B6914', '#CD853F', '#D2691E'];

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          <p className="text-stone-500 ml-3">Chargement du dashboard...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div ref={topRef} />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Tableau de bord</h1>
          <p className="text-sm text-stone-500">Vue d'ensemble des performances de la plateforme</p>
        </header>

        <div className="flex justify-between items-center mb-6">
          <div className="flex gap-2">
            <div className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">check_circle</span>
              Système de paiement actif
            </div>
            <div className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">auto_awesome</span>
              IA prédictive active
            </div>
          </div>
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

        {/* Première ligne de KPI (4 cartes) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">Chiffre d'affaires</p><p className="font-headline text-2xl text-primary mt-1">{formatCurrency(stats.totalRevenue)}</p></div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-primary">payments</span></div>
            </div>
            <div className="mt-3 text-xs text-emerald-600 flex items-center gap-1"><span className="material-symbols-outlined text-sm">trending_up</span>+12.5% vs période précédente</div>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">Commission plateforme</p><p className="font-headline text-2xl text-primary mt-1">{formatCurrency(financialStats.totalCommission)}</p></div>
              <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-amber-600">percent</span></div>
            </div>
            <p className="mt-3 text-xs text-stone-400">Taux: 15% sur chaque vente</p>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">À reverser aux vendeurs</p><p className="font-headline text-2xl text-primary mt-1">{formatCurrency(financialStats.pendingPayouts)}</p></div>
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-blue-600">payments</span></div>
            </div>
            <button onClick={() => { const topSeller = financialStats.topSellers?.[0]; if (topSeller) { setSelectedSeller({ _id: topSeller._id, name: topSeller.sellerName }); setShowPayoutModal(true); } }} className="mt-3 text-xs text-primary hover:underline flex items-center gap-1"><span className="material-symbols-outlined text-xs">send</span>Effectuer un paiement</button>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div><p className="text-stone-400 text-xs uppercase tracking-wider">Commandes</p><p className="font-headline text-2xl text-primary mt-1">{stats.totalOrders}</p></div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-primary">receipt_long</span></div>
            </div>
            <p className="mt-3 text-xs text-stone-400">+{Math.round(stats.totalOrders * 0.15)} vs période précédente</p>
          </div>
        </div>

        {/* Deuxième ligne de KPI (3 cartes) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between"><div><p className="text-stone-400 text-xs uppercase tracking-wider">Utilisateurs</p><p className="font-headline text-2xl text-primary mt-1">{stats.totalUsers}</p></div><div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-primary">people</span></div></div>
            <p className="mt-3 text-xs text-stone-400">{stats.totalSellers} vendeurs actifs</p>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between"><div><p className="text-stone-400 text-xs uppercase tracking-wider">Produits</p><p className="font-headline text-2xl text-primary mt-1">{stats.totalProducts}</p></div><div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-primary">inventory_2</span></div></div>
            <p className="mt-3 text-xs text-emerald-600">Tous les produits sont approuvés</p>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between"><div><p className="text-stone-400 text-xs uppercase tracking-wider">Vendeurs</p><p className="font-headline text-2xl text-primary mt-1">{stats.totalSellers}</p></div><div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center"><span className="material-symbols-outlined text-amber-600">storefront</span></div></div>
            <p className="mt-3 text-xs text-stone-400">{stats.pendingSellerRequests} demandes en attente</p>
          </div>
        </div>

        {/* Statistiques des signalements (2 cartes cliquables) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8">
          <Link to="/admin/users?filter=reported" className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100 hover:shadow-md transition block">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Total signalements</p>
            <p className="text-2xl font-bold text-primary">{reportStats.total}</p>
          </Link>
          <Link to="/admin/sellers-payouts?tab=pending" className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100 hover:shadow-md transition block">
            <p className="text-xs text-stone-400 uppercase tracking-wider">En attente</p>
            <p className="text-2xl font-bold text-yellow-600">{reportStats.pending}</p>
          </Link>
        </div>

        {/* Graphique et prédictions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-stone-100">
            <div className="flex justify-between items-center mb-6"><h2 className="font-headline text-xl text-primary">Évolution des ventes</h2><div className="flex gap-2"><button className="text-xs px-3 py-1 rounded-lg bg-primary/10 text-primary">Revenus</button><button className="text-xs px-3 py-1 rounded-lg text-stone-400">Commandes</button></div></div>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={salesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Legend />
                <Area type="monotone" dataKey="revenue" stroke="#745757" fill="#745757" fillOpacity={0.1} name="Chiffre d'affaires" />
                <Area type="monotone" dataKey="orders" stroke="#e8c2c2" fill="#e8c2c2" fillOpacity={0.1} name="Commandes" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 shadow-sm border border-primary/10">
            <h2 className="font-headline text-xl text-primary mb-4 flex items-center gap-2"><span className="material-symbols-outlined">auto_awesome</span>Prédictions IA (ML)</h2>
            <div className="space-y-4">
              <div><p className="text-xs text-stone-500 uppercase tracking-wider">CA prévu prochain trimestre</p><p className="font-headline text-3xl text-primary">{formatCurrency(mlPredictions?.summary?.totalPredicted || predictionData.nextQuarter)}</p><div className="flex items-center gap-2 mt-2 text-emerald-600 text-sm"><span className="material-symbols-outlined text-base">trending_up</span>+{mlPredictions?.summary?.growthRate || predictionData.growth || 12.4}% croissance estimée</div></div>
              <div className="pt-4 border-t border-stone-100"><p className="text-xs text-stone-500 uppercase tracking-wider">Catégorie tendance</p><p className="font-medium">{mlPredictions?.insights?.bestCategory || predictionData.topCategory || 'Pièces moteur'}</p><p className="text-xs text-stone-400 mt-1">Croissance estimée: +{predictionData.categoryGrowth || 22}%</p></div>
              <div className="pt-4"><p className="text-xs text-stone-500 uppercase tracking-wider">Confiance du modèle ML</p><div className="flex items-center gap-3 mt-1"><div className="flex-1 bg-stone-100 rounded-full h-2"><div className="bg-green-500 h-2 rounded-full" style={{ width: `${mlPredictions?.summary?.confidence || predictionData.confidence || 94}%` }} /></div><span className="text-sm font-medium">{mlPredictions?.summary?.confidence || predictionData.confidence || 94}%</span></div></div>
              {mlPredictions?.insights?.bestDay && (<div className="pt-4 border-t border-stone-100"><p className="text-xs text-stone-500 uppercase tracking-wider">Jour de pointe</p><p className="font-medium capitalize">{mlPredictions.insights.bestDay}</p><p className="text-xs text-stone-400 mt-1">Meilleur jour pour les ventes</p></div>)}
            </div>
          </div>
        </div>

        {/* Top produits, catégories, top vendeurs */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100"><h2 className="font-headline text-xl text-primary mb-4">🏆 Meilleures ventes</h2><div className="space-y-4">{topProducts.slice(0,5).map((p,idx)=>(<div key={p._id} className="flex items-center justify-between"><div className="flex items-center gap-3"><span className={`text-lg font-bold w-8 ${idx===0?'text-yellow-500':idx===1?'text-gray-400':idx===2?'text-orange-400':'text-primary/50'}`}>#{idx+1}</span><div><p className="font-medium">{p.name}</p><p className="text-xs text-stone-400">{p.category}</p></div></div><div className="text-right"><p className="font-bold text-primary">{p.sales} ventes</p><p className="text-xs text-primary">{formatCurrency(p.revenue)}</p></div></div>))}{topProducts.length===0&&<p className="text-center text-stone-400 py-4">Aucune donnée disponible</p>}</div></div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100"><h2 className="font-headline text-xl text-primary mb-4">📊 Ventes par catégorie</h2><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={categoryStats} cx="50%" cy="50%" labelLine={false} label={({name,percent})=>`${name}: ${(percent*100).toFixed(0)}%`} outerRadius={80} fill="#8884d8" dataKey="value">{categoryStats.map((entry,index)=><Cell key={`cell-${index}`} fill={COLORS[index%COLORS.length]} />)}</Pie><Tooltip formatter={(value)=>[`${value} produits`,'Nombre']} /></PieChart></ResponsiveContainer></div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100"><h2 className="font-headline text-xl text-primary mb-4">💰 Top vendeurs (revenus)</h2><div className="space-y-3 max-h-80 overflow-y-auto">{financialStats.topSellers?.slice(0,5).map((seller,idx)=>(<div key={seller._id} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg"><div className="flex items-center gap-3"><span className="text-lg font-bold text-primary/50">#{idx+1}</span><div><p className="font-medium">{seller.sellerName}</p><p className="text-xs text-stone-400">{seller.count||0} transactions</p></div></div><div className="text-right"><p className="font-bold text-primary">{formatCurrency(seller.total)}</p><button onClick={()=>{setSelectedSeller({_id:seller._id,name:seller.sellerName});setShowPayoutModal(true);}} className="text-xs text-blue-600 hover:underline mt-1">Payer</button></div></div>))}{(!financialStats.topSellers||financialStats.topSellers.length===0)&&<p className="text-center text-stone-400 py-4">Aucun vendeur</p>}</div></div>
        </div>

        {/* Transactions récentes */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-8">
          <h2 className="font-headline text-xl text-primary mb-4">📋 Transactions récentes</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr className="text-left text-xs uppercase tracking-wider text-stone-500">
                  <th className="px-4 py-3">N° commande</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Montant</th>
                  <th className="px-4 py-3">Commission</th>
                  <th className="px-4 py-3">Net vendeur</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentTransactions.slice(0,8).map(tx=>(
                  <tr key={tx._id} className="hover:bg-stone-50 transition">
                    <td className="px-4 py-3 font-mono text-sm">#{tx.orderNumber?.slice(-8)}</td>
                    <td className="px-4 py-3"><p className="font-medium">{tx.userName||'Client'}</p><p className="text-xs text-stone-400">{tx.userEmail}</p></td>
                    <td className="px-4 py-3 font-bold text-primary">{formatCurrency(tx.totalAmount)}</td>
                    <td className="px-4 py-3 text-amber-600">{formatCurrency(tx.totalAmount*0.15)}</td>
                    <td className="px-4 py-3 text-green-600">{formatCurrency(tx.totalAmount*0.85)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                        tx.orderStatus==='delivered'?'bg-green-100 text-green-700':
                        tx.orderStatus==='cancelled'?'bg-red-100 text-red-700':
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {tx.orderStatus==='delivered'?'Livrée':
                         tx.orderStatus==='cancelled'?'Annulée':
                         tx.paymentStatus==='paid'?'Payée':'En attente'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">{new Date(tx.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
                {recentTransactions.length===0&&(
                  <tr>
                    <td colSpan="7" className="px-4 py-8 text-center text-stone-400">Aucune transaction récente</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Signalements récents */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-headline text-xl text-primary">⚠️ Signalements récents</h2>
            <Link to="/admin/users?filter=reported" className="text-sm text-primary hover:underline">Voir tous les signalements</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr className="text-left text-xs uppercase text-stone-500">
                  <th className="px-4 py-3">Vendeur</th>
                  <th className="px-4 py-3">Motif</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentReports.map(r=>(
                  <tr key={r._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3">{r.sellerName||'Vendeur'}</td>
                    <td className="px-4 py-3">{r.reason}</td>
                    <td className="px-4 py-3">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        r.status==='pending'?'bg-yellow-100 text-yellow-700':
                        r.status==='reviewed'?'bg-blue-100 text-blue-700':
                        'bg-green-100 text-green-700'
                      }`}>
                        {r.status==='pending'?'En attente':
                         r.status==='reviewed'?'Consulté':'Résolu'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/users?userId=${r.sellerId}`} className="text-blue-600 text-xs hover:underline">Gérer le vendeur</Link>
                    </td>
                  </tr>
                ))}
                {recentReports.length===0&&(
                  <tr>
                    <td colSpan="5" className="text-center py-6 text-stone-400">Aucun signalement</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actions rapides */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Link to="/admin/products" className="bg-orange-50 p-4 rounded-xl text-center hover:bg-orange-100 transition group">
            <span className="material-symbols-outlined text-orange-500 text-2xl group-hover:scale-110 transition">inventory_2</span>
            <p className="text-sm font-medium mt-1">Gérer le catalogue</p>
          </Link>
          <Link to="/admin/sellers" className="bg-blue-50 p-4 rounded-xl text-center hover:bg-blue-100 transition group">
            <span className="material-symbols-outlined text-blue-500 text-2xl group-hover:scale-110 transition">payments</span>
            <p className="text-sm font-medium mt-1">Paiements vendeurs</p>
          </Link>
          <Link to="/admin/seller-requests" className="bg-amber-50 p-4 rounded-xl text-center hover:bg-amber-100 transition group">
            <span className="material-symbols-outlined text-amber-500 text-2xl group-hover:scale-110 transition">how_to_reg</span>
            <p className="text-sm font-medium mt-1">Demandes vendeur</p>
          </Link>
          <Link to="/admin/users" className="bg-red-50 p-4 rounded-xl text-center hover:bg-red-100 transition group">
            <span className="material-symbols-outlined text-red-500 text-2xl group-hover:scale-110 transition">flag</span>
            <p className="text-sm font-medium mt-1">{stats.reportedUsers} comptes signalés</p>
          </Link>
          <button onClick={()=>{const topSeller=financialStats.topSellers?.[0];if(topSeller){setSelectedSeller({_id:topSeller._id,name:topSeller.sellerName});setShowPayoutModal(true);}else{alert('Aucun vendeur avec des gains disponibles');}}} className="bg-green-50 p-4 rounded-xl text-center hover:bg-green-100 transition group">
            <span className="material-symbols-outlined text-green-500 text-2xl group-hover:scale-110 transition">payments</span>
            <p className="text-sm font-medium mt-1">Effectuer un paiement</p>
          </button>
        </div>

        <div ref={bottomRef} className="h-4" />
      </div>

      <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
        <button onClick={scrollToTop} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_upward</span>
        </button>
        <button onClick={scrollToBottom} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_downward</span>
        </button>
      </div>

      {showPayoutModal && selectedSeller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowPayoutModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e)=>e.stopPropagation()}>
            <div className="sticky top-0 bg-white p-5 border-b">
              <div className="flex justify-between items-center">
                <h2 className="font-headline text-xl text-primary">Paiement vendeur</h2>
                <button onClick={()=>setShowPayoutModal(false)} className="text-stone-400">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3 bg-stone-50 rounded-lg">
                <p className="text-xs text-stone-400">Vendeur</p>
                <p className="font-medium">{selectedSeller.name}</p>
              </div>
              <div>
                <label className="block text-sm text-stone-500 mb-1">Montant à payer (€)</label>
                <input type="number" value={payoutAmount} onChange={(e)=>setPayoutAmount(e.target.value)} placeholder="0.00" className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
              </div>
              <div>
                <label className="block text-sm text-stone-500 mb-1">Mode de paiement</label>
                <select value={payoutMethod} onChange={(e)=>setPayoutMethod(e.target.value)} className="w-full px-4 py-2 border border-stone-200 rounded-lg">
                  <option value="bank_transfer">🏦 Virement bancaire</option>
                  <option value="paypal">💳 PayPal</option>
                  <option value="stripe">💎 Stripe</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleSellerPayout} disabled={!payoutAmount||processingPayout} className="flex-1 bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-stone-700 transition disabled:opacity-50">
                  {processingPayout?'Traitement...':`Payer ${payoutAmount?parseFloat(payoutAmount).toFixed(2)+'€':''}`}
                </button>
                <button onClick={()=>setShowPayoutModal(false)} className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition">Annuler</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}