import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminSellers() {
  const navigate = useNavigate();
  const [sellers, setSellers] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [filter, setFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('sellers');
  
  // États pour l'historique des transactions
  const [showTransactionsModal, setShowTransactionsModal] = useState(false);
  const [sellerTransactions, setSellerTransactions] = useState([]);
  const [selectedTransactionSeller, setSelectedTransactionSeller] = useState(null);
  
  // États pour le système de paiement amélioré
  const [paymentMethod, setPaymentMethod] = useState('simulation');
  const [paymentDetails, setPaymentDetails] = useState({
    accountName: '',
    accountNumber: '',
    bankName: '',
    paypalEmail: ''
  });
  const [processingPayout, setProcessingPayout] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchSellers();
    fetchPendingRequests();
  }, [navigate]);

  const fetchSellers = async () => {
    try {
      const response = await api.get('/admin/sellers');
      setSellers(response.data);
    } catch (error) {
      console.error('Erreur chargement vendeurs:', error);
    }
  };

  const fetchPendingRequests = async () => {
    try {
      const response = await api.get('/admin/seller-requests');
      setPendingRequests(response.data);
    } catch (error) {
      console.error('Erreur chargement demandes:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSellerTransactions = async (seller) => {
    try {
      const response = await api.get(`/admin/sellers/${seller._id}/transactions`);
      setSellerTransactions(response.data);
      setSelectedTransactionSeller(seller);
      setShowTransactionsModal(true);
    } catch (error) {
      console.error('Erreur chargement transactions:', error);
      alert('Erreur lors du chargement de l\'historique');
    }
  };

  const handleApproveRequest = async (userId) => {
    if (window.confirm('Approuver cette demande de vendeur ?')) {
      try {
        await api.put(`/admin/seller-requests/${userId}/approve`);
        fetchPendingRequests();
        fetchSellers();
      } catch (error) {
        console.error('Erreur approbation:', error);
        alert('Erreur lors de l\'approbation');
      }
    }
  };

  const handleRejectRequest = async (userId) => {
    const reason = prompt('Raison du refus :');
    if (reason !== null) {
      try {
        await api.put(`/admin/seller-requests/${userId}/reject`, { reason });
        fetchPendingRequests();
      } catch (error) {
        console.error('Erreur refus:', error);
        alert('Erreur lors du refus');
      }
    }
  };

  const handleVerifySeller = async (sellerId) => {
    try {
      await api.put(`/admin/sellers/${sellerId}/verify`);
      fetchSellers();
    } catch (error) {
      console.error('Erreur vérification:', error);
      alert('Erreur lors de la vérification');
    }
  };

  const handleSuspendSeller = async (sellerId) => {
    if (window.confirm('Suspendre ce vendeur ?')) {
      try {
        await api.put(`/admin/sellers/${sellerId}/suspend`);
        fetchSellers();
      } catch (error) {
        console.error('Erreur suspension:', error);
        alert('Erreur lors de la suspension');
      }
    }
  };

  const handleProcessPayout = async () => {
    if (!payoutAmount || parseFloat(payoutAmount) <= 0) {
      alert('Veuillez entrer un montant valide');
      return;
    }
    
    const maxAmount = selectedSeller?.sellerInfo?.totalEarnings || 0;
    if (parseFloat(payoutAmount) > maxAmount) {
      alert(`Le montant ne peut pas dépasser ${maxAmount}€`);
      return;
    }
    
    setProcessingPayout(true);
    try {
      const payload = {
        amount: parseFloat(payoutAmount),
        paymentMethod: paymentMethod,
        paymentDetails: paymentDetails,
        description: `Paiement des ventes du ${new Date().toLocaleDateString()}`
      };
      
      const response = await api.post(`/admin/sellers/${selectedSeller._id}/process-payout`, payload);
      
      if (response.data.success) {
        alert(`✅ Paiement de ${payoutAmount}€ initié avec succès !\nCommission: ${response.data.transaction.commission}€\nNet vendeur: ${response.data.transaction.netAmount}€`);
        setShowPayoutModal(false);
        setPayoutAmount('');
        setPaymentMethod('simulation');
        setPaymentDetails({ accountName: '', accountNumber: '', bankName: '', paypalEmail: '' });
        fetchSellers();
      }
    } catch (error) {
      console.error('Erreur paiement:', error);
      alert(error.response?.data?.message || 'Erreur lors du paiement');
    } finally {
      setProcessingPayout(false);
    }
  };

  const filteredSellers = sellers.filter(seller => {
    const matchesSearch = seller.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         seller.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filter === 'all' || 
      (filter === 'verified' && seller.sellerInfo?.isVerified) ||
      (filter === 'unverified' && !seller.sellerInfo?.isVerified);
    return matchesSearch && matchesFilter;
  });

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value || 0);
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-700',
      processing: 'bg-blue-100 text-blue-700',
      completed: 'bg-green-100 text-green-700',
      failed: 'bg-red-100 text-red-700',
      cancelled: 'bg-gray-100 text-gray-700'
    };
    const labels = {
      pending: 'En attente',
      processing: 'En traitement',
      completed: 'Payé',
      failed: 'Échoué',
      cancelled: 'Annulé'
    };
    return { className: badges[status] || badges.pending, label: labels[status] || status };
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6 md:p-8">
        <header className="mb-6">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Vendeurs</h1>
          <p className="text-sm text-stone-500">Gérez les vendeurs, leurs paiements et leur historique</p>
        </header>

        {/* Tabs */}
        <div className="flex gap-4 border-b mb-6">
          <button
            onClick={() => setActiveTab('sellers')}
            className={`pb-3 px-2 font-medium transition ${
              activeTab === 'sellers' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'
            }`}
          >
            Vendeurs ({sellers.length})
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`pb-3 px-2 font-medium transition flex items-center gap-2 ${
              activeTab === 'requests' ? 'border-b-2 border-primary text-primary' : 'text-stone-500'
            }`}
          >
            Demandes en attente ({pendingRequests.length})
            {pendingRequests.length > 0 && (
              <span className="bg-orange-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                {pendingRequests.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'requests' ? (
          <div className="space-y-4">
            {pendingRequests.length === 0 ? (
              <div className="text-center py-12 bg-stone-50 rounded-xl">
                <span className="material-symbols-outlined text-6xl text-stone-300">how_to_reg</span>
                <p className="text-stone-400 mt-3">Aucune demande en attente</p>
              </div>
            ) : (
              pendingRequests.map(request => (
                <div key={request._id} className="bg-white rounded-xl border border-stone-100 overflow-hidden shadow-sm">
                  <div className="p-5">
                    <div className="flex items-start justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                          <span className="material-symbols-outlined text-amber-600 text-2xl">person_add</span>
                        </div>
                        <div>
                          <h3 className="font-headline text-lg text-primary">{request.name}</h3>
                          <p className="text-sm text-stone-500">{request.email}</p>
                          <p className="text-xs text-stone-400 mt-1">
                            Demandé le {new Date(request.sellerRequest.requestedAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApproveRequest(request._id)}
                          className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition flex items-center gap-2"
                        >
                          <span className="material-symbols-outlined text-sm">check_circle</span>
                          Approuver
                        </button>
                        <button
                          onClick={() => handleRejectRequest(request._id)}
                          className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition flex items-center gap-2"
                        >
                          <span className="material-symbols-outlined text-sm">cancel</span>
                          Refuser
                        </button>
                      </div>
                    </div>
                    
                    {request.sellerRequest.storeName && (
                      <div className="mt-4 pt-4 border-t border-stone-100">
                        <p className="text-xs text-stone-400 uppercase tracking-wider">Nom de la boutique</p>
                        <p className="text-sm font-medium">{request.sellerRequest.storeName}</p>
                      </div>
                    )}
                    
                    {request.sellerRequest.storeDescription && (
                      <div className="mt-3">
                        <p className="text-xs text-stone-400 uppercase tracking-wider">Description</p>
                        <p className="text-sm text-stone-600">{request.sellerRequest.storeDescription}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            {/* Filtres */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="relative flex-1 max-w-md">
                <input
                  type="text"
                  placeholder="Rechercher un vendeur..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
                />
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">search</span>
              </div>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              >
                <option value="all">Tous les vendeurs</option>
                <option value="verified">Vérifiés</option>
                <option value="unverified">Non vérifiés</option>
              </select>
            </div>

            {/* Sellers Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSellers.map(seller => (
                <div key={seller._id} className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-md transition">
                  <div className="p-6">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center">
                        <span className="material-symbols-outlined text-2xl text-primary">storefront</span>
                      </div>
                      <div className="flex-1">
                        <h3 className="font-headline text-lg text-primary">{seller.name}</h3>
                        <p className="text-sm text-stone-500">{seller.email}</p>
                      </div>
                    </div>
                    
                    <div className="space-y-3 mb-4">
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-500">Boutique:</span>
                        <span className="font-medium">{seller.sellerInfo?.storeName || 'Non défini'}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-500">Statut:</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs ${
                          seller.sellerInfo?.isVerified 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-amber-100 text-amber-700'
                        }`}>
                          {seller.sellerInfo?.isVerified ? 'Vérifié' : 'En attente'}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-500">Gains totaux:</span>
                        <span className="font-bold text-primary">{formatCurrency(seller.sellerInfo?.totalEarnings)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-500">Paiements reçus:</span>
                        <span className="font-medium">{seller.sellerInfo?.totalPayouts || 0}€</span>
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      {!seller.sellerInfo?.isVerified && (
                        <button
                          onClick={() => handleVerifySeller(seller._id)}
                          className="flex-1 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-medium hover:bg-green-200 transition"
                        >
                          Vérifier
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setSelectedSeller(seller);
                          setPayoutAmount('');
                          setPaymentMethod('simulation');
                          setPaymentDetails({ accountName: '', accountNumber: '', bankName: '', paypalEmail: '' });
                          setShowPayoutModal(true);
                        }}
                        className="flex-1 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-stone-700 transition"
                      >
                        Payer
                      </button>
                      <button
                        onClick={() => fetchSellerTransactions(seller)}
                        className="py-2 px-3 bg-blue-100 text-blue-600 rounded-lg text-sm hover:bg-blue-200 transition"
                        title="Historique des transactions"
                      >
                        <span className="material-symbols-outlined text-sm">history</span>
                      </button>
                      <button
                        onClick={() => handleSuspendSeller(seller._id)}
                        className="py-2 px-3 bg-red-100 text-red-600 rounded-lg text-sm hover:bg-red-200 transition"
                        title="Suspendre"
                      >
                        <span className="material-symbols-outlined text-sm">block</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredSellers.length === 0 && (
              <div className="text-center py-12 text-stone-500">Aucun vendeur trouvé</div>
            )}
          </>
        )}
      </div>

      {/* Modal Paiement amélioré */}
      {showPayoutModal && selectedSeller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowPayoutModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white p-5 border-b">
              <div className="flex justify-between items-center">
                <h2 className="font-headline text-xl text-primary">Paiement vendeur</h2>
                <button onClick={() => setShowPayoutModal(false)} className="text-stone-400">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3 bg-stone-50 rounded-lg">
                <p className="text-xs text-stone-400">Vendeur</p>
                <p className="font-medium">{selectedSeller.name}</p>
                <p className="text-sm text-stone-500">{selectedSeller.email}</p>
              </div>
              
              <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                <p className="text-xs text-stone-500">Gains disponibles</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(selectedSeller.sellerInfo?.totalEarnings)}</p>
              </div>
              
              <div>
                <label className="block text-sm text-stone-500 mb-1">Montant à payer (€)</label>
                <input
                  type="number"
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  placeholder="0.00"
                  max={selectedSeller.sellerInfo?.totalEarnings}
                  className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
                />
                <p className="text-xs text-stone-400 mt-1">
                  Commission site (15%): {formatCurrency(parseFloat(payoutAmount) * 0.15)}
                </p>
              </div>
              
              <div>
                <label className="block text-sm text-stone-500 mb-1">Mode de paiement</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
                >
                  <option value="simulation">💰 Simulation (Démo)</option>
                  <option value="bank_transfer">🏦 Virement bancaire</option>
                  <option value="paypal">💳 PayPal</option>
                  <option value="stripe">💎 Stripe</option>
                </select>
              </div>
              
              {paymentMethod === 'bank_transfer' && (
                <div className="space-y-3 p-3 bg-stone-50 rounded-lg">
                  <h3 className="text-sm font-medium">Coordonnées bancaires</h3>
                  <input
                    type="text"
                    placeholder="Titulaire du compte"
                    value={paymentDetails.accountName}
                    onChange={(e) => setPaymentDetails({ ...paymentDetails, accountName: e.target.value })}
                    className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    placeholder="IBAN"
                    value={paymentDetails.accountNumber}
                    onChange={(e) => setPaymentDetails({ ...paymentDetails, accountNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    placeholder="BIC / SWIFT"
                    value={paymentDetails.bankName}
                    onChange={(e) => setPaymentDetails({ ...paymentDetails, bankName: e.target.value })}
                    className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
              )}
              
              {paymentMethod === 'paypal' && (
                <div className="p-3 bg-stone-50 rounded-lg">
                  <input
                    type="email"
                    placeholder="Email PayPal"
                    value={paymentDetails.paypalEmail}
                    onChange={(e) => setPaymentDetails({ ...paymentDetails, paypalEmail: e.target.value })}
                    className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                  />
                </div>
              )}
              
              {paymentMethod === 'simulation' && (
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                  <p className="text-sm text-amber-700 flex items-center gap-2">
                    <span className="material-symbols-outlined text-base">info</span>
                    Mode simulation - Aucun virement réel n'est effectué
                  </p>
                </div>
              )}
              
              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleProcessPayout}
                  disabled={!payoutAmount || processingPayout}
                  className="flex-1 bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-stone-700 transition disabled:opacity-50"
                >
                  {processingPayout ? 'Traitement...' : `Payer ${payoutAmount ? formatCurrency(payoutAmount) : ''}`}
                </button>
                <button
                  onClick={() => setShowPayoutModal(false)}
                  className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Historique des transactions */}
      {showTransactionsModal && selectedTransactionSeller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowTransactionsModal(false)}>
          <div className="bg-white rounded-2xl max-w-3xl w-full mx-4 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white p-5 border-b">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="font-headline text-xl text-primary">Historique des transactions</h2>
                  <p className="text-sm text-stone-500">{selectedTransactionSeller.name}</p>
                </div>
                <button onClick={() => setShowTransactionsModal(false)} className="text-stone-400">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            <div className="p-5">
              {sellerTransactions.length === 0 ? (
                <div className="text-center py-12 text-stone-500">
                  <span className="material-symbols-outlined text-4xl mb-2">receipt</span>
                  <p>Aucune transaction pour ce vendeur</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sellerTransactions.map(tx => {
                    const status = getStatusBadge(tx.status);
                    return (
                      <div key={tx._id} className="p-4 bg-stone-50 rounded-lg hover:bg-stone-100 transition">
                        <div className="flex justify-between items-start flex-wrap gap-2">
                          <div>
                            <p className="font-mono text-xs text-stone-400">{tx.reference}</p>
                            <p className="text-sm font-medium mt-1">{new Date(tx.createdAt).toLocaleDateString()}</p>
                            <p className="text-xs text-stone-500 mt-1">{tx.description}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-primary">{tx.amount}€</p>
                            <p className="text-xs text-stone-400">Commission: {tx.commission}€</p>
                            <p className="text-xs text-green-600">Net: {tx.netAmount}€</p>
                            <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full ${status.className}`}>
                              {status.label}
                            </span>
                          </div>
                        </div>
                        {tx.paymentMethod && (
                          <div className="mt-2 pt-2 border-t border-stone-200">
                            <p className="text-xs text-stone-400">
                              Paiement via: {tx.paymentMethod === 'bank_transfer' ? 'Virement bancaire' : 
                                           tx.paymentMethod === 'paypal' ? 'PayPal' : 
                                           tx.paymentMethod === 'stripe' ? 'Stripe' : 'Simulation'}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  
                  {/* Résumé des transactions */}
                  <div className="mt-4 p-4 bg-primary/5 rounded-lg border border-primary/20">
                    <h3 className="font-medium text-primary mb-2">Résumé</h3>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-stone-500">Total versé</p>
                        <p className="font-bold text-primary">
                          {formatCurrency(sellerTransactions.reduce((sum, t) => sum + t.amount, 0))}
                        </p>
                      </div>
                      <div>
                        <p className="text-stone-500">Total commissions</p>
                        <p className="font-bold text-amber-600">
                          {formatCurrency(sellerTransactions.reduce((sum, t) => sum + t.commission, 0))}
                        </p>
                      </div>
                      <div>
                        <p className="text-stone-500">Nombre de transactions</p>
                        <p className="font-bold">{sellerTransactions.length}</p>
                      </div>
                      <div>
                        <p className="text-stone-500">Dernier paiement</p>
                        <p className="font-bold">
                          {sellerTransactions[0] ? new Date(sellerTransactions[0].createdAt).toLocaleDateString() : '-'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}