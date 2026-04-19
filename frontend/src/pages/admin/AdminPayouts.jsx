import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export default function AdminPayouts() {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchTransactions();
    fetchStats();
  }, [navigate, filterStatus, dateRange]);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      let url = '/admin/transactions';
      const params = new URLSearchParams();
      if (filterStatus !== 'all') params.append('status', filterStatus);
      if (dateRange.start) params.append('startDate', dateRange.start);
      if (dateRange.end) params.append('endDate', dateRange.end);
      if (params.toString()) url += `?${params.toString()}`;
      
      const response = await api.get(url);
      setTransactions(response.data);
    } catch (error) {
      console.error('Erreur chargement transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await api.get('/admin/payout-stats');
      setStats(response.data);
    } catch (error) {
      console.error('Erreur chargement stats:', error);
    }
  };

  const handleConfirmPayout = async (transactionId) => {
    try {
      await api.put(`/admin/transactions/${transactionId}/confirm`, {
        notes: 'Paiement confirmé par l\'administrateur'
      });
      fetchTransactions();
      fetchStats();
      setShowConfirmModal(false);
      setSelectedTransaction(null);
    } catch (error) {
      console.error('Erreur confirmation:', error);
      alert('Erreur lors de la confirmation');
    }
  };

  const handleCancelPayout = async (transactionId) => {
    if (window.confirm('Annuler ce paiement ? Les fonds seront recrédités au vendeur.')) {
      try {
        await api.put(`/admin/transactions/${transactionId}/cancel`, {
          notes: 'Paiement annulé par l\'administrateur'
        });
        fetchTransactions();
        fetchStats();
      } catch (error) {
        console.error('Erreur annulation:', error);
        alert('Erreur lors de l\'annulation');
      }
    }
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
      completed: 'Terminé',
      failed: 'Échoué',
      cancelled: 'Annulé'
    };
    return { className: badges[status] || badges.pending, label: labels[status] || status };
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);
  };

  const COLORS = ['#745757', '#e8c2c2', '#d4af37', '#a67c7c'];

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Gestion des paiements</h1>
            <p className="text-sm text-stone-500 mt-1">Suivez et gérez les paiements aux vendeurs</p>
          </div>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
              <p className="text-xs text-stone-400 uppercase tracking-wider">Total versé</p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(stats.totalPaid)}</p>
            </div>
            <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
              <p className="text-xs text-stone-400 uppercase tracking-wider">Commissions perçues</p>
              <p className="text-2xl font-bold text-amber-600">{formatCurrency(stats.totalCommission)}</p>
            </div>
            <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
              <p className="text-xs text-stone-400 uppercase tracking-wider">Paiements en attente</p>
              <p className="text-2xl font-bold text-yellow-600">{formatCurrency(stats.pendingPayouts)}</p>
            </div>
            <div className="bg-gradient-to-br from-white to-stone-50 rounded-xl p-4 shadow-sm border border-stone-100">
              <p className="text-xs text-stone-400 uppercase tracking-wider">Transactions</p>
              <p className="text-2xl font-bold text-primary">{transactions.length}</p>
            </div>
          </div>
        )}

        {/* Graphiques */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
            <h2 className="font-headline text-lg text-primary mb-4">Évolution des paiements</h2>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={stats?.monthlyStats || []}>
                <XAxis dataKey="_id" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Line type="monotone" dataKey="total" stroke="#745757" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-100">
            <h2 className="font-headline text-lg text-primary mb-4">Top vendeurs payés</h2>
            <div className="space-y-3">
              {stats?.topSellers?.slice(0, 5).map((seller, idx) => (
                <div key={seller._id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-primary/50">#{idx + 1}</span>
                    <span className="font-medium">{seller.sellerName}</span>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-primary">{formatCurrency(seller.total)}</p>
                    <p className="text-xs text-stone-400">{seller.count} paiements</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Filtres */}
        <div className="bg-white rounded-xl p-4 mb-6 shadow-sm border border-stone-100">
          <div className="flex flex-wrap gap-4">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="processing">En traitement</option>
              <option value="completed">Terminés</option>
              <option value="cancelled">Annulés</option>
            </select>
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
              className="px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              placeholder="Date début"
            />
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
              className="px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              placeholder="Date fin"
            />
            {(dateRange.start || dateRange.end || filterStatus !== 'all') && (
              <button
                onClick={() => {
                  setDateRange({ start: '', end: '' });
                  setFilterStatus('all');
                }}
                className="px-4 py-2 text-primary hover:underline"
              >
                Réinitialiser
              </button>
            )}
          </div>
        </div>

        {/* Tableau des transactions */}
        <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50 border-b">
                <tr className="text-left text-xs uppercase tracking-wider text-stone-500">
                  <th className="px-6 py-4">Référence</th>
                  <th className="px-6 py-4">Vendeur</th>
                  <th className="px-6 py-4">Montant</th>
                  <th className="px-6 py-4">Commission</th>
                  <th className="px-6 py-4">Net</th>
                  <th className="px-6 py-4">Statut</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-6 py-12 text-center text-stone-500">
                      Aucune transaction trouvée
                    </td>
                  </tr>
                ) : (
                  transactions.map(transaction => {
                    const status = getStatusBadge(transaction.status);
                    return (
                      <tr key={transaction._id} className="hover:bg-stone-50 transition">
                        <td className="px-6 py-4 font-mono text-sm">{transaction.reference}</td>
                        <td className="px-6 py-4">
                          <p className="font-medium">{transaction.sellerName}</p>
                          <p className="text-xs text-stone-400">{transaction.sellerEmail}</p>
                        </td>
                        <td className="px-6 py-4 font-bold text-primary">{formatCurrency(transaction.amount)}</td>
                        <td className="px-6 py-4 text-amber-600">{formatCurrency(transaction.commission)}</td>
                        <td className="px-6 py-4">{formatCurrency(transaction.netAmount)}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${status.className}`}>
                            {status.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm">{new Date(transaction.createdAt).toLocaleDateString()}</td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            {transaction.status === 'processing' && (
                              <button
                                onClick={() => {
                                  setSelectedTransaction(transaction);
                                  setShowConfirmModal(true);
                                }}
                                className="p-1.5 bg-green-100 rounded-lg text-green-600 hover:bg-green-200 transition"
                                title="Confirmer"
                              >
                                <span className="material-symbols-outlined text-sm">check_circle</span>
                              </button>
                            )}
                            {(transaction.status === 'pending' || transaction.status === 'processing') && (
                              <button
                                onClick={() => handleCancelPayout(transaction._id)}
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

      {/* Modal Confirmation Paiement */}
      {showConfirmModal && selectedTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowConfirmModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-headline text-xl text-primary">Confirmer le paiement</h2>
              <button onClick={() => setShowConfirmModal(false)} className="text-stone-400">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="space-y-4">
              <div className="p-3 bg-stone-50 rounded-lg">
                <p className="text-sm text-stone-500">Référence</p>
                <p className="font-mono text-sm">{selectedTransaction.reference}</p>
              </div>
              <div className="p-3 bg-stone-50 rounded-lg">
                <p className="text-sm text-stone-500">Vendeur</p>
                <p className="font-medium">{selectedTransaction.sellerName}</p>
                <p className="text-xs text-stone-400">{selectedTransaction.sellerEmail}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-stone-50 rounded-lg">
                  <p className="text-xs text-stone-500">Montant brut</p>
                  <p className="font-bold text-primary">{formatCurrency(selectedTransaction.amount)}</p>
                </div>
                <div className="p-3 bg-stone-50 rounded-lg">
                  <p className="text-xs text-stone-500">Commission (15%)</p>
                  <p className="font-bold text-amber-600">{formatCurrency(selectedTransaction.commission)}</p>
                </div>
              </div>
              <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                <p className="text-sm text-stone-500">Net à verser</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(selectedTransaction.netAmount)}</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => handleConfirmPayout(selectedTransaction._id)}
                  className="flex-1 bg-green-600 text-white py-2.5 rounded-xl font-medium hover:bg-green-700 transition"
                >
                  Confirmer le paiement
                </button>
                <button
                  onClick={() => setShowConfirmModal(false)}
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