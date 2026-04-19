// pages/admin/AdminMyOrders.jsx - Version complète avec suivi et preuve de paiement
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminMyOrders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [trackingInfo, setTrackingInfo] = useState({ trackingNumber: '', carrier: 'Colissimo' });
  const [updatingStatus, setUpdatingStatus] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchMyOrders();
  }, [navigate]);

  const fetchMyOrders = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/my-orders');
      setOrders(response.data);
    } catch (error) {
      console.error('Erreur chargement mes commandes:', error);
    } finally {
      setLoading(false);
    }
  };

  // Mettre à jour le statut
  const handleUpdateStatus = async (orderId, newStatus) => {
    setUpdatingStatus(orderId);
    try {
      await api.put(`/admin/my-orders/${orderId}/status`, { status: newStatus });
      showToast(`Commande ${getStatusText(newStatus).toLowerCase()}`, 'success');
      fetchMyOrders();
    } catch (error) {
      console.error('Erreur mise à jour statut:', error);
      showToast('Erreur lors de la mise à jour', 'error');
    } finally {
      setUpdatingStatus(null);
    }
  };

  // Ajouter un numéro de suivi
  const handleAddTracking = async (orderId) => {
    if (!trackingInfo.trackingNumber) {
      alert('Veuillez entrer un numéro de suivi');
      return;
    }
    
    try {
      await api.put(`/admin/my-orders/${orderId}/tracking`, {
        trackingNumber: trackingInfo.trackingNumber,
        carrier: trackingInfo.carrier
      });
      setShowTrackingModal(false);
      setTrackingInfo({ trackingNumber: '', carrier: 'Colissimo' });
      showToast('Numéro de suivi ajouté', 'success');
      fetchMyOrders();
    } catch (error) {
      console.error('Erreur:', error);
      showToast('Erreur lors de l\'ajout', 'error');
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (window.confirm('Annuler cette commande ?')) {
      try {
        await api.put(`/admin/my-orders/${orderId}/cancel`);
        showToast('Commande annulée', 'success');
        fetchMyOrders();
      } catch (error) {
        console.error('Erreur annulation:', error);
        showToast('Erreur lors de l\'annulation', 'error');
      }
    }
  };

  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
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

  const getStatusText = (status) => {
    const labels = { pending: 'En attente', processing: 'En traitement', shipped: 'Expédiée', delivered: 'Livrée', cancelled: 'Annulée' };
    return labels[status] || status;
  };

  const formatPrice = (price) => new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);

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
          <p className="text-stone-500 ml-3">Chargement de mes commandes...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div>
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Mes Commandes</h1>
          <p className="text-sm text-stone-500 mt-1">Suivez et gérez les commandes de vos produits</p>
        </div>

        {/* Stats rapides */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Total</p>
            <p className="text-xl font-bold text-primary">{orders.length}</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">En attente</p>
            <p className="text-xl font-bold text-yellow-600">{orders.filter(o => o.orderStatus === 'pending').length}</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">En traitement</p>
            <p className="text-xl font-bold text-blue-600">{orders.filter(o => o.orderStatus === 'processing').length}</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Expédiées</p>
            <p className="text-xl font-bold text-purple-600">{orders.filter(o => o.orderStatus === 'shipped').length}</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Livrées</p>
            <p className="text-xl font-bold text-green-600">{orders.filter(o => o.orderStatus === 'delivered').length}</p>
          </div>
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
                  <th className="px-6 py-4">Paiement</th>
                  <th className="px-6 py-4">Statut</th>
                  <th className="px-6 py-4">Actions</th>
                 </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-12 text-center text-stone-500">
                      Aucune commande trouvée pour vos produits
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map(order => {
                    const status = getStatusBadge(order.orderStatus);
                    return (
                      <tr key={order._id} className="hover:bg-stone-50 transition">
                        <td className="px-6 py-4 font-mono text-sm">#{order.orderNumber?.slice(-8)}</td>
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-medium">{order.userName || 'Client'}</p>
                            <p className="text-xs text-stone-400">{order.userEmail}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm">{new Date(order.createdAt).toLocaleDateString()}</td>
                        <td className="px-6 py-4 font-bold text-primary">{formatPrice(order.totalAmount)} DA</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                            order.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                          }`}>
                            {order.paymentStatus === 'paid' ? 'Payé' : 'En attente'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <select
                            value={order.orderStatus}
                            onChange={(e) => handleUpdateStatus(order._id, e.target.value)}
                            disabled={updatingStatus === order._id}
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
                            
                            {order.orderStatus === 'processing' && (
                              <button
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setShowTrackingModal(true);
                                }}
                                className="p-1.5 bg-purple-100 rounded-lg text-purple-600 hover:bg-purple-200 transition"
                                title="Ajouter numéro de suivi"
                              >
                                <span className="material-symbols-outlined text-sm">local_shipping</span>
                              </button>
                            )}
                            
                            {order.orderStatus === 'shipped' && (
                              <button
                                onClick={() => handleUpdateStatus(order._id, 'delivered')}
                                disabled={updatingStatus === order._id}
                                className="p-1.5 bg-green-100 rounded-lg text-green-600 hover:bg-green-200 transition"
                                title="Marquer comme livrée"
                              >
                                <span className="material-symbols-outlined text-sm">check_circle</span>
                              </button>
                            )}
                            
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

      {/* Modal Détails */}
      {showDetailsModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowDetailsModal(false)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white p-5 border-b">
              <div className="flex justify-between items-center">
                <h2 className="font-headline text-xl text-primary">Détails commande #{selectedOrder.orderNumber}</h2>
                <button onClick={() => setShowDetailsModal(false)} className="text-stone-400">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            <div className="p-5 space-y-5">
              {/* Infos client */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-stone-50 p-3 rounded-lg">
                  <p className="text-xs text-stone-400 uppercase">Client</p>
                  <p className="font-medium">{selectedOrder.userName}</p>
                  <p className="text-sm">{selectedOrder.userEmail}</p>
                </div>
                <div className="bg-stone-50 p-3 rounded-lg">
                  <p className="text-xs text-stone-400 uppercase">Paiement</p>
                  <p className={`font-medium ${selectedOrder.paymentStatus === 'paid' ? 'text-green-600' : 'text-yellow-600'}`}>
                    {selectedOrder.paymentStatus === 'paid' ? '✓ Payé' : 'En attente'}
                  </p>
                  <p className="text-xs text-stone-500">Méthode: {selectedOrder.paymentMethod === 'cash' ? 'Paiement à la livraison' : 'Carte bancaire'}</p>
                </div>
              </div>

              {/* Articles */}
              <div>
                <h3 className="font-headline text-primary mb-3">Articles</h3>
                <div className="space-y-2">
                  {selectedOrder.items?.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center p-3 bg-stone-50 rounded-lg">
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-stone-400">Quantité: {item.quantity}</p>
                      </div>
                      <p className="font-bold">{formatPrice(item.price * item.quantity)} DA</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Suivi */}
              {selectedOrder.trackingNumber && (
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-xs text-stone-400 uppercase">Numéro de suivi</p>
                  <p className="font-mono font-medium">{selectedOrder.trackingNumber}</p>
                  <p className="text-xs text-stone-500">Transporteur: {selectedOrder.carrier || 'Colissimo'}</p>
                </div>
              )}

              {/* Adresse livraison */}
              <div className="border-t pt-4">
                <p className="text-xs text-stone-400 uppercase mb-2">Adresse de livraison</p>
                <p className="text-sm">
                  {selectedOrder.shippingAddress?.firstName} {selectedOrder.shippingAddress?.lastName}<br />
                  Tél: {selectedOrder.shippingAddress?.phone}<br />
                  {selectedOrder.shippingAddress?.street}<br />
                  {selectedOrder.shippingAddress?.commune}, {selectedOrder.shippingAddress?.wilaya}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajout Tracking */}
      {showTrackingModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowTrackingModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <h2 className="font-headline text-xl text-primary mb-4">Ajouter un numéro de suivi</h2>
              <p className="text-sm text-stone-500 mb-4">Commande #{selectedOrder.orderNumber}</p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-stone-600 mb-1">Transporteur</label>
                  <select
                    value={trackingInfo.carrier}
                    onChange={(e) => setTrackingInfo({...trackingInfo, carrier: e.target.value})}
                    className="w-full p-3 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
                  >
                    <option value="Colissimo">Colissimo</option>
                    <option value="DHL">DHL</option>
                    <option value="UPS">UPS</option>
                    <option value="FedEx">FedEx</option>
                    <option value="Chronopost">Chronopost</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm text-stone-600 mb-1">Numéro de suivi</label>
                  <input
                    type="text"
                    value={trackingInfo.trackingNumber}
                    onChange={(e) => setTrackingInfo({...trackingInfo, trackingNumber: e.target.value})}
                    className="w-full p-3 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
                    placeholder="Ex: 1Z999AA10123456784"
                  />
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => handleAddTracking(selectedOrder._id)}
                  className="flex-1 bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-primary/90 transition"
                >
                  Ajouter et expédier
                </button>
                <button
                  onClick={() => setShowTrackingModal(false)}
                  className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}