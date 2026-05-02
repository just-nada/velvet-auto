// pages/seller/SellerPayouts.jsx – version finale
import { useState, useEffect } from 'react';
import SellerLayout from './SellerLayout';
import api from '../../services/api';
import { initSocket } from '../../services/socket';

export default function SellerPayouts() {
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({ totalEarned: 0, pendingPayout: 0, totalCommission: 0, totalPaid: 0 });
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [user, setUser] = useState(null);

  useEffect(() => { fetchUser(); }, []);
  const fetchUser = async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
    } catch (err) {
      console.error('Erreur chargement utilisateur:', err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const url = `/seller/payouts${filterStatus !== 'all' ? `?status=${filterStatus}` : ''}`;
      const res = await api.get(url);
      setTransactions(res.data.transactions || []);
      setStats(res.data.stats || { totalEarned: 0, pendingPayout: 0, totalCommission: 0, totalPaid: 0 });
    } catch (error) {
      console.error('Erreur chargement:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchData();
  }, [filterStatus, user]);

  useEffect(() => {
    if (!user?._id) return;
    const socket = initSocket(user._id);
    socket.on('payout-updated', () => fetchData());
    socket.on('gain-created', () => fetchData());
    return () => {
      socket.off('payout-updated');
      socket.off('gain-created');
    };
  }, [user]);

  const formatPrice = (p) => new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0 }).format(p);
  const getStatusBadge = (s) => {
    const badges = { pending: 'bg-yellow-100 text-yellow-700', processing: 'bg-blue-100 text-blue-700', completed: 'bg-green-100 text-green-700', cancelled: 'bg-red-100 text-red-700' };
    const labels = { pending: 'En attente', processing: 'En traitement', completed: 'Payé', cancelled: 'Annulé' };
    return { className: badges[s] || badges.pending, label: labels[s] || s };
  };
  const getTypeLabel = (type) => {
    if (type === 'order_payment') return 'Gain (vente)';
    if (type === 'seller_payout') return 'Paiement reçu';
    return type;
  };

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement des transactions...</p>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div className="p-6">
        <header className="mb-8">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Mes gains & paiements</h1>
          <p className="text-sm text-stone-500 mt-1">Suivez vos revenus et l’historique de vos versements</p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-xl p-5 shadow-sm border"><p className="text-stone-400 text-xs">Gains totaux (nets)</p><p className="font-headline text-2xl text-primary">{formatPrice(stats.totalEarned)} DA</p></div>
          <div className="bg-white rounded-xl p-5 shadow-sm border"><p className="text-stone-400 text-xs">En attente de paiement</p><p className="font-headline text-2xl text-amber-600">{formatPrice(stats.pendingPayout)} DA</p></div>
          <div className="bg-white rounded-xl p-5 shadow-sm border"><p className="text-stone-400 text-xs">Total commissions</p><p className="font-headline text-2xl text-amber-600">{formatPrice(stats.totalCommission)} DA</p></div>
          <div className="bg-white rounded-xl p-5 shadow-sm border"><p className="text-stone-400 text-xs">Total déjà perçu</p><p className="font-headline text-2xl text-green-600">{formatPrice(stats.totalPaid)} DA</p></div>
        </div>

        <div className="mb-6">
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-4 py-2 border rounded-lg">
            <option value="all">Tous</option><option value="pending">En attente</option><option value="processing">En traitement</option><option value="completed">Payés</option><option value="cancelled">Annulés</option>
          </select>
        </div>

        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="px-6 py-4 border-b"><h2 className="font-headline text-lg text-primary">Historique</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50"><tr className="text-left text-xs uppercase text-stone-500"><th className="px-6 py-3">Référence</th><th className="px-6 py-3">Type</th><th className="px-6 py-3">Date</th><th className="px-6 py-3">Montant brut</th><th className="px-6 py-3">Commission</th><th className="px-6 py-3">Net</th><th className="px-6 py-3">Statut</th></tr></thead>
              <tbody className="divide-y">
                {transactions.length === 0 ? <tr><td colSpan="7" className="px-6 py-8 text-center text-stone-400">Aucune transaction</td></tr> : transactions.map(tx => {
                  const status = getStatusBadge(tx.status);
                  return (
                    <tr key={tx._id} className="hover:bg-stone-50">
                      <td className="px-6 py-3 font-mono text-sm">{tx.reference || tx._id.slice(-8)}</td>
                      <td className="px-6 py-3 text-xs"><span className="px-2 py-1 rounded-full bg-stone-100">{getTypeLabel(tx.type)}</span></td>
                      <td className="px-6 py-3 text-sm">{new Date(tx.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-3">{formatPrice(tx.amount)} DA</td>
                      <td className="px-6 py-3 text-amber-600">{formatPrice(tx.commission)} DA</td>
                      <td className="px-6 py-3 font-bold text-green-600">{formatPrice(tx.netAmount)} DA</td>
                      <td className="px-6 py-3"><span className={`px-2 py-1 rounded-full text-xs ${status.className}`}>{status.label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6 p-4 bg-primary/5 rounded-xl border border-primary/10">
          <div className="flex items-start gap-3"><span className="material-symbols-outlined text-primary">info</span>
            <div><p className="text-sm font-medium text-primary">À propos des gains</p><p className="text-xs text-stone-500 mt-1">Les gains apparaissent automatiquement dès qu’une commande est marquée <strong>livrée</strong>. La plateforme prélève une commission de 15%. Les paiements sont effectués par l’administrateur et apparaissent dans la colonne « Paiement reçu ».</p></div>
          </div>
        </div>
      </div>
    </SellerLayout>
  );
}