// pages/admin/AdminMyOrders.jsx - Version corrigée (suppression des variables inutilisées)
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
  const [commissionRate] = useState(15);
  
  // États pour les demandes de remboursement
  const [refundRequests, setRefundRequests] = useState([]);
  const [activeAdminTab, setActiveAdminTab] = useState('orders');
  const [selectedRefundRequest, setSelectedRefundRequest] = useState(null);
  const [showRefundRequestModal, setShowRefundRequestModal] = useState(false);
  const [refundResponse, setRefundResponse] = useState('');
  const [processingRefundRequest, setProcessingRefundRequest] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchMyOrders();
    fetchRefundRequests();
  }, [navigate]);

  const fetchMyOrders = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/my-orders');
      setOrders(response.data);
    } catch (error) {
      console.error('Erreur chargement mes commandes:', error);
      showToast('Erreur lors du chargement des commandes', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchRefundRequests = async () => {
    try {
      const response = await api.get('/refunds/requests');
      setRefundRequests(response.data);
    } catch (error) {
      console.error('Erreur chargement demandes:', error);
    }
  };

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
    if (window.confirm('⚠️ Annuler cette commande ?')) {
      try {
        await api.put(`/admin/my-orders/${orderId}/cancel`);
        showToast('Commande annulée avec succès', 'success');
        fetchMyOrders();
      } catch (error) {
        console.error('Erreur annulation:', error);
        showToast('Erreur lors de l\'annulation', 'error');
      }
    }
  };

  const handleApproveRefund = async (requestId) => {
    if (!refundResponse) {
      alert('Veuillez entrer une réponse');
      return;
    }
    
    setProcessingRefundRequest(true);
    try {
      await api.put(`/refunds/request/${requestId}/approve`, { 
        sellerResponse: refundResponse,
        refundAmount: selectedRefundRequest?.amount 
      });
      showToast('Remboursement approuvé', 'success');
      setShowRefundRequestModal(false);
      setRefundResponse('');
      fetchRefundRequests();
      fetchMyOrders();
    } catch (error) {
      console.error('Erreur:', error);
      showToast('Erreur lors de l\'approbation', 'error');
    } finally {
      setProcessingRefundRequest(false);
    }
  };

  const handleRejectRefund = async (requestId) => {
    if (!refundResponse) {
      alert('Veuillez entrer une raison de refus');
      return;
    }
    
    setProcessingRefundRequest(true);
    try {
      await api.put(`/refunds/request/${requestId}/reject`, { sellerResponse: refundResponse });
      showToast('Demande refusée', 'success');
      setShowRefundRequestModal(false);
      setRefundResponse('');
      fetchRefundRequests();
    } catch (error) {
      console.error('Erreur:', error);
      showToast('Erreur lors du refus', 'error');
    } finally {
      setProcessingRefundRequest(false);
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

  const calculateCommission = (amount) => {
    const commission = amount * (commissionRate / 100);
    const netForSeller = amount - commission;
    return { commission, netForSeller };
  };

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         order.userName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || order.orderStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const financialStats = {
    totalAmount: orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    totalCommission: orders.reduce((sum, o) => sum + (o.totalAmount * commissionRate / 100), 0),
    totalNet: orders.reduce((sum, o) => sum + (o.totalAmount * (100 - commissionRate) / 100), 0),
    paidOrders: orders.filter(o => o.paymentStatus === 'paid').length,
    pendingPayment: orders.filter(o => o.paymentStatus === 'pending').length
  };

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

        {/* Stats financières */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Total commandes</p>
            <p className="text-xl font-bold text-primary">{orders.length}</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Chiffre d'affaires</p>
            <p className="text-xl font-bold text-green-600">{formatPrice(financialStats.totalAmount)} DA</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Commission ({commissionRate}%)</p>
            <p className="text-xl font-bold text-amber-600">{formatPrice(financialStats.totalCommission)} DA</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Net vendeur</p>
            <p className="text-xl font-bold text-blue-600">{formatPrice(financialStats.totalNet)} DA</p>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm border">
            <p className="text-xs text-stone-400">Commandes payées</p>
            <p className="text-xl font-bold text-primary">{financialStats.paidOrders}/{financialStats.pendingPayment}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 border-b mb-6">
          <button
            onClick={() => setActiveAdminTab('orders')}
            className={`pb-3 px-2 font-medium transition ${
              activeAdminTab === 'orders' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'
            }`}
          >
            Mes Commandes ({orders.length})
          </button>
          <button
            onClick={() => setActiveAdminTab('refunds')}
            className={`pb-3 px-2 font-medium transition flex items-center gap-2 ${
              activeAdminTab === 'refunds' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'
            }`}
          >
            Demandes de remboursement ({refundRequests.filter(r => r.status === 'pending').length})
            {refundRequests.filter(r => r.status === 'pending').length > 0 && (
              <span className="bg-orange-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                {refundRequests.filter(r => r.status === 'pending').length}
              </span>
            )}
          </button>
        </div>

        {/* Onglet Mes Commandes */}
        {activeAdminTab === 'orders' && (
          <>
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
                      <th className="px-6 py-4">Commission</th>
                      <th className="px-6 py-4">Net vendeur</th>
                      <th className="px-6 py-4">Paiement</th>
                      <th className="px-6 py-4">Statut</th>
                      <th className="px-6 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="px-6 py-12 text-center text-stone-500">
                          Aucune commande trouvée pour vos produits
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map(order => {
                        const status = getStatusBadge(order.orderStatus);
                        const { commission, netForSeller } = calculateCommission(order.totalAmount || 0);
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
                            <td className="px-6 py-4 text-amber-600">{formatPrice(commission)} DA</td>
                            <td className="px-6 py-4 text-green-600">{formatPrice(netForSeller)} DA</td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                order.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' : 
                                order.paymentStatus === 'refunded' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                              }`}>
                                {order.paymentStatus === 'paid' ? 'Payé' : 
                                 order.paymentStatus === 'refunded' ? 'Remboursé' : 'En attente'}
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
          </>
        )}

        {/* Onglet Demandes de remboursement */}
{activeAdminTab === 'refunds' && (
  <div className="space-y-4">
    {refundRequests.length === 0 ? (
      <div className="text-center py-12 bg-white rounded-xl">
        <span className="material-symbols-outlined text-6xl text-stone-300">receipt</span>
        <p className="text-stone-400 mt-3">Aucune demande de remboursement</p>
      </div>
    ) : (
      refundRequests.map(request => {
        const statusColors = {
          pending: 'bg-yellow-100 text-yellow-700',
          approved: 'bg-green-100 text-green-700',
          rejected: 'bg-red-100 text-red-700',
          completed: 'bg-blue-100 text-blue-700'
        };
        const statusLabels = {
          pending: 'En attente',
          approved: 'Approuvé',
          rejected: 'Refusé',
          completed: 'Terminé'
        };
        
        // Fonction pour formater l'URL de l'image
        const getImageUrl = (imagePath) => {
          if (!imagePath) return null;
          if (imagePath.startsWith('http')) return imagePath;
          if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
          return `http://localhost:5000/uploads/refunds/${imagePath}`;
        };
        
        return (
          <div key={request._id} className="bg-white rounded-xl border border-stone-100 overflow-hidden shadow-sm hover:shadow-md transition">
            <div className="p-5 border-b border-stone-100">
              <div className="flex justify-between items-start flex-wrap gap-4">
                <div>
                  <p className="text-sm text-stone-400">Commande #{request.orderId?.orderNumber?.slice(-8)}</p>
                  <p className="font-medium text-primary mt-1">{request.userId?.name}</p>
                  <p className="text-xs text-stone-400">{request.userId?.email}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary">{request.amount} DA</p>
                  <span className={`inline-block mt-1 text-xs px-2 py-1 rounded-full ${statusColors[request.status]}`}>
                    {statusLabels[request.status]}
                  </span>
                </div>
              </div>
              
              <div className="mt-4 pt-4 border-t border-stone-100">
                <p className="text-xs text-stone-400 uppercase">Raison</p>
                <p className="text-sm mt-1">{request.reasonDescription}</p>
                
                {/* Affichage de l'image avec l'URL complète */}
                {request.proofImage && (
                  <div className="mt-3">
                    <p className="text-xs text-stone-400 uppercase mb-2">Preuve jointe</p>
                    <div className="flex items-start gap-3">
                      <img 
                        src={getImageUrl(request.proofImage)} 
                        alt="Preuve" 
                        className="w-24 h-24 object-cover rounded-lg cursor-pointer hover:opacity-80 transition border border-stone-200" 
                        onClick={() => window.open(getImageUrl(request.proofImage), '_blank')} 
                      />
                      <button
                        onClick={() => window.open(getImageUrl(request.proofImage), '_blank')}
                        className="text-xs text-blue-600 hover:underline mt-1"
                      >
                        Voir l'image en grand
                      </button>
                    </div>
                  </div>
                )}
                
                {request.additionalInfo && (
                  <div className="mt-3">
                    <p className="text-xs text-stone-400 uppercase">Informations supplémentaires</p>
                    <p className="text-sm mt-1 text-stone-600">{request.additionalInfo}</p>
                  </div>
                )}
              </div>
              
              {request.status === 'pending' && (
                <div className="mt-4 pt-4 border-t border-stone-100 flex gap-3">
                  <button
                    onClick={() => {
                      setSelectedRefundRequest(request);
                      setShowRefundRequestModal(true);
                      setRefundResponse('');
                    }}
                    className="flex-1 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition"
                  >
                    Approuver
                  </button>
                  <button
                    onClick={() => {
                      setSelectedRefundRequest(request);
                      setShowRefundRequestModal(true);
                      setRefundResponse('');
                    }}
                    className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition"
                  >
                    Refuser
                  </button>
                </div>
              )}
              
              {request.sellerResponse && request.status !== 'pending' && (
                <div className={`mt-4 pt-4 border-t rounded-lg p-3 ${
                  request.status === 'approved' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                }`}>
                  <p className="text-xs uppercase tracking-wider text-stone-500">Réponse du vendeur</p>
                  <p className="text-sm mt-1">{request.sellerResponse}</p>
                </div>
              )}
            </div>
          </div>
        );
      })
    )}
  </div>
)}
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
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-stone-50 p-3 rounded-lg">
                  <p className="text-xs text-stone-400 uppercase">Client</p>
                  <p className="font-medium">{selectedOrder.userName}</p>
                  <p className="text-sm">{selectedOrder.userEmail}</p>
                </div>
                <div className="bg-stone-50 p-3 rounded-lg">
                  <p className="text-xs text-stone-400 uppercase">Paiement</p>
                  <p className={`font-medium ${
                    selectedOrder.paymentStatus === 'paid' ? 'text-green-600' : 
                    selectedOrder.paymentStatus === 'refunded' ? 'text-red-600' : 'text-yellow-600'
                  }`}>
                    {selectedOrder.paymentStatus === 'paid' ? '✓ Payé' : 
                     selectedOrder.paymentStatus === 'refunded' ? '↺ Remboursé' : '⏳ En attente'}
                  </p>
                  <p className="text-xs text-stone-500">Méthode: {selectedOrder.paymentMethod === 'cash' ? 'Paiement à la livraison' : 'Carte bancaire'}</p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-primary/5 to-transparent rounded-xl p-4">
                <h3 className="font-headline text-primary mb-3">Détails financiers</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-stone-500">Montant total</span>
                    <span className="font-bold text-primary">{formatPrice(selectedOrder.totalAmount)} DA</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Commission ({commissionRate}%)</span>
                    <span className="text-amber-600">{formatPrice(selectedOrder.totalAmount * commissionRate / 100)} DA</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-medium">Net vendeur</span>
                    <span className="font-bold text-green-600">{formatPrice(selectedOrder.totalAmount * (100 - commissionRate) / 100)} DA</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-headline text-primary mb-3">Articles</h3>
                <div className="space-y-2">
                  {selectedOrder.items?.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center p-3 bg-stone-50 rounded-lg">
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-stone-400">Quantité: {item.quantity}</p>
                        <p className="text-xs text-primary">Vendeur: {item.sellerName || 'Vous'}</p>
                      </div>
                      <p className="font-bold">{formatPrice(item.price * item.quantity)} DA</p>
                    </div>
                  ))}
                </div>
              </div>

              {selectedOrder.trackingNumber && (
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-xs text-stone-400 uppercase">Numéro de suivi</p>
                  <p className="font-mono font-medium">{selectedOrder.trackingNumber}</p>
                  <p className="text-xs text-stone-500">Transporteur: {selectedOrder.carrier || 'Colissimo'}</p>
                </div>
              )}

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

      {/* Modal Réponse Demande de remboursement */}
      {showRefundRequestModal && selectedRefundRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowRefundRequestModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <h2 className="font-headline text-xl text-primary mb-4">
                {selectedRefundRequest.status === 'pending' ? 'Traiter la demande' : 'Réponse'}
              </h2>
              <p className="text-sm text-stone-500 mb-4">
                Commande #{selectedRefundRequest.orderId?.orderNumber}
              </p>
              
              <div className="mb-4">
                <label className="block text-sm text-stone-600 mb-1">Votre réponse *</label>
                <textarea
                  value={refundResponse}
                  onChange={(e) => setRefundResponse(e.target.value)}
                  rows={3}
                  className="w-full p-3 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
                  placeholder={selectedRefundRequest.status === 'pending' ? "Expliquez votre décision..." : ""}
                />
              </div>
              
              <div className="flex gap-3">
                {selectedRefundRequest.status === 'pending' && (
                  <>
                    <button
                      onClick={() => handleApproveRefund(selectedRefundRequest._id)}
                      disabled={processingRefundRequest}
                      className="flex-1 bg-green-600 text-white py-2.5 rounded-xl font-medium hover:bg-green-700 transition disabled:opacity-50"
                    >
                      {processingRefundRequest ? 'Traitement...' : 'Approuver'}
                    </button>
                    <button
                      onClick={() => handleRejectRefund(selectedRefundRequest._id)}
                      disabled={processingRefundRequest}
                      className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 transition disabled:opacity-50"
                    >
                      {processingRefundRequest ? 'Traitement...' : 'Refuser'}
                    </button>
                  </>
                )}
                <button
                  onClick={() => setShowRefundRequestModal(false)}
                  className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}