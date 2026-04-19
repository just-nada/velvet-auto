// pages/client/Orders.jsx
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ClientLayout from './ClientLayout';
import api from '../../services/api';
import ReceiptModal from '../../components/ReceiptModal';

export default function Orders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [trackingModal, setTrackingModal] = useState(null);
  const [sellerContactModal, setSellerContactModal] = useState(null);
  const [activeTab, setActiveTab] = useState('active');
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    fetchOrders();
  }, [navigate]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const ordersRes = await api.get('/orders/my-orders');
      setOrders(ordersRes.data || []);
    } catch (error) {
      console.error('Erreur chargement commandes:', error);
      showToast('Erreur lors du chargement des commandes', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Commandes actives (non annulées)
  const activeOrders = orders.filter(order => order.orderStatus !== 'cancelled');
  // Commandes annulées
  const cancelledOrders = orders.filter(order => order.orderStatus === 'cancelled');

  const getStatusColor = (status) => {
    switch(status) {
      case 'delivered': return 'bg-green-100 text-green-800 border-green-200';
      case 'shipped': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'processing': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-yellow-100 text-yellow-800 border-yellow-200';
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

  const getStatusIcon = (status) => {
    switch(status) {
      case 'delivered': return 'check_circle';
      case 'shipped': return 'local_shipping';
      case 'processing': return 'hourglass_empty';
      case 'cancelled': return 'cancel';
      default: return 'schedule';
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('fr-FR', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);
  };

  const cancelOrder = async (orderId) => {
    if (!window.confirm('⚠️ Voulez-vous vraiment annuler cette commande ?')) return;
    
    setCancellingId(orderId);
    try {
      const response = await api.put(`/orders/${orderId}/cancel`);
      if (response.data) {
        showToast('Commande annulée avec succès', 'success');
        fetchOrders();
      }
    } catch (error) {
      console.error('Erreur annulation:', error);
      showToast(error.response?.data?.message || 'Erreur lors de l\'annulation', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const deleteCancelledOrder = async (orderId) => {
    if (!window.confirm('⚠️ Voulez-vous définitivement supprimer cette commande annulée ?')) return;
    
    setDeletingId(orderId);
    try {
      await api.delete(`/orders/${orderId}/permanent`);
      showToast('Commande supprimée avec succès', 'success');
      fetchOrders();
    } catch (error) {
      console.error('Erreur suppression:', error);
      showToast('Erreur lors de la suppression', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const viewOrderDetails = (order) => {
    setSelectedOrder(order);
    setShowDetailModal(true);
  };

  const viewReceipt = (order) => {
    setSelectedOrder(order);
    setShowReceipt(true);
  };

  const trackOrder = (order) => {
    setTrackingModal(order);
  };

  const contactSeller = (seller) => {
  console.log('Vendeur reçu:', seller);
  // Assurez-vous de passer l'ID, pas l'objet entier
  const sellerId = seller.sellerId || seller._id || seller;
  console.log('ID extrait:', sellerId);
  navigate(`/client/msg?seller=${sellerId}`);
};

  const reorder = async (order) => {
    try {
      for (const item of order.items) {
        await api.post('/cart/add', {
          productId: item.productId,
          quantity: item.quantity,
          name: item.name,
          price: item.price,
          image: item.image || '',
          sellerId: item.sellerId,
          sellerName: item.sellerName
        });
      }
      showToast('Produits ajoutés au panier', 'success');
      navigate('/cart');
    } catch (error) {
      console.error('Erreur réapprovisionnement:', error);
      showToast('Erreur lors de l\'ajout au panier', 'error');
    }
  };

  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg animate-fade-in-out`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'https://placehold.co/80x80/eee/ccc?text=No+Image';
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
  };

  // Grouper les articles par vendeur
  // Dans Orders.jsx, fonction getItemsBySeller
const getItemsBySeller = (items) => {
  const sellerMap = new Map();
  items.forEach(item => {
    // Assurez-vous que sellerId est un string, pas un objet
    const sellerId = item.sellerId?._id || item.sellerId || 'official';
    if (!sellerMap.has(sellerId)) {
      sellerMap.set(sellerId, {
        sellerId: sellerId,  // ← Ici, assurez-vous que c'est un string
        sellerName: item.sellerName || 'Velvet Officiel',
        items: []
      });
    }
    sellerMap.get(sellerId).items.push(item);
  });
  return Array.from(sellerMap.values());
};

  if (loading) {
    return (
      <ClientLayout>
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <p className="text-stone-500 mt-4">Chargement de vos commandes...</p>
        </div>
      </ClientLayout>
    );
  }

  return (
    <ClientLayout>
      <div>
        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-headline italic text-primary">Mes commandes</h1>
          <div className="flex items-center gap-2 mt-2">
            <div className="w-8 h-px bg-primary/30"></div>
            <p className="text-sm text-stone-400">{orders.length} commande(s) au total</p>
            <div className="w-8 h-px bg-primary/30"></div>
          </div>
        </header>

        {/* Tabs */}
        <div className="flex gap-4 border-b border-stone-200 mb-6">
          <button
            onClick={() => setActiveTab('active')}
            className={`pb-3 px-4 font-medium transition ${
              activeTab === 'active' 
                ? 'border-b-2 border-primary text-primary' 
                : 'text-stone-500 hover:text-primary'
            }`}
          >
            Commandes en cours ({activeOrders.length})
          </button>
          <button
            onClick={() => setActiveTab('cancelled')}
            className={`pb-3 px-4 font-medium transition ${
              activeTab === 'cancelled' 
                ? 'border-b-2 border-primary text-primary' 
                : 'text-stone-500 hover:text-primary'
            }`}
          >
            Commandes annulées ({cancelledOrders.length})
          </button>
        </div>

        {activeTab === 'active' && activeOrders.length === 0 && (
          <div className="text-center py-20 bg-gradient-to-br from-stone-50 to-white rounded-3xl border border-stone-100">
            <div className="w-24 h-24 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="material-symbols-outlined text-4xl text-stone-300">receipt_long</span>
            </div>
            <h2 className="text-2xl font-headline text-primary mb-3">Aucune commande active</h2>
            <p className="text-stone-500 mb-6">Vous n'avez pas encore passé de commande</p>
            <Link to="/client/products" className="inline-block px-8 py-3 bg-primary text-white rounded-full text-sm font-medium hover:bg-primary/90 transition">
              Explorer le catalogue
            </Link>
          </div>
        )}

        {activeTab === 'cancelled' && cancelledOrders.length === 0 && (
          <div className="text-center py-20 bg-gradient-to-br from-stone-50 to-white rounded-3xl border border-stone-100">
            <div className="w-24 h-24 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="material-symbols-outlined text-4xl text-stone-300">cancel</span>
            </div>
            <h2 className="text-2xl font-headline text-primary mb-3">Aucune commande annulée</h2>
            <p className="text-stone-500 mb-6">Vous n'avez pas encore annulé de commande</p>
          </div>
        )}

        {/* Commandes actives */}
        {activeTab === 'active' && activeOrders.length > 0 && (
          <div className="space-y-6">
            {activeOrders.map(order => (
              <div key={order._id} className="bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-md transition">
                <div className="p-5 border-b border-stone-100 flex flex-wrap justify-between items-center gap-4 bg-gradient-to-r from-white to-stone-50/30">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-primary text-xl">receipt</span>
                      <p className="font-mono text-sm font-medium text-primary">#{order.orderNumber?.slice(-8) || order._id?.slice(-8)}</p>
                    </div>
                    <p className="text-xs text-stone-400 mt-1 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">calendar_today</span>
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${getStatusColor(order.orderStatus)}`}>
                      <span className="material-symbols-outlined text-sm">{getStatusIcon(order.orderStatus)}</span>
                      {getStatusText(order.orderStatus)}
                    </span>
                    <span className="font-headline text-2xl text-primary">{formatPrice(order.totalAmount)} DA</span>
                  </div>
                </div>
                
                {/* Liste des produits par vendeur */}
                <div className="p-5 space-y-4">
                  {getItemsBySeller(order.items).map((sellerGroup, idx) => (
                    <div key={idx} className="border-b border-stone-100 last:border-0 pb-3 last:pb-0">
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-stone-400 text-sm">storefront</span>
                          <span className="text-sm font-medium text-primary">{sellerGroup.sellerName}</span>
                        </div>
                        <button
                          onClick={() => contactSeller(sellerGroup)}
                          className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">chat</span>
                          Contacter
                        </button>
                      </div>
                      {sellerGroup.items.map((item, itemIdx) => (
                        <div key={itemIdx} className="flex gap-3 items-center ml-6">
                          <div className="w-12 h-12 bg-stone-100 rounded-lg overflow-hidden flex-shrink-0">
                            <img 
                              src={getImageUrl(item.image || item.images?.[0])} 
                              alt={item.name} 
                              className="w-full h-full object-cover"
                              onError={(e) => { e.target.src = 'https://placehold.co/80x80/eee/ccc?text=No+Image'; }}
                            />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-medium text-sm line-clamp-1">{item.name}</h3>
                            <p className="text-xs text-stone-400">Quantité: {item.quantity}</p>
                          </div>
                          <p className="font-bold text-sm">{formatPrice(item.price * item.quantity)} DA</p>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                
                <div className="bg-stone-50/50 p-4 flex flex-wrap justify-between items-center gap-3">
                  <div className="flex gap-3">
                    <button 
                      onClick={() => viewOrderDetails(order)}
                      className="text-primary text-sm font-medium hover:underline flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-sm">visibility</span>
                      Voir les détails
                    </button>
                    <button 
                      onClick={() => viewReceipt(order)}
                      className="text-stone-600 text-sm font-medium hover:underline flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-sm">receipt</span>
                      Voir le reçu
                    </button>
                  </div>
                  <div className="flex gap-3">
                    {order.orderStatus === 'shipped' && (
                      <button 
                        onClick={() => trackOrder(order)}
                        className="text-blue-600 text-sm font-medium hover:underline flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-sm">tracking</span>
                        Suivre le colis
                      </button>
                    )}
                    {order.orderStatus === 'pending' && (
                      <button 
                        onClick={() => cancelOrder(order._id)}
                        disabled={cancellingId === order._id}
                        className="text-red-500 text-sm font-medium hover:underline flex items-center gap-1 disabled:opacity-50"
                      >
                        {cancellingId === order._id ? (
                          <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <>
                            <span className="material-symbols-outlined text-sm">cancel</span>
                            Annuler
                          </>
                        )}
                      </button>
                    )}
                    {order.orderStatus === 'delivered' && (
                      <button 
                        onClick={() => reorder(order)}
                        className="text-primary text-sm font-medium hover:underline flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-sm">repeat</span>
                        Commander à nouveau
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Commandes annulées */}
        {activeTab === 'cancelled' && cancelledOrders.length > 0 && (
          <div className="space-y-4">
            {cancelledOrders.map(order => (
              <div key={order._id} className="bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden opacity-80">
                <div className="p-5 border-b border-stone-100 flex flex-wrap justify-between items-center gap-4 bg-red-50/30">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-red-500 text-xl">cancel</span>
                      <p className="font-mono text-sm font-medium text-stone-500">#{order.orderNumber?.slice(-8) || order._id?.slice(-8)}</p>
                    </div>
                    <p className="text-xs text-stone-400 mt-1 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">calendar_today</span>
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-red-100 text-red-800 border-red-200">
                      <span className="material-symbols-outlined text-sm">cancel</span>
                      Annulée
                    </span>
                    <span className="font-headline text-2xl text-stone-400">{formatPrice(order.totalAmount)} DA</span>
                  </div>
                </div>
                
                <div className="p-4 flex justify-end">
                  <button
                    onClick={() => deleteCancelledOrder(order._id)}
                    disabled={deletingId === order._id}
                    className="text-red-500 text-sm font-medium hover:underline flex items-center gap-1 disabled:opacity-50"
                  >
                    {deletingId === order._id ? (
                      <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-sm">delete_forever</span>
                        Supprimer définitivement
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Détails de la commande */}
      {showDetailModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setShowDetailModal(false)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-stone-100 px-6 py-4 flex justify-between items-center">
              <h2 className="font-headline text-xl text-primary">Détail de la commande</h2>
              <button onClick={() => setShowDetailModal(false)} className="w-8 h-8 rounded-full hover:bg-stone-100 transition flex items-center justify-center">
                <span className="material-symbols-outlined text-stone-400">close</span>
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="bg-stone-50 rounded-xl p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="text-xs text-stone-400">Numéro de commande</p>
                    <p className="font-mono font-medium">{selectedOrder.orderNumber}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-stone-400">Date</p>
                    <p className="text-sm">{formatDate(selectedOrder.createdAt)}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center pt-3 border-t border-stone-200">
                  <div>
                    <p className="text-xs text-stone-400">Statut</p>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold mt-1 ${getStatusColor(selectedOrder.orderStatus)}`}>
                      <span className="material-symbols-outlined text-sm">{getStatusIcon(selectedOrder.orderStatus)}</span>
                      {getStatusText(selectedOrder.orderStatus)}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-stone-400">Total</p>
                    <p className="text-2xl font-bold text-primary">{formatPrice(selectedOrder.totalAmount)} DA</p>
                  </div>
                </div>
              </div>

              {/* Adresse de livraison */}
              {selectedOrder.shippingAddress && (
                <div className="bg-blue-50 rounded-xl p-4">
                  <h3 className="font-medium text-primary mb-2 flex items-center gap-2">
                    <span className="material-symbols-outlined text-sm">local_shipping</span>
                    Adresse de livraison
                  </h3>
                  <p className="text-sm">
                    {selectedOrder.shippingAddress.firstName} {selectedOrder.shippingAddress.lastName}<br />
                    {selectedOrder.shippingAddress.phone && <span>Tél: {selectedOrder.shippingAddress.phone}<br /></span>}
                    {selectedOrder.shippingAddress.street}<br />
                    {selectedOrder.shippingAddress.commune}, {selectedOrder.shippingAddress.wilaya}
                  </p>
                </div>
              )}

              {/* Produits par vendeur */}
              <div>
                <h3 className="font-headline text-lg text-primary mb-3">Articles commandés</h3>
                {getItemsBySeller(selectedOrder.items).map((sellerGroup, idx) => (
                  <div key={idx} className="mb-4 border-b border-stone-100 last:border-0 pb-3">
                    {sellerGroup.items.map((item, itemIdx) => (
                      <div key={itemIdx} className="flex gap-3 p-3 bg-stone-50 rounded-xl ml-6 mb-2">
                        <div className="w-16 h-16 bg-white rounded-lg overflow-hidden flex-shrink-0">
                          <img 
                            src={getImageUrl(item.image || item.images?.[0])} 
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium">{item.name}</h4>
                          <p className="text-xs text-stone-400">Quantité: {item.quantity}</p>
                          <p className="text-sm font-bold text-primary mt-1">{formatPrice(item.price)} DA / unité</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold">{formatPrice(item.price * item.quantity)} DA</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="border-t border-stone-200 pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">Sous-total</span>
                  <span>{formatPrice(selectedOrder.totalAmount)} DA</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-stone-500">Livraison</span>
                  <span className="text-green-600">Offerte</span>
                </div>
                <div className="flex justify-between font-bold text-lg mt-3 pt-3 border-t border-stone-200">
                  <span>Total</span>
                  <span className="text-primary">{formatPrice(selectedOrder.totalAmount)} DA</span>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                {selectedOrder.orderStatus === 'pending' && (
                  <button
                    onClick={() => {
                      cancelOrder(selectedOrder._id);
                      setShowDetailModal(false);
                    }}
                    className="flex-1 py-2.5 border border-red-200 text-red-500 rounded-xl font-medium hover:bg-red-50 transition"
                  >
                    Annuler la commande
                  </button>
                )}
                {selectedOrder.orderStatus === 'delivered' && (
                  <button
                    onClick={() => {
                      reorder(selectedOrder);
                      setShowDetailModal(false);
                    }}
                    className="flex-1 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition"
                  >
                    Commander à nouveau
                  </button>
                )}
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="flex-1 py-2.5 border border-stone-200 text-stone-600 rounded-xl font-medium hover:bg-stone-50 transition"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Suivi de colis */}
      {trackingModal && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setTrackingModal(null)}>
    <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
      <div className="p-6">
        <div className="text-center mb-4">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl text-blue-600">local_shipping</span>
          </div>
          <h2 className="text-xl font-headline text-primary">Suivi de colis</h2>
          <p className="text-stone-500 text-sm mt-2">
            Commande #{trackingModal.orderNumber?.slice(-8)}
          </p>
        </div>

        <div className="space-y-4">
          {/* Numéro de suivi */}
          <div className="bg-stone-50 rounded-xl p-4">
            <p className="text-xs text-stone-400 mb-1">Numéro de suivi</p>
            <p className="font-mono font-medium">{trackingModal.trackingNumber || 'En cours d\'attribution'}</p>
            {trackingModal.carrier && (
              <p className="text-xs text-stone-500 mt-1">Transporteur: {trackingModal.carrier}</p>
            )}
          </div>
          
          {/* Timeline de suivi */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-green-600 text-sm">check</span>
              </div>
              <div>
                <p className="font-medium">Commande confirmée</p>
                <p className="text-xs text-stone-400">{formatDate(trackingModal.createdAt)}</p>
              </div>
            </div>
            
            {(trackingModal.orderStatus === 'processing' || trackingModal.orderStatus === 'shipped' || trackingModal.orderStatus === 'delivered') && (
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${trackingModal.orderStatus === 'processing' ? 'bg-blue-100' : 'bg-green-100'}`}>
                  <span className={`material-symbols-outlined text-sm ${trackingModal.orderStatus === 'processing' ? 'text-blue-600' : 'text-green-600'}`}>
                    {trackingModal.orderStatus === 'processing' ? 'hourglass_empty' : 'check'}
                  </span>
                </div>
                <div>
                  <p className="font-medium">Commande traitée</p>
                  <p className="text-xs text-stone-400">En cours de préparation</p>
                </div>
              </div>
            )}
            
            {trackingModal.orderStatus === 'shipped' && (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="material-symbols-outlined text-blue-600 text-sm">local_shipping</span>
                </div>
                <div>
                  <p className="font-medium">En cours de livraison</p>
                  <p className="text-xs text-stone-400">Votre colis est en route</p>
                </div>
              </div>
            )}
            
            {trackingModal.orderStatus === 'delivered' && (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="material-symbols-outlined text-green-600 text-sm">home</span>
                </div>
                <div>
                  <p className="font-medium">Livré</p>
                  <p className="text-xs text-stone-400">Colis livré avec succès</p>
                  {trackingModal.deliveredAt && (
                    <p className="text-xs text-stone-400">Le {new Date(trackingModal.deliveredAt).toLocaleDateString()}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {trackingModal.trackingNumber && (
          <button
            onClick={() => {
              // Simuler l'ouverture du lien de suivi
              alert(`Lien de suivi: https://track.carrier.com/${trackingModal.trackingNumber}`);
            }}
            className="w-full mt-4 py-2 bg-blue-500 text-white rounded-xl font-medium hover:bg-blue-600 transition"
          >
            Suivre sur le site du transporteur
          </button>
        )}

        <button
          onClick={() => setTrackingModal(null)}
          className="w-full mt-3 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition"
        >
          Fermer
        </button>
      </div>
    </div>
  </div>
)}

      {/* Modal Contact Vendeur */}
      // pages/client/Orders.jsx
// Cherchez le modal "Contact Vendeur" et modifiez-le :

{sellerContactModal && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setSellerContactModal(null)}>
    <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
      <div className="p-6">
        <div className="text-center mb-4">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl text-primary">storefront</span>
          </div>
          <h2 className="text-xl font-headline text-primary">{sellerContactModal.sellerName}</h2>
          <p className="text-stone-500 text-sm mt-2">Contactez le vendeur</p>
        </div>

        <div className="space-y-4">
          <button
            onClick={() => {
              // IMPORTANT: Extraire l'ID correctement
              const sellerId = sellerContactModal.sellerId?._id || sellerContactModal.sellerId;
              console.log('ID extrait pour navigation:', sellerId);
              window.location.href = `/client/msg?seller=${sellerId}`;
            }}
            className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition"
          >
            <span className="material-symbols-outlined">chat</span>
            Envoyer un message
          </button>
          
          <button
            onClick={() => {
              const sellerId = sellerContactModal.sellerId?._id || sellerContactModal.sellerId;
              navigator.clipboard.writeText(sellerId);
              showToast('ID vendeur copié', 'success');
            }}
            className="w-full flex items-center justify-center gap-2 py-3 border border-stone-200 text-stone-600 rounded-xl font-medium hover:bg-stone-50 transition"
          >
            <span className="material-symbols-outlined">content_copy</span>
            Copier l'ID du vendeur
          </button>
        </div>

        <button
          onClick={() => setSellerContactModal(null)}
          className="w-full mt-4 py-2.5 text-stone-500 rounded-xl font-medium hover:bg-stone-50 transition"
        >
          Fermer
        </button>
      </div>
    </div>
  </div>
)}

      {/* Modal Reçu */}
      {showReceipt && selectedOrder && (
        <ReceiptModal
          isOpen={showReceipt}
          onClose={() => setShowReceipt(false)}
          order={selectedOrder}
        />
      )}

      <style>{`
        @keyframes fadeInOut {
          0% { opacity: 0; transform: translateX(-50%) translateY(20px); }
          15% { opacity: 1; transform: translateX(-50%) translateY(0); }
          85% { opacity: 1; transform: translateX(-50%) translateY(0); }
          100% { opacity: 0; transform: translateX(-50%) translateY(-20px); }
        }
        .animate-fade-in-out {
          animation: fadeInOut 2.5s ease-in-out forwards;
        }
      `}</style>
    </ClientLayout>
  );
}