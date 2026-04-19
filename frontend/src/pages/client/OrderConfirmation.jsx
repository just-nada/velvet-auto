// pages/client/OrderConfirmation.jsx
import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import ClientLayout from './ClientLayout';
import api from '../../services/api';

export default function OrderConfirmation() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) {
      navigate('/client/orders');
      return;
    }
    fetchOrder();
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const response = await api.get(`/orders/confirmation/${orderId}`);
      setOrder(response.data);
    } catch (error) {
      console.error('Erreur chargement commande:', error);
      navigate('/client/orders');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);
  };

  const getStatusInfo = (status) => {
    const statusMap = {
      pending: { text: 'En attente de validation', icon: 'schedule', color: 'text-yellow-600', bg: 'bg-yellow-100' },
      processing: { text: 'En cours de traitement', icon: 'hourglass_empty', color: 'text-blue-600', bg: 'bg-blue-100' },
      shipped: { text: 'Expédiée', icon: 'local_shipping', color: 'text-purple-600', bg: 'bg-purple-100' },
      delivered: { text: 'Livrée', icon: 'check_circle', color: 'text-green-600', bg: 'bg-green-100' },
      cancelled: { text: 'Annulée', icon: 'cancel', color: 'text-red-600', bg: 'bg-red-100' }
    };
    return statusMap[status] || statusMap.pending;
  };

  if (loading) {
    return (
      <ClientLayout>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </ClientLayout>
    );
  }

  if (!order) {
    return (
      <ClientLayout>
        <div className="text-center py-12">
          <p className="text-stone-500">Commande non trouvée</p>
          <Link to="/client/orders" className="text-primary mt-4 inline-block">
            Voir mes commandes
          </Link>
        </div>
      </ClientLayout>
    );
  }

  const statusInfo = getStatusInfo(order.orderStatus);

  return (
    <ClientLayout>
      <div className="max-w-2xl mx-auto">
        {/* Header de confirmation */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-4xl text-green-600">check_circle</span>
          </div>
          <h1 className="text-3xl font-headline text-primary mb-2">Commande confirmée !</h1>
          <p className="text-stone-500">Merci pour votre commande. Vous recevrez un email de confirmation.</p>
        </div>

        {/* Détails de la commande */}
        <div className="bg-white rounded-xl border border-stone-200 overflow-hidden mb-6">
          {/* En-tête commande */}
          <div className="p-5 bg-gradient-to-r from-primary/5 to-transparent border-b">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <div>
                <p className="text-xs text-stone-400 uppercase">N° commande</p>
                <p className="font-mono font-medium text-primary">#{order.orderNumber?.slice(-8) || order._id?.slice(-8)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-stone-400 uppercase">Date</p>
                <p>{new Date(order.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              </div>
            </div>
          </div>

          {/* Statut */}
          <div className="p-5 border-b bg-stone-50/30">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full ${statusInfo.bg} flex items-center justify-center`}>
                <span className={`material-symbols-outlined ${statusInfo.color}`}>{statusInfo.icon}</span>
              </div>
              <div>
                <p className="text-sm text-stone-500">Statut actuel</p>
                <p className={`font-medium ${statusInfo.color}`}>{statusInfo.text}</p>
              </div>
            </div>
          </div>

          {/* Articles */}
          <div className="p-5 border-b">
            <h3 className="font-headline text-primary mb-4">Articles commandés</h3>
            <div className="space-y-3">
              {order.items?.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center py-2">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-stone-100 rounded-lg overflow-hidden">
                      <img 
                        src={item.image?.startsWith('http') ? item.image : `http://localhost:5000${item.image || '/uploads/products/default.jpg'}`}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { e.target.src = 'https://placehold.co/48x48/eee/ccc?text=No+Image'; }}
                      />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{item.name}</p>
                      <p className="text-xs text-stone-400">Quantité: {item.quantity}</p>
                    </div>
                  </div>
                  <p className="font-bold">{formatPrice(item.price * item.quantity)} DA</p>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t">
              <div className="flex justify-between font-bold">
                <span>Total</span>
                <span className="text-primary text-xl">{formatPrice(order.totalAmount)} DA</span>
              </div>
            </div>
          </div>

          {/* Livraison */}
          <div className="p-5">
            <h3 className="font-headline text-primary mb-3">Informations de livraison</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-stone-400 text-sm">person</span>
                <div>
                  <p>{order.shippingAddress?.firstName} {order.shippingAddress?.lastName}</p>
                  <p className="text-sm text-stone-500">Tél: {order.shippingAddress?.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-stone-400 text-sm">location_on</span>
                <div>
                  <p>{order.shippingAddress?.street}</p>
                  <p>{order.shippingAddress?.commune}, {order.shippingAddress?.wilaya}</p>
                  <p className="text-sm text-stone-500">Mode: {order.deliveryMethod === 'express' ? 'Express' : order.deliveryMethod === 'concierge' ? 'Concierge' : 'Standard'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-4 justify-center">
          <Link to="/client/orders" className="px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition">
            Voir mes commandes
          </Link>
          <Link to="/client/products" className="px-6 py-3 border border-stone-200 rounded-xl font-medium hover:bg-stone-50 transition">
            Continuer mes achats
          </Link>
        </div>
      </div>
    </ClientLayout>
  );
}