import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminOrders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchOrders();
  }, [navigate]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/orders');
      setOrders(response.data);
    } catch (error) {
      console.error('Erreur chargement commandes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      await api.put(`/admin/orders/${orderId}/status`, { status: newStatus });
      fetchOrders();
    } catch (error) {
      console.error('Erreur mise à jour statut:', error);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (window.confirm('Annuler cette commande ?')) {
      try {
        await api.put(`/admin/orders/${orderId}/cancel`);
        fetchOrders();
      } catch (error) {
        console.error('Erreur annulation:', error);
      }
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-700',
      processing: 'bg-blue-100 text-blue-700',
      shipped: 'bg-purple-100 text-purple-700',
      delivered: 'bg-green-100 text-green-700',
      cancelled: 'bg-red-100 text-red-700'
    };
    const labels = {
      pending: 'En attente',
      processing: 'En traitement',
      shipped: 'Expédiée',
      delivered: 'Livrée',
      cancelled: 'Annulée'
    };
    return { className: badges[status] || badges.pending, label: labels[status] || status };
  };

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         order.userName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || order.orderStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement des commandes...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div>
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Gestion des commandes</h1>
          <p className="text-sm text-stone-500 mt-1">Suivez et gérez toutes les commandes</p>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Rechercher par numéro ou client..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
            />
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">search</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
          >
            <option value="all">Tous les statuts</option>
            <option value="pending">En attente</option>
            <option value="processing">En traitement</option>
            <option value="shipped">Expédiée</option>
            <option value="delivered">Livrée</option>
            <option value="cancelled">Annulée</option>
          </select>
        </div>

        {/* Orders Table */}
        <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50 border-b">
                <tr className="text-left text-xs uppercase tracking-wider text-stone-500">
                  <th className="px-6 py-4">N° commande</th>
                  <th className="px-6 py-4">Client</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Montant</th>
                  <th className="px-6 py-4">Statut</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-stone-500">
                      Aucune commande trouvée
                     </td>
                   </tr>
                ) : (
                  filteredOrders.map(order => {
                    const status = getStatusBadge(order.orderStatus);
                    return (
                      <tr key={order._id} className="hover:bg-stone-50 transition">
                        <td className="px-6 py-4 font-mono text-sm">#{order.orderNumber}</td>
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-medium">{order.userName || 'Client'}</p>
                            <p className="text-xs text-stone-400">{order.userEmail}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm">{new Date(order.createdAt).toLocaleDateString()}</td>
                        <td className="px-6 py-4 font-bold text-primary">{order.totalAmount}€</td>
                        <td className="px-6 py-4">
                          <select
                            value={order.orderStatus}
                            onChange={(e) => handleUpdateStatus(order._id, e.target.value)}
                            className={`text-xs px-2 py-1 rounded-full border-none focus:ring-2 focus:ring-primary/40 ${status.className}`}
                          >
                            <option value="pending">En attente</option>
                            <option value="processing">En traitement</option>
                            <option value="shipped">Expédiée</option>
                            <option value="delivered">Livrée</option>
                            <option value="cancelled">Annulée</option>
                          </select>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setSelectedOrder(order);
                                setShowDetailsModal(true);
                              }}
                              className="p-1.5 bg-blue-100 rounded-lg text-blue-600 hover:bg-blue-200 transition"
                              title="Voir détails"
                            >
                              <span className="material-symbols-outlined text-sm">visibility</span>
                            </button>
                            {order.orderStatus !== 'cancelled' && order.orderStatus !== 'delivered' && (
                              <button
                                onClick={() => handleCancelOrder(order._id)}
                                className="p-1.5 bg-red-100 rounded-lg text-red-600 hover:bg-red-200 transition"
                                title="Annuler"
                              >
                                <span className="material-symbols-outlined text-sm">cancel</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      {showDetailsModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowDetailsModal(false)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-5 border-b sticky top-0 bg-white">
              <h2 className="font-headline text-2xl text-primary">Détails commande #{selectedOrder.orderNumber}</h2>
              <button onClick={() => setShowDetailsModal(false)} className="text-stone-400 hover:text-stone-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-stone-400 uppercase">Client</p>
                  <p className="font-medium">{selectedOrder.userName || 'Client'}</p>
                  <p className="text-sm">{selectedOrder.userEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-400 uppercase">Date</p>
                  <p>{new Date(selectedOrder.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-400 uppercase">Statut</p>
                  <span className={`px-2 py-1 rounded-full text-xs font-bold ${getStatusBadge(selectedOrder.orderStatus).className}`}>
                    {getStatusBadge(selectedOrder.orderStatus).label}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-stone-400 uppercase">Total</p>
                  <p className="font-headline text-2xl text-primary">{selectedOrder.totalAmount}€</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-stone-400 uppercase mb-2">Articles</p>
                <div className="space-y-2">
                  {selectedOrder.items?.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center p-3 bg-stone-50 rounded-lg">
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-stone-400">Quantité: {item.quantity}</p>
                      </div>
                      <p className="font-bold">{item.price * item.quantity}€</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}