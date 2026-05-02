// pages/client/Orders.jsx - Version complète avec demande de remboursement
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ClientLayout from './ClientLayout';
import api from '../../services/api';
import ReceiptModal from '../../components/ReceiptModal';
import TrackingMap from '../../components/TrackingMap';
import RefundRequestModal from '../../components/RefundRequestModal';
import ReviewModal from '../../components/ReviewModal';
import ReportSellerModal from '../../components/ReportSellerModal';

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

// Ajouter dans les useState de Orders.jsx
const [showReviewModal, setShowReviewModal] = useState(false);
const [selectedOrderForReview, setSelectedOrderForReview] = useState(null);
const [showReportModal, setShowReportModal] = useState(false);
const [selectedSellerForReport, setSelectedSellerForReport] = useState(null);
  
  // États pour le remboursement
  const [showRefundRequestModal, setShowRefundRequestModal] = useState(false);
  const [selectedOrderForRefund, setSelectedOrderForRefund] = useState(null);
  const [refundRequestStatus, setRefundRequestStatus] = useState({});
  
  // États pour le filtrage avancé
  const [deliveryStats, setDeliveryStats] = useState(null);
  const [filters, setFilters] = useState({
    wilaya: '',
    commune: '',
    deliveryCenter: '',
    dateFrom: '',
    dateTo: '',
    minAmount: '',
    maxAmount: '',
    minDuration: '',
    maxDuration: '',
    searchTerm: '',
    sortBy: 'date_desc'
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    fetchOrders();
    fetchDeliveryStats();
  }, [navigate]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const ordersRes = await api.get('/orders/my-orders');
      setOrders(ordersRes.data || []);
      await checkRefundRequests(ordersRes.data || []);
    } catch (error) {
      console.error('Erreur chargement commandes:', error);
      showToast('Erreur lors du chargement des commandes', 'error');
    } finally {
      setLoading(false);
    }
  };

  const checkRefundRequests = async (ordersList) => {
    const deliveredOrders = ordersList.filter(o => o.orderStatus === 'delivered');
    const statusMap = {};
    
    for (const order of deliveredOrders) {
      try {
        const response = await api.get(`/refunds/check/${order._id}`);
        if (response.data.hasRequest) {
          statusMap[order._id] = response.data.request.status;
        }
      } catch (error) {
        console.error('Erreur vérification demande:', error);
      }
    }
    setRefundRequestStatus(statusMap);
  };

  const fetchDeliveryStats = async () => {
    try {
      const response = await api.get('/orders/delivered-stats');
      setDeliveryStats(response.data);
    } catch (error) {
      console.error('Erreur chargement stats:', error);
    }
  };

  // Commandes filtrées
  const activeOrders = orders.filter(order => 
    order.orderStatus !== 'cancelled' && order.orderStatus !== 'delivered'
  );
  
  const deliveredOrders = orders.filter(order => order.orderStatus === 'delivered');
  const cancelledOrders = orders.filter(order => order.orderStatus === 'cancelled');

  const filteredDeliveredOrders = deliveredOrders.filter(order => {
    if (filters.wilaya && order.shippingAddress?.wilaya !== filters.wilaya) return false;
    if (filters.commune && order.shippingAddress?.commune !== filters.commune) return false;
    if (filters.deliveryCenter && order.shippingAddress?.deliveryCenter !== filters.deliveryCenter) return false;
    if (filters.dateFrom && new Date(order.deliveredAt) < new Date(filters.dateFrom)) return false;
    if (filters.dateTo && new Date(order.deliveredAt) > new Date(filters.dateTo)) return false;
    if (filters.minAmount && order.totalAmount < parseFloat(filters.minAmount)) return false;
    if (filters.maxAmount && order.totalAmount > parseFloat(filters.maxAmount)) return false;
    if (filters.minDuration && (order.deliveryDuration || 0) < parseInt(filters.minDuration)) return false;
    if (filters.maxDuration && (order.deliveryDuration || 0) > parseInt(filters.maxDuration)) return false;
    if (filters.searchTerm) {
      const search = filters.searchTerm.toLowerCase();
      const matchesOrderNumber = order.orderNumber?.toLowerCase().includes(search);
      const matchesProductName = order.items?.some(item => item.name?.toLowerCase().includes(search));
      if (!matchesOrderNumber && !matchesProductName) return false;
    }
    return true;
  }).sort((a, b) => {
    const sortBy = filters.sortBy;
    if (sortBy === 'date_desc') return new Date(b.deliveredAt) - new Date(a.deliveredAt);
    if (sortBy === 'date_asc') return new Date(a.deliveredAt) - new Date(b.deliveredAt);
    if (sortBy === 'amount_desc') return b.totalAmount - a.totalAmount;
    if (sortBy === 'amount_asc') return a.totalAmount - b.totalAmount;
    if (sortBy === 'duration_desc') return (b.deliveryDuration || 0) - (a.deliveryDuration || 0);
    if (sortBy === 'duration_asc') return (a.deliveryDuration || 0) - (b.deliveryDuration || 0);
    return 0;
  });

  const uniqueWilayas = [...new Set(deliveredOrders.map(order => order.shippingAddress?.wilaya).filter(Boolean))];
  const uniqueCommunes = [...new Set(deliveredOrders.map(order => ({
    name: order.shippingAddress?.commune,
    wilaya: order.shippingAddress?.wilaya
  })).filter(c => c.name))];
  const uniqueDeliveryCenters = [...new Set(deliveredOrders.map(order => order.shippingAddress?.deliveryCenter).filter(Boolean))];

  const getStatusColor = (status) => {
    switch(status) {
      case 'delivered': return 'bg-green-100 text-green-800 border-green-200';
      case 'shipped': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'out_for_delivery': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'processing': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    }
  };

  const getStatusText = (status) => {
    switch(status) {
      case 'delivered': return 'Livrée';
      case 'shipped': return 'Expédiée';
      case 'out_for_delivery': return 'En cours de livraison';
      case 'processing': return 'En traitement';
      case 'cancelled': return 'Annulée';
      default: return 'En attente';
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'delivered': return 'check_circle';
      case 'shipped': return 'local_shipping';
      case 'out_for_delivery': return 'delivery_truck';
      case 'processing': return 'hourglass_empty';
      case 'cancelled': return 'cancel';
      default: return 'schedule';
    }
  };

  const formatDate = (date) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('fr-FR', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
  };

  const formatDateTime = (date) => {
    if (!date) return '-';
    return new Date(date).toLocaleString('fr-FR', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);
  };

  const cancelOrder = async (orderId) => {
    if (!window.confirm('⚠️ Voulez-vous vraiment annuler cette commande ?')) return;
    
    setCancellingId(orderId);
    try {
      await api.put(`/orders/${orderId}/cancel`);
      showToast('Commande annulée avec succès', 'success');
      fetchOrders();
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

  // Dans Orders.jsx, remplacez la fonction contactSeller actuelle par celle-ci :

// Dans Orders.jsx, corrigez la fonction contactSeller :

// Dans Orders.jsx, remplacez la fonction contactSeller :

const contactSeller = (sellerGroup, product = null) => {
  // Récupérer l'ID du vendeur de manière fiable
  let sellerId = null;
  
  // Essayer différents chemins
  if (sellerGroup.sellerId) {
    sellerId = sellerGroup.sellerId._id || sellerGroup.sellerId;
  } else if (sellerGroup._id) {
    sellerId = sellerGroup._id;
  } else if (product && product.sellerId) {
    sellerId = product.sellerId._id || product.sellerId;
  }
  
  // Si toujours pas d'ID, chercher dans les items
  if (!sellerId && sellerGroup.items && sellerGroup.items[0]) {
    const firstItem = sellerGroup.items[0];
    if (firstItem.sellerId) {
      sellerId = firstItem.sellerId._id || firstItem.sellerId;
    }
  }
  
  console.log('🔵 Contact vendeur - ID:', sellerId);
  console.log('🔵 SellerGroup complet:', sellerGroup);
  
  if (!sellerId) {
    showToast('Erreur: Impossible de contacter ce vendeur', 'error');
    return;
  }
  
  // Construire l'URL
  let url = `/client/msg?seller=${sellerId}`;
  
  if (product) {
    const productId = product.productId || product._id;
    const productName = product.name || product.productName;
    if (productId) url += `&product=${productId}`;
    if (productName) url += `&productName=${encodeURIComponent(productName)}`;
  }
  
  navigate(url);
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

  // Dans Orders.jsx, vérifiez que getItemsBySeller est comme ceci :

const getItemsBySeller = (items) => {
  const sellerMap = new Map();
  items.forEach(item => {
    // Récupérer l'ID du vendeur de manière robuste
    let sellerId = null;
    if (item.sellerId) {
      sellerId = item.sellerId._id || item.sellerId;
    } else if (item.seller) {
      sellerId = item.seller._id || item.seller;
    }
    
    // Si pas d'ID vendeur, ignorer ce produit
    if (!sellerId) {
      console.warn('Produit sans ID vendeur:', item);
      return;
    }
    
    const sellerKey = sellerId.toString();
    
    if (!sellerMap.has(sellerKey)) {
      sellerMap.set(sellerKey, {
        sellerId: sellerId,  // Garder l'ID complet
        sellerName: item.sellerName || 'Velvet Officiel',
        items: []
      });
    }
    sellerMap.get(sellerKey).items.push(item);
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

        {/* Stats livraisons */}
        {deliveryStats && deliveryStats.totalDelivered > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-xl p-4 shadow-sm border">
              <p className="text-xs text-stone-400">Commandes livrées</p>
              <p className="text-2xl font-bold text-primary">{deliveryStats.totalDelivered}</p>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm border">
              <p className="text-xs text-stone-400">Délai moyen</p>
              <p className="text-2xl font-bold text-green-600">{deliveryStats.averageDeliveryDays} jours</p>
            </div>
            {deliveryStats.fastestDelivery && (
              <div className="bg-white rounded-xl p-4 shadow-sm border">
                <p className="text-xs text-stone-400">Plus rapide</p>
                <p className="text-xl font-bold text-blue-600">{deliveryStats.fastestDelivery.days} jours</p>
                <p className="text-[10px] text-stone-400">#{deliveryStats.fastestDelivery.orderNumber?.slice(-8)}</p>
              </div>
            )}
            {deliveryStats.slowestDelivery && (
              <div className="bg-white rounded-xl p-4 shadow-sm border">
                <p className="text-xs text-stone-400">Plus lent</p>
                <p className="text-xl font-bold text-orange-600">{deliveryStats.slowestDelivery.days} jours</p>
                <p className="text-[10px] text-stone-400">#{deliveryStats.slowestDelivery.orderNumber?.slice(-8)}</p>
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-4 border-b border-stone-200 mb-6">
          <button
            onClick={() => setActiveTab('active')}
            className={`pb-3 px-4 font-medium transition ${activeTab === 'active' ? 'border-b-2 border-primary text-primary' : 'text-stone-500 hover:text-primary'}`}
          >
            En cours ({activeOrders.length})
          </button>
          <button
            onClick={() => setActiveTab('delivered')}
            className={`pb-3 px-4 font-medium transition ${activeTab === 'delivered' ? 'border-b-2 border-primary text-primary' : 'text-stone-500 hover:text-primary'}`}
          >
            Livrées ({deliveredOrders.length})
          </button>
          <button
            onClick={() => setActiveTab('cancelled')}
            className={`pb-3 px-4 font-medium transition ${activeTab === 'cancelled' ? 'border-b-2 border-primary text-primary' : 'text-stone-500 hover:text-primary'}`}
          >
            Annulées ({cancelledOrders.length})
          </button>
        </div>

        {/* Commandes actives */}
        {activeTab === 'active' && (
          <div className="space-y-6">
            {activeOrders.map(order => (
              <div key={order._id} className="bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-md transition">
                <div className="p-5 border-b border-stone-100 flex flex-wrap justify-between items-center gap-4 bg-gradient-to-r from-white to-stone-50/30">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-primary text-xl">receipt</span>
                      <p className="font-mono text-sm font-medium text-primary">#{order.orderNumber?.slice(-8)}</p>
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
                <div className="p-5 space-y-4">
                  {getItemsBySeller(order.items).map((sellerGroup, idx) => (
  <div key={idx} className="border-b border-stone-100 last:border-0 pb-3 last:pb-0">
    <div className="flex justify-between items-center mb-2">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-stone-400 text-sm">storefront</span>
        <span className="text-sm font-medium text-primary">{sellerGroup.sellerName}</span>
      </div>
      <button 
        onClick={() => contactSeller(sellerGroup, sellerGroup.items[0])} 
        className="text-xs text-blue-600 hover:underline flex items-center gap-1"
      >
        <span className="material-symbols-outlined text-sm">chat</span> Contacter
      </button>
    </div>
                      {sellerGroup.items.map((item, itemIdx) => (
                        <div key={itemIdx} className="flex gap-3 items-center ml-6">
                          <div className="w-12 h-12 bg-stone-100 rounded-lg overflow-hidden flex-shrink-0">
                            <img src={getImageUrl(item.image)} alt={item.name} className="w-full h-full object-cover" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-medium text-sm">{item.name}</h3>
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
                    <button onClick={() => viewOrderDetails(order)} className="text-primary text-sm font-medium hover:underline flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">visibility</span> Voir détails
                    </button>
                    <button onClick={() => viewReceipt(order)} className="text-stone-600 text-sm font-medium hover:underline flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">receipt</span> Voir reçu
                    </button>
                  </div>
                  <div className="flex gap-3">
                    {order.orderStatus === 'shipped' && (
                      <button onClick={() => trackOrder(order)} className="text-blue-600 text-sm font-medium hover:underline flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">tracking</span> Suivre
                      </button>
                    )}
                    {order.orderStatus === 'pending' && (
                      <button onClick={() => cancelOrder(order._id)} disabled={cancellingId === order._id} className="text-red-500 text-sm font-medium hover:underline flex items-center gap-1 disabled:opacity-50">
                        {cancellingId === order._id ? <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div> : <>Annuler</>}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Commandes livrées */}
        {activeTab === 'delivered' && (
          <>
            <div className="bg-white rounded-xl p-4 mb-6 border border-stone-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-headline text-primary">Filtres avancés</h3>
                <button
                  onClick={() => setFilters({
                    wilaya: '', commune: '', deliveryCenter: '', dateFrom: '', dateTo: '',
                    minAmount: '', maxAmount: '', minDuration: '', maxDuration: '', searchTerm: '', sortBy: 'date_desc'
                  })}
                  className="text-xs text-primary hover:underline"
                >
                  Réinitialiser tout
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Rechercher</label>
                  <input
                    type="text"
                    value={filters.searchTerm}
                    onChange={(e) => setFilters({...filters, searchTerm: e.target.value})}
                    placeholder="N° commande, produit..."
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Wilaya</label>
                  <select
                    value={filters.wilaya}
                    onChange={(e) => setFilters({...filters, wilaya: e.target.value, commune: ''})}
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  >
                    <option value="">Toutes</option>
                    {uniqueWilayas.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Commune</label>
                  <select
                    value={filters.commune}
                    onChange={(e) => setFilters({...filters, commune: e.target.value})}
                    disabled={!filters.wilaya}
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm disabled:opacity-50"
                  >
                    <option value="">Toutes</option>
                    {uniqueCommunes
                      .filter(c => !filters.wilaya || c.wilaya === filters.wilaya)
                      .map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Centre de livraison</label>
                  <select
                    value={filters.deliveryCenter}
                    onChange={(e) => setFilters({...filters, deliveryCenter: e.target.value})}
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  >
                    <option value="">Tous</option>
                    {uniqueDeliveryCenters.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Date de</label>
                  <input
                    type="date"
                    value={filters.dateFrom}
                    onChange={(e) => setFilters({...filters, dateFrom: e.target.value})}
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Date à</label>
                  <input
                    type="date"
                    value={filters.dateTo}
                    onChange={(e) => setFilters({...filters, dateTo: e.target.value})}
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Montant min (DA)</label>
                  <input
                    type="number"
                    value={filters.minAmount}
                    onChange={(e) => setFilters({...filters, minAmount: e.target.value})}
                    placeholder="0"
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Montant max (DA)</label>
                  <input
                    type="number"
                    value={filters.maxAmount}
                    onChange={(e) => setFilters({...filters, maxAmount: e.target.value})}
                    placeholder="Illimité"
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Délai min (jours)</label>
                  <input
                    type="number"
                    value={filters.minDuration}
                    onChange={(e) => setFilters({...filters, minDuration: e.target.value})}
                    placeholder="0"
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Délai max (jours)</label>
                  <input
                    type="number"
                    value={filters.maxDuration}
                    onChange={(e) => setFilters({...filters, maxDuration: e.target.value})}
                    placeholder="Illimité"
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Trier par</label>
                  <select
                    value={filters.sortBy}
                    onChange={(e) => setFilters({...filters, sortBy: e.target.value})}
                    className="w-full p-2 border border-stone-200 rounded-lg text-sm"
                  >
                    <option value="date_desc">Date (récent → ancien)</option>
                    <option value="date_asc">Date (ancien → récent)</option>
                    <option value="amount_desc">Montant (plus élevé)</option>
                    <option value="amount_asc">Montant (plus faible)</option>
                    <option value="duration_desc">Délai (plus long)</option>
                    <option value="duration_asc">Délai (plus court)</option>
                  </select>
                </div>
              </div>
              
              <div className="mt-4 pt-3 border-t flex flex-wrap gap-2">
                {Object.entries(filters).map(([key, value]) => {
                  if (!value || key === 'sortBy') return null;
                  const labels = {
                    wilaya: 'Wilaya', commune: 'Commune', deliveryCenter: 'Centre',
                    dateFrom: 'À partir du', dateTo: 'Jusqu\'au',
                    minAmount: 'Min', maxAmount: 'Max', minDuration: 'Délai min',
                    maxDuration: 'Délai max', searchTerm: 'Recherche'
                  };
                  return (
                    <span key={key} className="inline-flex items-center gap-1 px-2 py-1 bg-primary/10 rounded-full text-xs">
                      {labels[key]}: {value}
                      <button
                        onClick={() => setFilters({...filters, [key]: ''})}
                        className="text-primary hover:text-primary/70"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
                {filters.sortBy !== 'date_desc' && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-primary/10 rounded-full text-xs">
                    Tri: {filters.sortBy === 'date_asc' ? 'Date croissante' : 
                           filters.sortBy === 'amount_desc' ? 'Montant décroissant' :
                           filters.sortBy === 'amount_asc' ? 'Montant croissant' :
                           filters.sortBy === 'duration_desc' ? 'Délai décroissant' :
                           filters.sortBy === 'duration_asc' ? 'Délai croissant' : 'Date décroissante'}
                  </span>
                )}
              </div>
            </div>

            {filteredDeliveredOrders.length === 0 ? (
              <div className="text-center py-20 bg-gradient-to-br from-stone-50 to-white rounded-3xl border border-stone-100">
                <div className="w-24 h-24 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="material-symbols-outlined text-4xl text-stone-300">package</span>
                </div>
                <h2 className="text-2xl font-headline text-primary mb-3">Aucune commande livrée</h2>
                <p className="text-stone-500 mb-6">Vous n'avez pas encore reçu de commande</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredDeliveredOrders.map(order => {
                  const refundStatus = refundRequestStatus[order._id];
                  const hasPendingRequest = refundStatus === 'pending';
                  const hasApprovedRequest = refundStatus === 'approved';
                  const hasRejectedRequest = refundStatus === 'rejected';
                  
                  return (
                    <div key={order._id} className="bg-white rounded-2xl shadow-sm border border-green-100 overflow-hidden hover:shadow-md transition">
                      <div className="p-5 border-b border-green-100 flex flex-wrap justify-between items-center gap-4 bg-gradient-to-r from-green-50/30 to-white">
                        <div>
                          <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined text-green-600 text-xl">check_circle</span>
                            <p className="font-mono text-sm font-medium text-primary">#{order.orderNumber?.slice(-8)}</p>
                          </div>
                          <p className="text-xs text-stone-400 mt-1">Commandée le {formatDate(order.createdAt)}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-green-100 text-green-800">
                            <span className="material-symbols-outlined text-sm">check_circle</span> Livrée
                          </span>
                          <span className="font-headline text-2xl text-primary">{formatPrice(order.totalAmount)} DA</span>
                        </div>
                      </div>
                      
                      <div className="p-5">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                          <div className="bg-stone-50 rounded-xl p-3">
                            <p className="text-xs text-stone-400">📅 Date de livraison</p>
                            <p className="font-medium">{formatDate(order.deliveredAt)}</p>
                            <p className="text-xs text-stone-500">à {formatDateTime(order.deliveredAt)}</p>
                          </div>
                          <div className="bg-stone-50 rounded-xl p-3">
                            <p className="text-xs text-stone-400">⏱️ Délai de livraison</p>
                            <p className="font-medium text-green-600">{order.deliveryDuration || '-'} jours</p>
                            {order.shippedAt && <p className="text-xs text-stone-500">Expédiée le {formatDate(order.shippedAt)}</p>}
                          </div>
                          <div className="bg-stone-50 rounded-xl p-3">
                            <p className="text-xs text-stone-400">📍 Destination</p>
                            <p className="font-medium">{order.shippingAddress?.commune || '-'}</p>
                            <p className="text-xs text-stone-500">{order.shippingAddress?.wilaya}</p>
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          {getItemsBySeller(order.items).map((sellerGroup, idx) => (
                            <div key={idx}>
                              {sellerGroup.items.map((item, itemIdx) => (
                                <div key={itemIdx} className="flex gap-3 items-center ml-6">
                                  <div className="w-12 h-12 bg-stone-100 rounded-lg overflow-hidden flex-shrink-0">
                                    <img src={getImageUrl(item.image)} alt={item.name} className="w-full h-full object-cover" />
                                  </div>
                                  <div className="flex-1">
                                    <h3 className="font-medium text-sm">{item.name}</h3>
                                    <p className="text-xs text-stone-400">Quantité: {item.quantity}</p>
                                  </div>
                                  <p className="font-bold text-sm">{formatPrice(item.price * item.quantity)} DA</p>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      <div className="bg-stone-50/50 p-4 flex flex-wrap justify-between items-center gap-3">
                        <div className="flex gap-3">
                          <button onClick={() => viewOrderDetails(order)} className="text-primary text-sm font-medium hover:underline flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">visibility</span> Voir détails
                          </button>
                          <button onClick={() => viewReceipt(order)} className="text-stone-600 text-sm font-medium hover:underline flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">receipt</span> Voir reçu
                          </button>
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => reorder(order)} className="text-primary text-sm font-medium hover:underline flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">repeat</span> Commander à nouveau
                          </button>

<div className="flex gap-2 mt-2">
  <button
  onClick={() => {
    const firstProduct = order.items[0];
    setSelectedOrderForReview({
      order,
      product: {
        productId: firstProduct.productId?._id || firstProduct.productId,
        name: firstProduct.name,
        image: firstProduct.image
      }
    });
    setShowReviewModal(true);
  }}
  className="text-xs text-primary hover:underline flex items-center gap-1"
>
  <span className="material-symbols-outlined text-sm">star</span>
  Laisser un avis
</button>
  
  <button
    onClick={() => {
      // Obtenir le vendeur du premier produit
      const seller = order.items[0];
      setSelectedSellerForReport({
        sellerId: seller.sellerId?._id || seller.sellerId,
        sellerName: seller.sellerName || 'Vendeur',
        orderId: order._id
      });
      setShowReportModal(true);
    }}
    className="text-xs text-red-500 hover:underline flex items-center gap-1"
  >
    <span className="material-symbols-outlined text-sm">flag</span>
    Signaler le vendeur
  </button>
</div>
                          
                          {hasPendingRequest && (
                            <div className="text-yellow-600 text-sm font-medium flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">hourglass_empty</span>
                              Demande en cours
                            </div>
                          )}
                          {hasApprovedRequest && (
                            <div className="text-green-600 text-sm font-medium flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">check_circle</span>
                              Remboursement approuvé
                            </div>
                          )}
                          {hasRejectedRequest && (
                            <div className="text-red-600 text-sm font-medium flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">cancel</span>
                              Demande refusée
                            </div>
                          )}
                          {!hasPendingRequest && !hasApprovedRequest && !hasRejectedRequest && (
                            <button
                              onClick={() => {
                                setSelectedOrderForRefund(order);
                                setShowRefundRequestModal(true);
                              }}
                              className="text-orange-600 text-sm font-medium hover:underline flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-sm">receipt</span>
                              Demander remboursement
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Commandes annulées */}
        {activeTab === 'cancelled' && (
          <div className="space-y-4">
            {cancelledOrders.map(order => (
              <div key={order._id} className="bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden opacity-80">
                <div className="p-5 border-b border-stone-100 flex flex-wrap justify-between items-center gap-4 bg-red-50/30">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-red-500 text-xl">cancel</span>
                      <p className="font-mono text-sm font-medium text-stone-500">#{order.orderNumber?.slice(-8)}</p>
                    </div>
                    <p className="text-xs text-stone-400 mt-1">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-red-100 text-red-800">
                      <span className="material-symbols-outlined text-sm">cancel</span> Annulée
                    </span>
                    <span className="font-headline text-2xl text-stone-400">{formatPrice(order.totalAmount)} DA</span>
                  </div>
                </div>
                <div className="p-4 flex justify-end">
                  <button onClick={() => deleteCancelledOrder(order._id)} disabled={deletingId === order._id} className="text-red-500 text-sm font-medium hover:underline flex items-center gap-1 disabled:opacity-50">
                    {deletingId === order._id ? <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div> : <>Supprimer</>}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Détails */}
      {showDetailModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setShowDetailModal(false)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
              <h2 className="font-headline text-xl text-primary">Détail de la commande</h2>
              <button onClick={() => setShowDetailModal(false)} className="w-8 h-8 rounded-full hover:bg-stone-100 transition">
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
                <div className="flex justify-between items-center pt-3 border-t">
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

              {selectedOrder.shippingAddress && (
                <div className="bg-blue-50 rounded-xl p-4">
                  <h3 className="font-medium text-primary mb-2 flex items-center gap-2">
                    <span className="material-symbols-outlined text-sm">local_shipping</span>
                    Adresse de livraison
                  </h3>
                  <p className="text-sm">
                    {selectedOrder.shippingAddress.firstName} {selectedOrder.shippingAddress.lastName}<br />
                    Tél: {selectedOrder.shippingAddress.phone}<br />
                    {selectedOrder.shippingAddress.street}<br />
                    {selectedOrder.shippingAddress.commune}, {selectedOrder.shippingAddress.wilaya}
                  </p>
                </div>
              )}

              <div>
                <h3 className="font-headline text-lg text-primary mb-3">Articles commandés</h3>
                {getItemsBySeller(selectedOrder.items).map((sellerGroup, idx) => (
                  <div key={idx}>
                    {sellerGroup.items.map((item, itemIdx) => (
                      <div key={itemIdx} className="flex gap-3 p-3 bg-stone-50 rounded-xl mb-2">
                        <div className="w-16 h-16 bg-white rounded-lg overflow-hidden flex-shrink-0">
                          <img src={getImageUrl(item.image)} alt={item.name} className="w-full h-full object-cover" />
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

              <div className="border-t pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">Sous-total</span>
                  <span>{formatPrice(selectedOrder.totalAmount)} DA</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-stone-500">Livraison</span>
                  <span className="text-green-600">Offerte</span>
                </div>
                <div className="flex justify-between font-bold text-lg mt-3 pt-3 border-t">
                  <span>Total</span>
                  <span className="text-primary">{formatPrice(selectedOrder.totalAmount)} DA</span>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                {selectedOrder.orderStatus === 'pending' && (
                  <button
                    onClick={() => { cancelOrder(selectedOrder._id); setShowDetailModal(false); }}
                    className="flex-1 py-2.5 border border-red-200 text-red-500 rounded-xl font-medium hover:bg-red-50 transition"
                  >
                    Annuler
                  </button>
                )}
                {selectedOrder.orderStatus === 'delivered' && (
                  <button
                    onClick={() => { reorder(selectedOrder); setShowDetailModal(false); }}
                    className="flex-1 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition"
                  >
                    Commander à nouveau
                  </button>
                )}
                <button onClick={() => setShowDetailModal(false)} className="flex-1 py-2.5 border border-stone-200 text-stone-600 rounded-xl font-medium hover:bg-stone-50 transition">
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tracking */}
      {trackingModal && (
        <TrackingMap order={trackingModal} onClose={() => setTrackingModal(null)} />
      )}

      {/* Modal Contact Vendeur */}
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
                    const sellerId = sellerContactModal.sellerId;
                    navigate(`/client/msg?seller=${sellerId}`);
                    setSellerContactModal(null);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition"
                >
                  <span className="material-symbols-outlined">chat</span>
                  Envoyer un message
                </button>
              </div>

              <button onClick={() => setSellerContactModal(null)} className="w-full mt-4 py-2.5 text-stone-500 rounded-xl font-medium hover:bg-stone-50 transition">
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reçu */}
      {showReceipt && selectedOrder && (
        <ReceiptModal isOpen={showReceipt} onClose={() => setShowReceipt(false)} order={selectedOrder} />
      )}

      {/* Modal Demande de remboursement */}
      {showRefundRequestModal && selectedOrderForRefund && (
        <RefundRequestModal
          isOpen={showRefundRequestModal}
          onClose={() => setShowRefundRequestModal(false)}
          order={selectedOrderForRefund}
          onSuccess={() => {
            setShowRefundRequestModal(false);
            fetchOrders();
            showToast('Demande de remboursement envoyée avec succès', 'success');
          }}
        />
      )}

      {showReviewModal && selectedOrderForReview && (
  <ReviewModal
    isOpen={showReviewModal}
    onClose={() => setShowReviewModal(false)}
    product={selectedOrderForReview.product}
    orderId={selectedOrderForReview.order._id}
    onSuccess={() => {
      fetchOrders();
    }}
  />
)}

{showReportModal && selectedSellerForReport && (
  <ReportSellerModal
    isOpen={showReportModal}
    onClose={() => setShowReportModal(false)}
    sellerId={selectedSellerForReport.sellerId}
    sellerName={selectedSellerForReport.sellerName}
    orderId={selectedSellerForReport.orderId}
    onSuccess={() => {}}
  />
)}

      <style>{`
        @keyframes fadeInOut {
          0% { opacity: 0; transform: translateX(-50%) translateY(20px); }
          15% { opacity: 1; transform: translateX(-50%) translateY(0); }
          85% { opacity: 1; transform: translateX(-50%) translateY(0); }
          100% { opacity: 0; transform: translateX(-50%) translateY(-20px); }
        }
        .animate-fade-in-out { animation: fadeInOut 2.5s ease-in-out forwards; }
      `}</style>
    </ClientLayout>
  );
}