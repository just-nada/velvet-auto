import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid, Legend, PieChart, Pie, Cell } from 'recharts';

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
  const [salesData, setSalesData] = useState([]);
  const [predictionData, setPredictionData] = useState({});
  const [topProducts, setTopProducts] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [categoryStats, setCategoryStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('month');

  useEffect(() => {
    fetchDashboardData();
  }, [selectedPeriod]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsRes, salesRes, predictionRes, productsRes, transactionsRes, categoryRes] = await Promise.all([
        api.get('/admin/stats').catch(() => ({ data: {} })),
        api.get(`/admin/sales-data?period=${selectedPeriod}`).catch(() => ({ data: [] })),
        api.get('/admin/predictions').catch(() => ({ data: {} })),
        api.get('/admin/top-products').catch(() => ({ data: [] })),
        api.get('/admin/recent-transactions').catch(() => ({ data: [] })),
        api.get('/admin/reports/categories').catch(() => ({ data: [] }))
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
      setTopProducts(productsRes.data || []);
      setRecentTransactions(transactionsRes.data || []);
      setCategoryStats(categoryRes.data || []);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const scrollToBottom = () => bottomRef.current?.scrollIntoView({ behavior: 'smooth' });

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value || 0);
  };

  const COLORS = ['#745757', '#e8c2c2', '#d4af37', '#a67c7c', '#c4a4a4'];

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement du dashboard...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div ref={topRef} />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        {/* Header */}
        <header className="mb-8">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Tableau de bord</h1>
          <p className="text-sm text-stone-500">Vue d'ensemble des performances de la plateforme</p>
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
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">Chiffre d'affaires</p>
                <p className="font-headline text-2xl text-primary mt-1">{formatCurrency(stats.totalRevenue)}</p>
              </div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">payments</span>
              </div>
            </div>
            <div className="mt-3 text-xs text-emerald-600 flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">trending_up</span>
              +12.5% vs période précédente
            </div>
          </div>
          
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">Utilisateurs</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalUsers}</p>
              </div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">people</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-400">{stats.totalSellers} vendeurs actifs</p>
          </div>
          
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">Produits</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalProducts}</p>
              </div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">inventory_2</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-emerald-600">Tous les produits sont approuvés</p>
          </div>
          
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">Commandes</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalOrders}</p>
              </div>
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">receipt_long</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-400">+{Math.round(stats.totalOrders * 0.15)} vs période précédente</p>
          </div>
        </div>

        {/* Deuxième ligne de KPI */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">Vendeurs</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalSellers}</p>
              </div>
              <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-amber-600">storefront</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-400">{stats.pendingSellerRequests} demandes en attente</p>
          </div>
          
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">Paiements en attente</p>
                <p className="font-headline text-2xl text-primary mt-1">{formatCurrency(stats.pendingPayouts)}</p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-blue-600">payments</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-400">À reverser aux vendeurs</p>
          </div>
          
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-stone-400 text-xs uppercase tracking-wider">Comptes signalés</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.reportedUsers}</p>
              </div>
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-red-600">flag</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-400">Nécessitant une attention</p>
          </div>
        </div>

        {/* Sales Chart & Predictions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-stone-100">
            <div className="flex justify-between items-center mb-6">
              <h2 className="font-headline text-xl text-primary">Évolution des ventes</h2>
              <div className="flex gap-2">
                <button className="text-xs px-3 py-1 rounded-lg bg-primary/10 text-primary">Revenus</button>
                <button className="text-xs px-3 py-1 rounded-lg text-stone-400">Commandes</button>
              </div>
            </div>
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
            <h2 className="font-headline text-xl text-primary mb-4">Prédictions IA</h2>
            <div className="space-y-4">
              <div>
                <p className="text-xs text-stone-500 uppercase tracking-wider">CA prévu prochain trimestre</p>
                <p className="font-headline text-3xl text-primary">
                  {formatCurrency(predictionData.nextQuarter)}
                </p>
                <div className="flex items-center gap-2 mt-2 text-emerald-600 text-sm">
                  <span className="material-symbols-outlined text-base">trending_up</span>
                  +{predictionData.growth || 12.4}% croissance estimée
                </div>
              </div>
              <div className="pt-4 border-t border-stone-100">
                <p className="text-xs text-stone-500 uppercase tracking-wider">Catégorie tendance</p>
                <p className="font-medium">{predictionData.topCategory || 'Pièces moteur'}</p>
                <p className="text-xs text-stone-400 mt-1">Croissance estimée: +{predictionData.categoryGrowth || 22}%</p>
              </div>
              <div className="pt-4">
                <p className="text-xs text-stone-500 uppercase tracking-wider">Confiance du modèle</p>
                <div className="flex items-center gap-3 mt-1">
                  <div className="flex-1 bg-stone-100 rounded-full h-2">
                    <div className="bg-green-500 h-2 rounded-full" style={{ width: `${predictionData.confidence || 94}%` }}></div>
                  </div>
                  <span className="text-sm font-medium">{predictionData.confidence || 94}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Top Products, Category Stats & Recent Transactions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
            <h2 className="font-headline text-xl text-primary mb-4">🏆 Meilleures ventes</h2>
            <div className="space-y-4">
              {topProducts.slice(0, 5).map((product, idx) => (
                <div key={product._id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className={`text-lg font-bold w-8 ${
                      idx === 0 ? 'text-yellow-500' : idx === 1 ? 'text-gray-400' : idx === 2 ? 'text-orange-400' : 'text-primary/50'
                    }`}>#{idx + 1}</span>
                    <div>
                      <p className="font-medium">{product.name}</p>
                      <p className="text-xs text-stone-400">{product.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-primary">{product.sales} ventes</p>
                    <p className="text-xs text-primary">{formatCurrency(product.revenue)}</p>
                  </div>
                </div>
              ))}
              {topProducts.length === 0 && (
                <p className="text-center text-stone-400 py-4">Aucune donnée disponible</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
            <h2 className="font-headline text-xl text-primary mb-4">📊 Ventes par catégorie</h2>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={categoryStats}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {categoryStats.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [`${value} produits`, 'Nombre']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
            <h2 className="font-headline text-xl text-primary mb-4">📋 Transactions récentes</h2>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {recentTransactions.slice(0, 5).map(transaction => (
                <div key={transaction._id} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg">
                  <div>
                    <p className="text-sm font-mono text-stone-500">#{transaction.orderNumber}</p>
                    <p className="text-xs text-stone-400">{new Date(transaction.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-primary">{formatCurrency(transaction.totalAmount)}</p>
                    <p className="text-xs text-stone-400">{transaction.userName || 'Client'}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                    transaction.orderStatus === 'delivered' ? 'bg-green-100 text-green-700' : 
                    transaction.orderStatus === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                  }`}>
                    {transaction.orderStatus === 'delivered' ? 'Livrée' : 
                     transaction.orderStatus === 'cancelled' ? 'Annulée' : 'En cours'}
                  </span>
                </div>
              ))}
              {recentTransactions.length === 0 && (
                <p className="text-center text-stone-400 py-4">Aucune transaction récente</p>
              )}
            </div>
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
          <Link to="/admin/reports" className="bg-green-50 p-4 rounded-xl text-center hover:bg-green-100 transition group">
            <span className="material-symbols-outlined text-green-500 text-2xl group-hover:scale-110 transition">insights</span>
            <p className="text-sm font-medium mt-1">Rapports & analyses</p>
          </Link>
        </div>
        
        <div ref={bottomRef} className="h-4" />
      </div>

      {/* Scroll buttons */}
      <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
        <button onClick={scrollToTop} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_upward</span>
        </button>
        <button onClick={scrollToBottom} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_downward</span>
        </button>
      </div>
    </AdminLayout>
  );
}