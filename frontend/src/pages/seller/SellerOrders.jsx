// pages/seller/SellerOrders.jsx - Version complète avec images des produits

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SellerLayout from './SellerLayout';
import api from '../../services/api';

export default function SellerOrders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const [hoveredClientId, setHoveredClientId] = useState(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await api.get('/seller/orders');
      console.log('Commandes reçues:', response.data);
      setOrders(response.data);
    } catch (error) {
      console.error('Erreur chargement commandes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    setUpdatingStatus(orderId);
    try {
      await api.put(`/seller/orders/${orderId}/status`, { status: newStatus });
      showToast(`Commande ${getStatusText(newStatus).toLowerCase()}`, 'success');
      fetchOrders();
    } catch (error) {
      console.error('Erreur mise à jour statut:', error);
      showToast('Erreur lors de la mise à jour', 'error');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleCancelOrder = async (orderId) => {
  if (window.confirm('⚠️ Annuler cette commande ? Cette action est irréversible.')) {
    try {
      // Utiliser la route correcte (sans /seller/ au début)
      await api.put(`/seller/orders/${orderId}/cancel`);
      showToast('Commande annulée avec succès', 'success');
      fetchOrders();
    } catch (error) {
      console.error('Erreur annulation:', error);
      showToast('Erreur lors de l\'annulation', 'error');
    }
  }
};

  const contactBuyer = (order) => {
    let buyerId = null;
    
    if (order.userId) {
      if (typeof order.userId === 'object' && order.userId._id) {
        buyerId = order.userId._id;
      } else if (typeof order.userId === 'string') {
        buyerId = order.userId;
      } else if (order.userId.toString) {
        buyerId = order.userId.toString();
      }
    }
    
    if (!buyerId && order.user) {
      if (typeof order.user === 'object' && order.user._id) {
        buyerId = order.user._id;
      } else if (typeof order.user === 'string') {
        buyerId = order.user;
      }
    }
    
    if (!buyerId && order.customerId) {
      buyerId = order.customerId;
    }
    
    const buyerName = order.userName || order.user?.name || order.customerName || 'Client';
    
    console.log('🟢 Contact client détail:', { buyerId, buyerName, orderId: order._id });
    
    if (!buyerId) {
      showToast('Impossible de contacter le client', 'error');
      return;
    }
    
    navigate(`/seller/messages?client=${buyerId}`);
  };

  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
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

  const COMMISSION_RATE = 15;

  const calculateNetAmount = (amount) => {
    const commission = amount * (COMMISSION_RATE / 100);
    const netForSeller = amount - commission;
    return { commission, netForSeller };
  };

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         order.userName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || order.orderStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    totalOrders: orders.length,
    totalRevenue: orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    totalCommission: orders.reduce((sum, o) => sum + ((o.totalAmount || 0) * COMMISSION_RATE / 100), 0),
    totalNet: orders.reduce((sum, o) => sum + ((o.totalAmount || 0) * (100 - COMMISSION_RATE) / 100), 0),
    pendingOrders: orders.filter(o => o.orderStatus === 'pending').length,
    processingOrders: orders.filter(o => o.orderStatus === 'processing').length,
    shippedOrders: orders.filter(o => o.orderStatus === 'shipped').length,
    deliveredOrders: orders.filter(o => o.orderStatus === 'delivered').length,
    cancelledOrders: orders.filter(o => o.orderStatus === 'cancelled').length
  };

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement des commandes...</p>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div className="p-6">
        <header className="mb-6">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Mes Commandes</h1>
          <p className="text-sm text-stone-500 mt-1">Suivez et gérez les commandes de vos produits</p>
        </header>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Total commandes</p>
            <p className="text-2xl font-bold text-primary">{stats.totalOrders}</p>
          </div>
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Chiffre d'affaires (brut)</p>
            <p className="text-2xl font-bold text-primary">{formatPrice(stats.totalRevenue)} DA</p>
          </div>
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Commission (15%)</p>
            <p className="text-2xl font-bold text-amber-600">{formatPrice(stats.totalCommission)} DA</p>
          </div>
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Net à recevoir</p>
            <p className="text-2xl font-bold text-green-600">{formatPrice(stats.totalNet)} DA</p>
          </div>
        </div>

        {/* Status Summary */}
        <div className="flex flex-wrap gap-4 mb-6">
          <div className="bg-yellow-50 px-3 py-2 rounded-lg">
            <span className="text-xs text-yellow-700">En attente: {stats.pendingOrders}</span>
          </div>
          <div className="bg-blue-50 px-3 py-2 rounded-lg">
            <span className="text-xs text-blue-700">En traitement: {stats.processingOrders}</span>
          </div>
          <div className="bg-purple-50 px-3 py-2 rounded-lg">
            <span className="text-xs text-purple-700">Expédiées: {stats.shippedOrders}</span>
          </div>
          <div className="bg-green-50 px-3 py-2 rounded-lg">
            <span className="text-xs text-green-700">Livrées: {stats.deliveredOrders}</span>
          </div>
          <div className="bg-red-50 px-3 py-2 rounded-lg">
            <span className="text-xs text-red-700">Annulées: {stats.cancelledOrders}</span>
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
                  <th className="px-6 py-4">Articles</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Montant brut</th>
                  <th className="px-6 py-4">Commission</th>
                  <th className="px-6 py-4">Net vendeur</th>
                  <th className="px-6 py-4">Statut</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-12 text-center text-stone-500">
                      Aucune commande trouvée
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map(order => {
                    const status = getStatusBadge(order.orderStatus);
                    const { commission, netForSeller } = calculateNetAmount(order.totalAmount || 0);
                    const clientId = order.userId?._id || order.userId;
                    const isHovered = hoveredClientId === order._id;
                    
                    return (
                      <tr key={order._id} className="hover:bg-stone-50 transition group">
                        <td className="px-6 py-4 font-mono text-sm">#{order.orderNumber?.slice(-8)}</td>
                        <td 
                          className="px-6 py-4 relative"
                          onMouseEnter={() => setHoveredClientId(order._id)}
                          onMouseLeave={() => setHoveredClientId(null)}
                        >
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{order.userName || 'Client'}</p>
                            {clientId && (
                              <button
                                onClick={() => contactBuyer(order)}
                                className={`transition-all duration-200 ${
                                  isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2'
                                } text-blue-500 hover:text-blue-700`}
                                title="Contacter le client"
                              >
                                <span className="material-symbols-outlined text-sm">chat</span>
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-stone-400">{order.userEmail}</p>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex -space-x-2">
                            {order.items?.slice(0, 3).map((item, idx) => (
                              <div key={idx} className="w-8 h-8 rounded-full border-2 border-white bg-stone-100 overflow-hidden">
                                {item.image ? (
                                  <img 
                                    src={getImageUrl(item.image)} 
                                    alt={item.name} 
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      e.target.onerror = null;
                                      e.target.src = 'https://placehold.co/32x32/eee/ccc?text=No+Image';
                                    }}
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-stone-100">
                                    <span className="material-symbols-outlined text-stone-400 text-xs">inventory_2</span>
                                  </div>
                                )}
                              </div>
                            ))}
                            {order.items?.length > 3 && (
                              <div className="w-8 h-8 rounded-full bg-stone-200 border-2 border-white flex items-center justify-center text-xs font-medium text-stone-600">
                                +{order.items.length - 3}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm">{new Date(order.createdAt).toLocaleDateString()}</td>
                        <td className="px-6 py-4 font-bold text-primary">{formatPrice(order.totalAmount)} DA</td>
                        <td className="px-6 py-4 text-amber-600">{formatPrice(commission)} DA</td>
                        <td className="px-6 py-4 text-green-600">{formatPrice(netForSeller)} DA</td>
                        <td className="px-6 py-4">
                          <select
                            value={order.orderStatus}
                            onChange={(e) => handleUpdateStatus(order._id, e.target.value)}
                            disabled={updatingStatus === order._id || order.orderStatus === 'cancelled' || order.orderStatus === 'delivered'}
                            className={`text-xs px-2 py-1 rounded-full border-none focus:ring-2 focus:ring-primary/40 ${status.className} ${
                              (order.orderStatus === 'cancelled' || order.orderStatus === 'delivered') ? 'opacity-50 cursor-not-allowed' : ''
                            }`}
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
          <div className="bg-white rounded-2xl max-w-3xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white p-5 border-b">
              <div className="flex justify-between items-center">
                <h2 className="font-headline text-xl text-primary">Détails commande #{selectedOrder.orderNumber}</h2>
                <button onClick={() => setShowDetailsModal(false)} className="text-stone-400 hover:text-stone-600">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            
            <div className="p-5 space-y-5">
              {/* Client Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-stone-50 p-4 rounded-xl">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs text-stone-400 uppercase">Client</p>
                      <p className="font-medium text-primary">{selectedOrder.userName}</p>
                      <p className="text-sm text-stone-600">{selectedOrder.userEmail}</p>
                      {selectedOrder.userPhone && <p className="text-sm text-stone-600">{selectedOrder.userPhone}</p>}
                    </div>
                    {(selectedOrder.userId?._id || selectedOrder.userId) && (
                      <button
                        onClick={() => contactBuyer(selectedOrder)}
                        className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-100 transition flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-sm">chat</span>
                        Contacter
                      </button>
                    )}
                  </div>
                </div>
                <div className="bg-stone-50 p-4 rounded-xl">
                  <p className="text-xs text-stone-400 uppercase">Date de commande</p>
                  <p className="font-medium">{new Date(selectedOrder.createdAt).toLocaleString()}</p>
                </div>
              </div>

              {/* Financial Details */}
              <div className="bg-gradient-to-r from-primary/5 to-transparent rounded-xl p-4">
                <h3 className="font-headline text-primary mb-3">Détails financiers</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-stone-500">Montant total</span>
                    <span className="font-bold text-primary">{formatPrice(selectedOrder.totalAmount)} DA</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Commission plateforme (15%)</span>
                    <span className="text-amber-600">{formatPrice(selectedOrder.totalAmount * 0.15)} DA</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-medium">Net à recevoir</span>
                    <span className="font-bold text-green-600">{formatPrice(selectedOrder.totalAmount * 0.85)} DA</span>
                  </div>
                </div>
              </div>

              {/* Products List with Images */}
              <div>
                <h3 className="font-headline text-primary mb-3">Articles commandés</h3>
                <div className="space-y-3">
                  {selectedOrder.items?.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-4 p-3 bg-stone-50 rounded-xl hover:bg-stone-100 transition">
                      {/* Product Image */}
                      <div className="w-20 h-20 bg-white rounded-xl overflow-hidden flex-shrink-0 border border-stone-200 shadow-sm">
                        {item.image ? (
                          <img 
                            src={getImageUrl(item.image)} 
                            alt={item.name} 
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = 'https://placehold.co/80x80/eee/ccc?text=No+Image';
                            }}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-stone-100">
                            <span className="material-symbols-outlined text-stone-400 text-2xl">inventory_2</span>
                            <span className="text-[8px] text-stone-400">No image</span>
                          </div>
                        )}
                      </div>
                      
                      {/* Product Info */}
                      <div className="flex-1">
                        <p className="font-medium text-primary text-lg">{item.name}</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                          <p className="text-xs text-stone-500 flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs">production_quantity_limits</span>
                            Quantité: {item.quantity}
                          </p>
                          <p className="text-xs text-stone-500 flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs">sell</span>
                            Prix unitaire: {formatPrice(item.price)} DA
                          </p>
                          {item.sellerName && (
                            <p className="text-xs text-primary flex items-center gap-1">
                              <span className="material-symbols-outlined text-xs">storefront</span>
                              Vendeur: {item.sellerName}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      {/* Total per product */}
                      <div className="text-right">
                        <p className="font-bold text-primary text-lg">{formatPrice(item.price * item.quantity)} DA</p>
                        <p className="text-[10px] text-stone-400">TTC</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tracking Info */}
              {selectedOrder.trackingNumber && (
                <div className="bg-blue-50 p-4 rounded-xl">
                  <p className="text-xs text-stone-400 uppercase">Numéro de suivi</p>
                  <p className="font-mono font-medium">{selectedOrder.trackingNumber}</p>
                  <p className="text-xs text-stone-500">Transporteur: {selectedOrder.carrier || 'Colissimo'}</p>
                </div>
              )}

              {/* Shipping Address */}
              <div className="border-t pt-4">
                <p className="text-xs text-stone-400 uppercase mb-2">Adresse de livraison</p>
                <div className="bg-stone-50 p-4 rounded-xl">
                  <p className="text-sm">
                    {selectedOrder.shippingAddress?.firstName} {selectedOrder.shippingAddress?.lastName}<br />
                    Tél: {selectedOrder.shippingAddress?.phone}<br />
                    {selectedOrder.shippingAddress?.street}<br />
                    {selectedOrder.shippingAddress?.commune}, {selectedOrder.shippingAddress?.wilaya}
                  </p>
                </div>
              </div>

              {/* Cancelled Order Notice */}
              {selectedOrder.orderStatus === 'cancelled' && (
                <div className="bg-red-50 p-4 rounded-xl border border-red-200">
                  <p className="text-xs text-red-600 uppercase">Commande annulée</p>
                  <p className="text-sm text-red-600 mt-1">Cette commande a été annulée, aucun montant ne vous sera versé.</p>
                </div>
              )}
            </div>
            
            {/* Modal Footer */}
            <div className="sticky bottom-0 bg-white p-5 border-t flex justify-end gap-3">
              <button
                onClick={() => setShowDetailsModal(false)}
                className="px-6 py-2.5 border border-stone-200 text-stone-600 rounded-xl font-medium hover:bg-stone-50 transition"
              >
                Fermer
              </button>
              {(selectedOrder.userId?._id || selectedOrder.userId) && (
                <button
                  onClick={() => {
                    contactBuyer(selectedOrder);
                    setShowDetailsModal(false);
                  }}
                  className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-sm">chat</span>
                  Contacter le client
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </SellerLayout>
  );
}