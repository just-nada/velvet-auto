import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import { 
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, BarChart, Bar, CartesianGrid, 
  AreaChart, Area, ComposedChart, Legend
} from 'recharts';

export default function AdminReports() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState('month');
  const [salesData, setSalesData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [topSellers, setTopSellers] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [predictionData, setPredictionData] = useState(null);
  const [customerStats, setCustomerStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [revenueData, setRevenueData] = useState([]);
  const [dailyStats, setDailyStats] = useState([]);
  const [growthRate, setGrowthRate] = useState(0);
  const [conversionRate, setConversionRate] = useState(0);
  const [avgOrderValue, setAvgOrderValue] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchReportData();
    fetchRevenueData();
    fetchDailyStats();
    fetchPredictions();
    fetchCustomerStats();
  }, [navigate, period]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const [salesRes, categoryRes, sellersRes, productsRes] = await Promise.all([
        api.get(`/admin/reports/sales?period=${period}`),
        api.get('/admin/reports/categories'),
        api.get('/admin/reports/top-sellers'),
        api.get('/admin/top-products')
      ]);
      setSalesData(salesRes.data);
      setCategoryData(categoryRes.data);
      setTopSellers(sellersRes.data);
      setTopProducts(productsRes.data);
    } catch (error) {
      console.error('Erreur chargement rapports:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRevenueData = async () => {
    try {
      const response = await api.get(`/admin/sales-data?period=${period}`);
      setRevenueData(response.data);
    } catch (error) {
      console.error('Erreur chargement revenus:', error);
    }
  };

  const fetchDailyStats = async () => {
    try {
      const response = await api.get('/admin/daily-stats');
      setDailyStats(response.data);
      if (response.data.length >= 2) {
        const prev = response.data[response.data.length - 2]?.revenue || 0;
        const current = response.data[response.data.length - 1]?.revenue || 0;
        setGrowthRate(prev ? ((current - prev) / prev) * 100 : 0);
      }
      const totalRevenue = response.data.reduce((sum, d) => sum + d.revenue, 0);
      const totalOrders = response.data.reduce((sum, d) => sum + d.orders, 0);
      setAvgOrderValue(totalOrders ? totalRevenue / totalOrders : 0);
      setConversionRate(response.data.length ? (totalOrders / (response.data.length * 100)) * 100 : 0);
    } catch (error) {
      console.error('Erreur chargement stats journalières:', error);
    }
  };

  const fetchPredictions = async () => {
    try {
      const response = await api.get('/admin/predictions');
      setPredictionData(response.data);
    } catch (error) {
      console.error('Erreur chargement prédictions:', error);
    }
  };

  const fetchCustomerStats = async () => {
    try {
      const response = await api.get('/admin/customer-stats');
      setCustomerStats(response.data);
    } catch (error) {
      console.error('Erreur chargement stats clients:', error);
    }
  };

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const response = await api.get(`/admin/reports/export?format=${format}&period=${period}`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `rapport_ventes_${period}_${new Date().toISOString().split('T')[0]}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Erreur export:', error);
      alert('Erreur lors de l\'export');
    } finally {
      setExporting(false);
    }
  };

  const COLORS = ['#745757', '#e8c2c2', '#d4af37', '#a67c7c', '#c4a4a4', '#8B5E3C', '#C19A6B', '#A0522D'];

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);
  };

  const formatNumber = (value) => {
    return new Intl.NumberFormat('fr-FR').format(value);
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement des rapports...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Rapports & Analyses</h1>
            <p className="text-sm text-stone-500 mt-1">Visualisez les performances de la plateforme</p>
          </div>
          <div className="flex gap-3">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
            >
              <option value="week">📊 Cette semaine</option>
              <option value="month">📈 Ce mois</option>
              <option value="quarter">📉 Ce trimestre</option>
              <option value="year">📅 Cette année</option>
            </select>
            <button
              onClick={() => handleExport('csv')}
              disabled={exporting}
              className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition disabled:opacity-50 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-base">table_view</span>
              {exporting ? 'Export...' : 'CSV'}
            </button>
            <button
              onClick={() => handleExport('pdf')}
              disabled={exporting}
              className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition disabled:opacity-50 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-base">picture_as_pdf</span>
              {exporting ? 'Export...' : 'PDF'}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b mb-6 overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 font-medium transition whitespace-nowrap ${activeTab === 'overview' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'}`}
          >
            📊 Vue d'ensemble
          </button>
          <button
            onClick={() => setActiveTab('sales')}
            className={`px-4 py-2 font-medium transition whitespace-nowrap ${activeTab === 'sales' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'}`}
          >
            💰 Ventes & Revenus
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2 font-medium transition whitespace-nowrap ${activeTab === 'products' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'}`}
          >
            🏷️ Produits
          </button>
          <button
            onClick={() => setActiveTab('sellers')}
            className={`px-4 py-2 font-medium transition whitespace-nowrap ${activeTab === 'sellers' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'}`}
          >
            👥 Vendeurs
          </button>
          <button
            onClick={() => setActiveTab('customers')}
            className={`px-4 py-2 font-medium transition whitespace-nowrap ${activeTab === 'customers' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'}`}
          >
            🧑‍🤝‍🧑 Clients
          </button>
          <button
            onClick={() => setActiveTab('predictions')}
            className={`px-4 py-2 font-medium transition whitespace-nowrap ${activeTab === 'predictions' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'}`}
          >
            🔮 Prédictions IA
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">CA total</p>
            <p className="text-2xl font-bold text-primary">
              {formatCurrency(revenueData.reduce((sum, d) => sum + d.revenue, 0))}
            </p>
            <div className="flex items-center gap-1 mt-1">
              <span className={`text-xs ${growthRate >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {growthRate >= 0 ? '↑' : '↓'} {Math.abs(growthRate).toFixed(1)}%
              </span>
              <span className="text-xs text-stone-400">vs période précédente</span>
            </div>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Commandes</p>
            <p className="text-2xl font-bold text-primary">
              {formatNumber(revenueData.reduce((sum, d) => sum + d.orders, 0))}
            </p>
            <p className="text-xs text-stone-400 mt-1">Moyenne: {formatNumber((revenueData.reduce((sum, d) => sum + d.orders, 0) / (revenueData.length || 1)).toFixed(0))} / période</p>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Panier moyen</p>
            <p className="text-2xl font-bold text-primary">{formatCurrency(avgOrderValue)}</p>
            <p className="text-xs text-stone-400 mt-1">+12% vs période précédente</p>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Taux conversion</p>
            <p className="text-2xl font-bold text-primary">{conversionRate.toFixed(1)}%</p>
            <p className="text-xs text-stone-400 mt-1">Visiteurs → Commandes</p>
          </div>
          <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Vendeurs actifs</p>
            <p className="text-2xl font-bold text-primary">{topSellers.length}</p>
            <p className="text-xs text-stone-400 mt-1">+{Math.round(topSellers.length * 0.15)} nouveaux</p>
          </div>
        </div>

        {/* Contenu des onglets */}
        {activeTab === 'overview' && (
          <>
            {/* Sales Chart */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="font-headline text-xl text-primary">Évolution des ventes</h2>
                <div className="flex gap-2">
                  <button className="text-xs px-3 py-1 rounded-lg bg-primary/10 text-primary">Revenus</button>
                  <button className="text-xs px-3 py-1 rounded-lg text-stone-400">Commandes</button>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={350}>
                <ComposedChart data={revenueData.length ? revenueData : salesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="label" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip formatter={(value, name) => {
                    if (name === 'revenue') return [`${value?.toLocaleString()}€`, 'Chiffre d\'affaires'];
                    if (name === 'orders') return [`${value} commandes`, 'Commandes'];
                    return [value, name];
                  }} />
                  <Legend />
                  <Area yAxisId="left" type="monotone" dataKey="revenue" stroke="#745757" fill="#745757" fillOpacity={0.1} />
                  <Bar yAxisId="right" dataKey="orders" fill="#e8c2c2" radius={[4, 4, 0, 0]} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Categories Chart */}
              <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
                <h2 className="font-headline text-xl text-primary mb-6">Ventes par catégorie</h2>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      labelLine={true}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value} produits`, 'Nombre']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Daily Stats */}
              <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
                <h2 className="font-headline text-xl text-primary mb-6">Performance quotidienne</h2>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={dailyStats.slice(-7)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="revenue" stroke="#745757" name="Revenus (€)" />
                    <Line type="monotone" dataKey="orders" stroke="#e8c2c2" name="Commandes" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}

        {activeTab === 'sales' && (
          <>
            {/* Revenue Trend */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-6">
              <h2 className="font-headline text-xl text-primary mb-6">Tendance des revenus</h2>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" stackId="1" stroke="#745757" fill="#745757" fillOpacity={0.3} name="Revenus" />
                  <Area type="monotone" dataKey="orders" stackId="2" stroke="#e8c2c2" fill="#e8c2c2" fillOpacity={0.3} name="Commandes" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Sales Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gradient-to-br from-emerald-50 to-white rounded-xl p-6 border border-emerald-100">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                    <span className="material-symbols-outlined text-emerald-600">trending_up</span>
                  </div>
                  <h3 className="font-headline text-primary">Croissance</h3>
                </div>
                <p className="text-3xl font-bold text-emerald-600">+{growthRate.toFixed(1)}%</p>
                <p className="text-sm text-stone-500 mt-2">par rapport à la période précédente</p>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-white rounded-xl p-6 border border-blue-100">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                    <span className="material-symbols-outlined text-blue-600">shopping_cart</span>
                  </div>
                  <h3 className="font-headline text-primary">Commandes</h3>
                </div>
                <p className="text-3xl font-bold text-blue-600">{formatNumber(revenueData.reduce((sum, d) => sum + d.orders, 0))}</p>
                <p className="text-sm text-stone-500 mt-2">au total sur la période</p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-white rounded-xl p-6 border border-purple-100">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
                    <span className="material-symbols-outlined text-purple-600">receipt_long</span>
                  </div>
                  <h3 className="font-headline text-primary">Panier moyen</h3>
                </div>
                <p className="text-3xl font-bold text-purple-600">{formatCurrency(avgOrderValue)}</p>
                <p className="text-sm text-stone-500 mt-2">valeur moyenne par commande</p>
              </div>
            </div>
          </>
        )}

        {activeTab === 'products' && (
          <>
            {/* Top Products */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-6">
              <h2 className="font-headline text-xl text-primary mb-6">🏆 Meilleures ventes</h2>
              <div className="space-y-4">
                {topProducts.slice(0, 10).map((product, idx) => (
                  <div key={product._id} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg hover:bg-stone-100 transition">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-primary/50 w-8">#{idx + 1}</span>
                      <div className="w-10 h-10 rounded-lg bg-stone-200 overflow-hidden">
                        <img src={product.images?.[0] || 'https://placehold.co/400x400/eee/ccc?text=No+Image'} alt={product.name} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <p className="font-medium">{product.name}</p>
                        <p className="text-xs text-stone-400">{product.category}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">{product.sales} ventes</p>
                      <p className="text-xs text-stone-400">{formatCurrency(product.revenue)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Category Performance */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
              <h2 className="font-headline text-xl text-primary mb-6">Performance par catégorie</h2>
              <div className="space-y-3">
                {categoryData.map((cat) => {
                  const maxValue = Math.max(...categoryData.map(c => c.value));
                  const percentage = (cat.value / maxValue) * 100;
                  return (
                    <div key={cat.name} className="flex items-center gap-3">
                      <div className="w-32 text-sm truncate">{cat.name}</div>
                      <div className="flex-1 bg-stone-100 rounded-full h-6 overflow-hidden">
                        <div 
                          className="bg-gradient-to-r from-primary to-primary/60 h-full rounded-full flex items-center justify-end pr-2 text-xs text-white font-medium"
                          style={{ width: `${percentage}%` }}
                        >
                          {cat.value}
                        </div>
                      </div>
                      <div className="w-20 text-right text-sm font-medium">{cat.value} produits</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'sellers' && (
          <>
            {/* Top Sellers */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100 mb-6">
              <h2 className="font-headline text-xl text-primary mb-6">🏅 Classement des vendeurs</h2>
              <div className="grid grid-cols-1 gap-4">
                {topSellers.map((seller, idx) => (
                  <div key={seller._id} className="flex items-center justify-between p-4 bg-gradient-to-r from-stone-50 to-white rounded-xl border border-stone-100">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
                        idx === 0 ? 'bg-yellow-100 text-yellow-600' : 
                        idx === 1 ? 'bg-gray-100 text-gray-600' : 
                        idx === 2 ? 'bg-orange-100 text-orange-600' : 'bg-primary/10 text-primary'
                      }`}>
                        #{idx + 1}
                      </div>
                      <div>
                        <p className="font-medium">{seller.name}</p>
                        <p className="text-sm text-stone-500">{seller.sellerInfo?.storeName || 'Boutique'}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">{formatCurrency(seller.sellerInfo?.totalEarnings || 0)}</p>
                      <p className="text-xs text-stone-400">{seller.sellerInfo?.totalSales || 0} ventes</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Seller Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
                <h3 className="font-headline text-primary mb-4">📈 Ventes par vendeur</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={topSellers.slice(0, 5)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                    <YAxis />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Bar dataKey="sellerInfo.totalEarnings" fill="#745757" name="Gains" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
                <h3 className="font-headline text-primary mb-4">🎯 Répartition des ventes</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={topSellers.slice(0, 5).map(s => ({ name: s.name, value: s.sellerInfo?.totalEarnings || 0 }))}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {topSellers.slice(0, 5).map((_, idx) => (
                        <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}

        {activeTab === 'customers' && customerStats && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
              <h2 className="font-headline text-xl text-primary mb-6">👥 Nouveaux clients</h2>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={customerStats.newCustomers || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="period" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="count" stroke="#745757" fill="#745757" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
              <h2 className="font-headline text-xl text-primary mb-6">📊 Fidélisation</h2>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Nouveaux', value: customerStats.newCount || 0 },
                      { name: 'Fidèles', value: customerStats.returningCount || 0 }
                    ]}
                    cx="50%"
                    cy="50%"
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    dataKey="value"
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

        {activeTab === 'predictions' && predictionData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Prediction Card */}
            <div className="bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 shadow-sm border border-primary/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-2xl">psychology</span>
                </div>
                <h2 className="font-headline text-2xl text-primary">Prédictions IA</h2>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-stone-500">Chiffre d'affaires prévu pour le prochain trimestre</p>
                  <p className="text-4xl font-bold text-primary mt-1">{formatCurrency(predictionData.nextQuarter)}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-sm text-green-600 flex items-center gap-1">
                      <span className="material-symbols-outlined text-base">trending_up</span>
                      +{predictionData.growth}%
                    </span>
                    <span className="text-sm text-stone-400">vs période actuelle</span>
                  </div>
                </div>
                <div className="pt-4 border-t border-stone-100">
                  <p className="text-sm text-stone-500">Catégorie tendance</p>
                  <p className="text-xl font-bold text-primary">{predictionData.topCategory}</p>
                  <p className="text-sm text-green-600 mt-1">Croissance estimée: +{predictionData.categoryGrowth}%</p>
                </div>
                <div className="pt-4">
                  <p className="text-sm text-stone-500">Confiance du modèle</p>
                  <div className="flex items-center gap-3 mt-1">
                    <div className="flex-1 bg-stone-100 rounded-full h-2">
                      <div className="bg-green-500 h-2 rounded-full" style={{ width: `${predictionData.confidence}%` }}></div>
                    </div>
                    <span className="text-sm font-medium">{predictionData.confidence}%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart Predictions */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
              <h2 className="font-headline text-xl text-primary mb-6">📈 Projections</h2>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={predictionData.chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Legend />
                  <Line type="monotone" dataKey="predicted" stroke="#d4af37" strokeWidth={2} strokeDasharray="5 5" name="Prédiction" />
                </LineChart>
              </ResponsiveContainer>
              <div className="mt-4 p-3 bg-amber-50 rounded-lg">
                <p className="text-sm text-amber-700 flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">info</span>
                  Basé sur l'analyse des {period === 'month' ? '12 derniers mois' : period === 'week' ? '8 dernières semaines' : '3 dernières années'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}