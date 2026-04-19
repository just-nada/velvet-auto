// pages/client/Notifications.jsx
import { useState, useEffect } from 'react';
import ClientLayout from './ClientLayout';
import api from '../../services/api';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const response = await api.get('/notifications');
      setNotifications(response.data);
    } catch (error) {
      console.error('Erreur chargement notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => n._id === id ? { ...n, isRead: true } : n)
      );
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit'
    });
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

  return (
    <ClientLayout>
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Notifications</h1>
            <p className="text-sm text-stone-500 mt-1">Toutes vos alertes et messages</p>
          </div>
          {notifications.length > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-sm text-primary hover:underline"
            >
              Tout marquer comme lu
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-stone-100">
            <span className="material-symbols-outlined text-6xl text-stone-300">notifications_off</span>
            <p className="text-stone-400 mt-3">Aucune notification</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map(notif => (
              <div
                key={notif._id}
                className={`bg-white rounded-xl p-5 border transition cursor-pointer hover:shadow-md ${
                  !notif.isRead ? 'border-primary/30 bg-primary/5' : 'border-stone-100'
                }`}
                onClick={() => !notif.isRead && markAsRead(notif._id)}
              >
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    notif.type === 'order' ? 'bg-blue-100 text-blue-600' :
                    notif.type === 'promotion' ? 'bg-amber-100 text-amber-600' :
                    'bg-primary/10 text-primary'
                  }`}>
                    <span className="material-symbols-outlined text-xl">
                      {notif.type === 'order' ? 'receipt_long' :
                       notif.type === 'promotion' ? 'local_offer' : 'notifications'}
                    </span>
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <h3 className="font-medium text-primary">{notif.title}</h3>
                      {!notif.isRead && (
                        <span className="w-2 h-2 bg-primary rounded-full"></span>
                      )}
                    </div>
                    <p className="text-sm text-stone-600 mt-1">{notif.message}</p>
                    <p className="text-xs text-stone-400 mt-2">{formatDate(notif.createdAt)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ClientLayout>
  );
}