// pages/client/Dashboard.jsx
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import ClientLayout from './ClientLayout';  // ← AJOUTER CET IMPORT

function DashboardContent() {  // ← Renommer le composant principal en DashboardContent
  const topRef = useRef(null);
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
    recommendation: '',
    chartData: []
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
        api.get('/dashboard/stats').catch(() => ({ data: { totalOrders: 0, totalSpent: 0, wishlistCount: 0, unreadNotifications: 0 } })),
        api.get('/orders/my-orders?limit=3').catch(() => ({ data: [] })),
        api.get('/dashboard/budget-prediction').catch(() => ({ data: { monthlyAvg: 0, nextQuarter: 0, recommendation: '', chartData: [] } }))
      ]);
      
      setStats(statsRes.data);
      setRecentOrders(ordersRes.data || []);
      setBudgetPrediction(budgetRes.data);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value || 0);
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'delivered': return 'bg-green-100 text-green-800';
      case 'shipped': return 'bg-blue-100 text-blue-800';
      case 'processing': return 'bg-purple-100 text-purple-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getStatusText = (status) => {
    switch(status) {
      case 'delivered': return 'Livrée';
      case 'shipped': return 'Expédiée';
      case 'processing': return 'En traitement';
      case 'cancelled': return 'Annulée';
      default: return 'En attente';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <p className="text-stone-500 ml-3">Chargement de votre tableau de bord...</p>
      </div>
    );
  }

  return (
    <div ref={topRef}>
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
        </div>
        
        <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-stone-400 text-xs uppercase tracking-wider">Dépenses totales</p>
              <p className="font-headline text-2xl text-primary mt-1">{formatCurrency(stats.totalSpent)}</p>
            </div>
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-primary">payments</span>
            </div>
          </div>
        </div>
        
        <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-stone-400 text-xs uppercase tracking-wider">Favoris</p>
              <p className="font-headline text-2xl text-primary mt-1">{stats.wishlistCount}</p>
            </div>
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-primary">favorite</span>
            </div>
          </div>
        </div>
        
        <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-5 shadow-sm border border-stone-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-stone-400 text-xs uppercase tracking-wider">Notifications</p>
              <p className="font-headline text-2xl text-primary mt-1">{stats.unreadNotifications}</p>
            </div>
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-primary">notifications</span>
            </div>
          </div>
        </div>
      </div>

      {/* AI Budget Prediction */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2 bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 shadow-sm border border-primary/10">
          <div className="inline-flex items-center px-3 py-1 bg-primary/10 rounded-full text-primary text-[10px] font-bold uppercase tracking-widest mb-4">
            🤖 IA Predictive Analytics
          </div>
          <h2 className="font-headline text-xl text-primary mb-2">Prédiction de budget</h2>
          <p className="text-sm text-stone-600 mb-4">
            Basé sur vos {stats.totalOrders} commandes, votre budget prévu pour le prochain trimestre est de <strong>{formatCurrency(budgetPrediction.nextQuarter)}</strong>
          </p>
          {budgetPrediction.chartData && budgetPrediction.chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={budgetPrediction.chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Area type="monotone" dataKey="amount" stroke="#745757" fill="#745757" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-32 flex items-end gap-2">
              {[...Array(6)].map((_, idx) => (
                <div key={idx} className="flex-1 bg-primary/20 rounded-t-lg" style={{ height: `${Math.random() * 80 + 20}%` }}></div>
              ))}
            </div>
          )}
        </div>

        {/* Commandes récentes */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
          <h2 className="font-headline text-lg text-primary mb-4">📦 Commandes récentes</h2>
          <div className="space-y-4">
            {recentOrders.length > 0 ? (
              recentOrders.slice(0, 3).map(order => (
                <div key={order._id} className="p-3 bg-stone-50 rounded-lg hover:bg-stone-100 transition">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-mono text-xs text-stone-500">#{order.orderNumber || order._id?.slice(-8)}</p>
                      <p className="text-sm font-medium mt-1">{formatCurrency(order.totalAmount || order.total)}</p>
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
              <p className="text-center text-stone-400 py-4">Aucune commande récente</p>
            )}
          </div>
          <Link to="/client/orders" className="mt-4 text-xs text-primary hover:underline block text-center">
            Voir toutes mes commandes →
          </Link>
        </div>
      </div>

      {/* Actions rapides */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link to="/client/products" className="bg-amber-50 p-4 rounded-xl text-center hover:bg-amber-100 transition group">
          <span className="material-symbols-outlined text-amber-600 text-2xl group-hover:scale-110 transition">search</span>
          <p className="text-sm font-medium mt-1">Explorer</p>
        </Link>
        <Link to="/client/orders" className="bg-blue-50 p-4 rounded-xl text-center hover:bg-blue-100 transition group">
          <span className="material-symbols-outlined text-blue-600 text-2xl group-hover:scale-110 transition">receipt_long</span>
          <p className="text-sm font-medium mt-1">Commandes</p>
        </Link>
        <Link to="/client/favorites" className="bg-rose-50 p-4 rounded-xl text-center hover:bg-rose-100 transition group">
          <span className="material-symbols-outlined text-rose-600 text-2xl group-hover:scale-110 transition">favorite</span>
          <p className="text-sm font-medium mt-1">Favoris</p>
        </Link>
        <Link to="/client/msg" className="bg-emerald-50 p-4 rounded-xl text-center hover:bg-emerald-100 transition group">
          <span className="material-symbols-outlined text-emerald-600 text-2xl group-hover:scale-110 transition">chat</span>
          <p className="text-sm font-medium mt-1">Assistance</p>
        </Link>
      </div>
      
      <div ref={bottomRef} className="h-4" />

      {/* Scroll buttons */}
      <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_upward</span>
        </button>
        <button onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_downward</span>
        </button>
      </div>
    </div>
  );
}

// Export principal avec ClientLayout
export default function Dashboard() {
  return (
    <ClientLayout>
      <DashboardContent />
    </ClientLayout>
  );
}