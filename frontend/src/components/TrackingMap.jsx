// components/TrackingMap.jsx - Version corrigée
import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';

export default function TrackingMap({ order, onClose }) {
  const [trackingInfo, setTrackingInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [remainingTime, setRemainingTime] = useState(null);
  const [trackingProgress, setTrackingProgress] = useState(0); // Renommé pour éviter conflit

  // Utiliser useCallback pour mémoriser la fonction
  const fetchTrackingInfo = useCallback(async () => {
    try {
      const response = await api.get(`/orders/tracking/${order._id}`);
      setTrackingInfo(response.data);
      setRemainingTime(response.data.remainingTime);
      setTrackingProgress(response.data.progress || 0);
      setLoading(false);
    } catch (error) {
      console.error('Erreur tracking:', error);
      setLoading(false);
    }
  }, [order._id]);

  // Fonction pour mettre à jour la progression en temps réel
  const updateRealTimeProgress = useCallback(async () => {
    try {
      const response = await api.get(`/orders/tracking/${order._id}/progress`);
      setTrackingProgress(response.data.progress);
      setRemainingTime(response.data.remainingTime);
    } catch (error) {
      console.error('Erreur mise à jour progression:', error);
    }
  }, [order._id]);

  // useEffect avec la fonction correctement gérée
  useEffect(() => {
    let isMounted = true;
    
    const loadTrackingInfo = async () => {
      if (!isMounted) return;
      await fetchTrackingInfo();
    };
    
    loadTrackingInfo();
    
    const interval = setInterval(() => {
      if (isMounted) {
        fetchTrackingInfo();
      }
    }, 30000);
    
    const progressInterval = setInterval(() => {
      if (isMounted) {
        updateRealTimeProgress();
      }
    }, 5000);
    
    return () => {
      isMounted = false;
      clearInterval(interval);
      clearInterval(progressInterval);
    };
  }, [fetchTrackingInfo, updateRealTimeProgress]);

  const getStatusIcon = (status) => {
    const icons = {
      order_placed: 'receipt',
      processing: 'hourglass_empty',
      shipped: 'local_shipping',
      out_for_delivery: 'delivery_truck',
      delivered: 'check_circle',
      cancelled: 'cancel'
    };
    return icons[status] || 'schedule';
  };

  const getStatusColor = (status) => {
    const colors = {
      order_placed: 'text-yellow-600 bg-yellow-100',
      processing: 'text-blue-600 bg-blue-100',
      shipped: 'text-purple-600 bg-purple-100',
      out_for_delivery: 'text-orange-600 bg-orange-100',
      delivered: 'text-green-600 bg-green-100',
      cancelled: 'text-red-600 bg-red-100'
    };
    return colors[status] || 'text-stone-600 bg-stone-100';
  };

  const formatDate = (date) => {
    if (!date) return '-';
    return new Date(date).toLocaleString('fr-FR', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
        <div className="bg-white rounded-2xl max-w-lg w-full mx-4 p-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-stone-500 mt-3">Chargement du suivi...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 bg-white p-5 border-b">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="font-headline text-xl text-primary">Suivi de colis</h2>
              <p className="text-xs text-stone-400 mt-1">Commande #{trackingInfo?.orderNumber?.slice(-8)}</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-stone-100 transition">
              <span className="material-symbols-outlined text-stone-400">close</span>
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Barre de progression */}
          {trackingInfo?.orderStatus !== 'delivered' && trackingInfo?.orderStatus !== 'cancelled' && (
            <div className="bg-stone-50 rounded-xl p-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-stone-500">Progression de la livraison</span>
                <span className="font-medium text-primary">{trackingProgress}%</span>
              </div>
              <div className="h-2 bg-stone-200 rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${trackingProgress}%` }}></div>
              </div>
              {remainingTime && (
                <p className="text-xs text-stone-500 mt-3 text-center">
                  ⏱️ Livraison estimée dans {remainingTime}
                </p>
              )}
            </div>
          )}

          {/* Carte de localisation */}
          {trackingInfo?.locationUrl && (
            <div className="bg-blue-50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="material-symbols-outlined text-blue-600">location_on</span>
                <span className="font-medium text-primary">Localisation du colis</span>
              </div>
              
              {trackingInfo?.currentLocation?.address && (
                <p className="text-sm text-stone-600 mb-2">
                  📍 {trackingInfo.currentLocation.address}
                </p>
              )}
              
              <a
                href={trackingInfo.locationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full bg-blue-600 text-white text-center py-2.5 rounded-lg font-medium hover:bg-blue-700 transition"
              >
                <span className="material-symbols-outlined text-sm align-middle mr-1">map</span>
                Voir sur Google Maps
              </a>
            </div>
          )}

          {/* Numéro de suivi */}
          {trackingInfo?.trackingNumber && (
            <div className="bg-stone-50 rounded-xl p-4">
              <p className="text-xs text-stone-400 uppercase mb-1">Numéro de suivi</p>
              <p className="font-mono font-medium">{trackingInfo.trackingNumber}</p>
              <p className="text-xs text-stone-500 mt-1">Transporteur: {trackingInfo.carrier}</p>
            </div>
          )}

          {/* Timeline de suivi */}
          <div>
            <h3 className="font-headline text-primary mb-4">Historique du suivi</h3>
            <div className="space-y-4">
              {trackingInfo?.trackingHistory?.map((event, idx) => (
                <div key={idx} className="flex gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${getStatusColor(event.status)}`}>
                    <span className="material-symbols-outlined text-sm">{getStatusIcon(event.status)}</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">
                      {event.status === 'order_placed' ? 'Commande confirmée' :
                       event.status === 'processing' ? 'En traitement' :
                       event.status === 'shipped' ? 'Expédiée' :
                       event.status === 'out_for_delivery' ? 'En cours de livraison' :
                       event.status === 'delivered' ? 'Livrée' : 
                       event.status === 'cancelled' ? 'Annulée' : event.status}
                    </p>
                    <p className="text-sm text-stone-500">{event.description}</p>
                    {event.location && <p className="text-xs text-stone-400 mt-1">📍 {event.location}</p>}
                    <p className="text-xs text-stone-400 mt-1">{formatDate(event.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Statistiques de livraison */}
          {trackingInfo?.orderStatus === 'delivered' && (
            <div className="bg-green-50 rounded-xl p-4">
              <h3 className="font-medium text-green-800 mb-2">✅ Livraison complétée</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-green-700">Date de livraison</span>
                  <span className="font-medium">{formatDate(trackingInfo.deliveredAt)}</span>
                </div>
                {trackingInfo.deliveryDuration && (
                  <div className="flex justify-between">
                    <span className="text-green-700">Délai de livraison</span>
                    <span className="font-medium">{trackingInfo.deliveryDuration} jours</span>
                  </div>
                )}
                {trackingInfo.deliveryDistance && (
                  <div className="flex justify-between">
                    <span className="text-green-700">Distance parcourue</span>
                    <span className="font-medium">{trackingInfo.deliveryDistance} km</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Adresse de livraison */}
          {trackingInfo?.shippingAddress && (
            <div className="bg-stone-50 rounded-xl p-4">
              <p className="text-xs text-stone-400 uppercase mb-2">Adresse de livraison</p>
              <p className="text-sm">
                {trackingInfo.shippingAddress.firstName} {trackingInfo.shippingAddress.lastName}<br />
                Tél: {trackingInfo.shippingAddress.phone}<br />
                {trackingInfo.shippingAddress.street}<br />
                {trackingInfo.shippingAddress.commune}, {trackingInfo.shippingAddress.wilaya}
              </p>
              {trackingInfo.shippingAddress.deliveryCenter && (
                <p className="text-xs text-primary mt-2">
                  📦 Centre: {trackingInfo.shippingAddress.deliveryCenter}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="p-5 border-t">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}