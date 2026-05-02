// pages/seller/SellerNotifications.jsx
import { useState, useEffect } from 'react';
import SellerLayout from './SellerLayout';
import api from '../../services/api';

export default function SellerNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetchNotifications();
    fetchUnreadCount();
  }, []);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const response = await api.get('/notifications');
      setNotifications(response.data);
    } catch (error) {
      console.error('Erreur chargement notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await api.get('/notifications/unread-count');
      setUnreadCount(response.data.count || 0);
    } catch (error) {
      console.error('Erreur chargement compteur:', error);
    }
  };

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      fetchNotifications();
      fetchUnreadCount();
    } catch (error) {
      console.error('Erreur marquage lu:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/mark-all-read');
      fetchNotifications();
      fetchUnreadCount();
    } catch (error) {
      console.error('Erreur marquage tout lu:', error);
    }
  };

  const deleteNotification = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      fetchNotifications();
      fetchUnreadCount();
    } catch (error) {
      console.error('Erreur suppression:', error);
    }
  };

  const getTypeIcon = (type) => {
    switch(type) {
      case 'order': return 'receipt_long';
      case 'payment': return 'payments';
      case 'refund': return 'currency_exchange';
      case 'alert': return 'warning';
      default: return 'notifications';
    }
  };

  const getTypeColor = (type) => {
    switch(type) {
      case 'order': return 'bg-blue-100 text-blue-600';
      case 'payment': return 'bg-green-100 text-green-600';
      case 'refund': return 'bg-amber-100 text-amber-600';
      case 'alert': return 'bg-red-100 text-red-600';
      default: return 'bg-stone-100 text-stone-600';
    }
  };

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Notifications</h1>
            <p className="text-sm text-stone-500 mt-1">Centre de notifications</p>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-sm text-primary hover:underline flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm">done_all</span>
              Tout marquer comme lu
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="text-center py-20 bg-stone-50 rounded-2xl">
            <div className="w-20 h-20 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl text-stone-300">notifications_off</span>
            </div>
            <p className="text-stone-500 font-medium">Aucune notification</p>
            <p className="text-sm text-stone-400 mt-1">Vous serez notifié des nouvelles commandes et paiements</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map(notif => (
              <div 
                key={notif._id} 
                className={`bg-white rounded-xl border p-4 hover:shadow-md transition cursor-pointer ${!notif.isRead ? 'border-l-4 border-l-primary bg-primary/5' : 'border-stone-100'}`}
                onClick={() => markAsRead(notif._id)}
              >
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-full ${getTypeColor(notif.type)} flex items-center justify-center flex-shrink-0`}>
                    <span className="material-symbols-outlined text-lg">{getTypeIcon(notif.type)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="font-medium text-primary">{notif.title}</h3>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-stone-400">
                          {new Date(notif.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {!notif.isRead && (
                          <span className="w-2 h-2 bg-primary rounded-full"></span>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-stone-600 mt-1">{notif.message}</p>
                    {notif.orderId && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          window.location.href = `/seller/orders/${notif.orderId}`;
                        }}
                        className="mt-2 text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">receipt_long</span>
                        Voir la commande
                      </button>
                    )}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(notif._id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-red-50 transition text-stone-400 hover:text-red-500"
                  >
                    <span className="material-symbols-outlined text-sm">delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </SellerLayout>
  );
}