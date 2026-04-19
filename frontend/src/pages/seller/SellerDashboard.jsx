import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import api from '../../services/api';  // ← Chemin corrigé

export default function SellerDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    totalSales: 0,
    totalEarnings: 0,
    pendingPayout: 0,
    rating: 0
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || (user.role !== 'seller' && user.role !== 'admin')) {
      navigate('/auth');
      return;
    }
    fetchDashboardData();
  }, [navigate]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsRes, ordersRes] = await Promise.all([
        api.get('/seller/stats'),
        api.get('/seller/orders?limit=5')
      ]);
      setStats(statsRes.data);
      setRecentOrders(ordersRes.data);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="pt-24 md:pt-28 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 mt-4">Chargement de votre espace vendeur...</p>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="flex min-h-screen pt-16 md:pt-20">
        {/* Sidebar Vendeur */}
        <aside className="hidden md:flex flex-col w-64 bg-[#f5f3f0] border-r border-[#d3c3c2]/20 fixed left-0 top-16 bottom-0 overflow-y-auto">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">storefront</span>
              </div>
              <div>
                <h3 className="font-headline font-bold text-primary">Espace Vendeur</h3>
                <p className="text-[10px] text-stone-400 uppercase">Boutique</p>
              </div>
            </div>
            <nav className="space-y-1">
              <Link to="/seller" className="flex items-center gap-3 px-4 py-3 rounded-lg bg-primary/10 text-primary font-medium">
                <span className="material-symbols-outlined">dashboard</span>
                <span>Dashboard</span>
              </Link>
              <Link to="/seller/products" className="flex items-center gap-3 px-4 py-3 rounded-lg text-stone-600 hover:bg-stone-100 transition">
                <span className="material-symbols-outlined">inventory_2</span>
                <span>Mes produits</span>
              </Link>
              <Link to="/seller/orders" className="flex items-center gap-3 px-4 py-3 rounded-lg text-stone-600 hover:bg-stone-100 transition">
                <span className="material-symbols-outlined">local_shipping</span>
                <span>Commandes</span>
              </Link>
              <Link to="/seller/earnings" className="flex items-center gap-3 px-4 py-3 rounded-lg text-stone-600 hover:bg-stone-100 transition">
                <span className="material-symbols-outlined">payments</span>
                <span>Gains</span>
              </Link>
              <Link to="/seller/settings" className="flex items-center gap-3 px-4 py-3 rounded-lg text-stone-600 hover:bg-stone-100 transition">
                <span className="material-symbols-outlined">settings</span>
                <span>Paramètres</span>
              </Link>
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 md:ml-64 pb-20">
          <div className="px-4 md:px-8 py-6">
            <header className="mb-6">
              <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Tableau de bord vendeur</h1>
              <p className="text-sm text-stone-500">Gérez votre boutique et vos ventes</p>
            </header>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
              <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
                <p className="text-stone-400 text-xs uppercase tracking-wider">Produits</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalProducts}</p>
              </div>
              <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
                <p className="text-stone-400 text-xs uppercase tracking-wider">Commandes</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalOrders}</p>
              </div>
              <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
                <p className="text-stone-400 text-xs uppercase tracking-wider">Chiffre d'affaires</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalSales.toLocaleString()}€</p>
              </div>
              <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
                <p className="text-stone-400 text-xs uppercase tracking-wider">Gains</p>
                <p className="font-headline text-2xl text-primary mt-1">{stats.totalEarnings.toLocaleString()}€</p>
              </div>
            </div>

            {/* Recent Orders */}
            <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
              <div className="px-6 py-4 border-b">
                <h2 className="font-headline text-lg text-primary">Commandes récentes</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-stone-50">
                    <tr className="text-left text-xs uppercase tracking-wider text-stone-500">
                      <th className="px-6 py-3">N° commande</th>
                      <th className="px-6 py-3">Client</th>
                      <th className="px-6 py-3">Montant</th>
                      <th className="px-6 py-3">Statut</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {recentOrders.map(order => (
                      <tr key={order._id} className="hover:bg-stone-50">
                        <td className="px-6 py-3 font-mono text-sm">#{order.orderNumber}</td>
                        <td className="px-6 py-3">{order.userId?.name || 'Client'}</td>
                        <td className="px-6 py-3 font-bold text-primary">{order.totalAmount}€</td>
                        <td className="px-6 py-3">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                            order.orderStatus === 'delivered' ? 'bg-green-100 text-green-700' :
                            order.orderStatus === 'shipped' ? 'bg-blue-100 text-blue-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                            {order.orderStatus === 'delivered' ? 'Livrée' :
                             order.orderStatus === 'shipped' ? 'Expédiée' : 'En attente'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
      <Footer />
    </>
  );
}