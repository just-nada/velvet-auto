// pages/seller/SellerLayout.jsx - Version avec children
import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import ProfileModal from '../../components/ProfileModal';
import api from '../../services/api';
import { initSocket } from '../../services/socket';

const MenuItem = ({ path, icon, label, isActive, badge }) => (
  <Link
    to={path}
    className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 group ${
      isActive(path)
        ? 'bg-primary/10 text-primary font-medium'
        : 'text-stone-500 hover:bg-stone-100 hover:text-primary'
    }`}
  >
    <span className="material-symbols-outlined text-xl">{icon}</span>
    <span className="text-sm flex-1">{label}</span>
    {badge && (
      <span className="text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded-full">{badge}</span>
    )}
    {isActive(path) && (
      <span className="w-1 h-5 bg-primary rounded-full"></span>
    )}
  </Link>
);

export default function SellerLayout({ children }) {  // ← Utiliser children au lieu de Outlet
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  const getAvatarUrl = () => {
    if (!user?.avatar) return null;
    if (user.avatar.startsWith('http')) return user.avatar;
    if (user.avatar.startsWith('data:')) return user.avatar;
    if (user.avatar.startsWith('/uploads/')) return `http://localhost:5000${user.avatar}`;
    return `http://localhost:5000/uploads/avatars/${user.avatar}`;
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await api.get('/notifications/unread-count');
      setUnreadCount(response.data.count || 0);
    } catch (error) {
      console.error('Erreur chargement compteur notifications:', error);
    }
  };

  const fetchPendingOrdersCount = async () => {
    try {
      const response = await api.get('/seller/orders/pending-count');
      setPendingOrdersCount(response.data.count || 0);
    } catch (error) {
      console.error('Erreur chargement commandes en attente:', error);
    }
  };

  useEffect(() => {
    if (user?._id) {
      const socket = initSocket(user._id);
      socket.on('new-notification', () => {
        fetchUnreadCount();
      });
      socket.on('new-order', () => {
        fetchPendingOrdersCount();
        fetchUnreadCount();
      });
      return () => {
        socket.off('new-notification');
        socket.off('new-order');
      };
    }
  }, [user?._id]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    
    const fetchUser = async () => {
      try {
        const response = await api.get('/auth/me');
        if (response.data.role !== 'seller' && response.data.role !== 'admin') {
          navigate('/client/dashboard');
          return;
        }
        setUser(response.data);
        localStorage.setItem('velvetUser', JSON.stringify(response.data));
        fetchUnreadCount();
        fetchPendingOrdersCount();
      } catch (error) {
        console.error('Erreur:', error);
        if (error.response?.status === 401) {
          localStorage.removeItem('token');
          navigate('/auth');
        }
      } finally {
        setLoading(false);
      }
    };
    
    fetchUser();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('velvetUser');
    navigate('/auth');
  };

  const handleUpdateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
  };

  const isActive = (path) => location.pathname === path;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fbf9f6] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-stone-500">Chargement...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fbf9f6]">
      {/* Sidebar Vendeur */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-[#e8e3dc] z-30 flex flex-col shadow-sm">
        <div className="px-5 py-5 border-b border-[#e8e3dc]">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-headline italic tracking-wide text-primary">Velvet</h1>
              <p className="text-[8px] text-primary/40 uppercase tracking-[0.3em] font-serif mt-0.5">Seller Space</p>
            </div>
            <div className="w-6 h-px bg-primary/20"></div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-0.5 overflow-y-auto">
  <MenuItem path="/seller/dashboard" icon="dashboard" label="Dashboard" isActive={isActive} />
  <MenuItem path="/seller/products" icon="inventory_2" label="Mes Produits" isActive={isActive} />
  <MenuItem path="/seller/orders" icon="receipt_long" label="Commandes" isActive={isActive} badge={pendingOrdersCount > 0 ? pendingOrdersCount : null} />
  <MenuItem path="/seller/sales" icon="bar_chart" label="Mes Ventes" isActive={isActive} />
  <MenuItem path="/seller/payouts" icon="payments" label="Mes Gains" isActive={isActive} />
  <MenuItem path="/seller/messages" icon="chat" label="Messagerie" isActive={isActive} badge={unreadCount > 0 ? unreadCount : null} />
  
  <div className="my-3">
    <div className="w-full h-px bg-stone-100"></div>
  </div>
  
  <MenuItem path="/seller/settings" icon="settings" label="Paramètres" isActive={isActive} />
</nav>

        <div className="p-4 border-t border-[#e8e3dc]">
          <div className="flex items-center gap-2 text-[10px] text-stone-400">
            <div className="w-1 h-1 rounded-full bg-primary/40"></div>
            <span>Velvet Workshop v1.0</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 min-h-screen">
        <div className="bg-white/95 backdrop-blur-sm border-b border-[#e8e3dc] sticky top-0 z-20">
          <div className="px-6 py-3 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-headline italic text-primary">Espace Vendeur</h1>
              <p className="text-[10px] text-stone-400 mt-0.5">Gérez votre boutique et vos ventes</p>
            </div>

            <div className="flex items-center gap-6">
              <Link to="/seller/notifications" className="relative flex items-center gap-2 text-stone-500 hover:text-primary transition">
                <span className="material-symbols-outlined text-xl">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <div className="hidden md:block w-px h-6 bg-[#e8e3dc]"></div>
              
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setShowProfileModal(true)}>
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-medium text-primary">{user?.name?.split(' ')[0] || 'Vendeur'}</p>
                    <p className="text-[9px] text-stone-400 uppercase tracking-wider">
                      {user?.storeName || user?.sellerInfo?.storeName || 'Boutique'}
                    </p>
                  </div>
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white text-sm font-bold shadow-md overflow-hidden">
                      {getAvatarUrl() ? (
                        <img src={getAvatarUrl()} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        <span className="material-symbols-outlined text-white">storefront</span>
                      )}
                    </div>
                    <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"></div>
                  </div>
                </div>
                
                <button
                  onClick={handleLogout}
                  className="flex items-center justify-center w-8 h-8 rounded-lg text-stone-400 hover:text-red-500 hover:bg-red-50 transition-all duration-200"
                  title="Déconnexion"
                >
                  <span className="material-symbols-outlined text-xl">logout</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 md:p-8">
          {children}  {/* ← Ici, on affiche le contenu des pages enfants */}
        </div>
      </main>

      <ProfileModal
        user={user}
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        onUpdate={handleUpdateUser}
      />
    </div>
  );
}