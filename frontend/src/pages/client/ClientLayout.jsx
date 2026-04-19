// ClientLayout.jsx
import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import ProfileModal from '../../components/ProfileModal';
import api from '../../services/api';

const MenuItem = ({ path, icon, label, isActive }) => (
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
    {isActive(path) && (
      <span className="w-1 h-5 bg-primary rounded-full"></span>
    )}
  </Link>
);

export default function ClientLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [becomeSellerLoading, setBecomeSellerLoading] = useState(false);
  const [showBecomeSellerModal, setShowBecomeSellerModal] = useState(false);

  const getAvatarUrl = () => {
    if (!user?.avatar) return null;
    if (user.avatar.startsWith('http')) return user.avatar;
    if (user.avatar.startsWith('data:')) return user.avatar;
    if (user.avatar.startsWith('/uploads/')) return `http://localhost:5000${user.avatar}`;
    return `http://localhost:5000/uploads/avatars/${user.avatar}`;
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    
    const fetchUser = async () => {
      try {
        const response = await api.get('/auth/me');
        setUser(response.data);
        localStorage.setItem('velvetUser', JSON.stringify(response.data));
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

  const handleBecomeSeller = async () => {
    setBecomeSellerLoading(true);
    try {
      const response = await api.post('/users/request-seller');
      setUser(response.data);
      localStorage.setItem('velvetUser', JSON.stringify(response.data));
      setShowBecomeSellerModal(false);
      alert('✅ Votre demande a été envoyée à l\'administrateur.');
    } catch (error) {
      console.error('Erreur:', error);
      alert(error.response?.data?.message || 'Erreur lors de la demande');
    } finally {
      setBecomeSellerLoading(false);
    }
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
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-[#e8e3dc] z-30 flex flex-col shadow-sm">
        <div className="px-5 py-5 border-b border-[#e8e3dc]">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-headline italic tracking-wide text-primary">Velvet</h1>
              <p className="text-[8px] text-primary/40 uppercase tracking-[0.3em] font-serif mt-0.5">Workshop</p>
            </div>
            <div className="w-6 h-px bg-primary/20"></div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-0.5 overflow-y-auto">
          {/* 1. Tableau de bord */}
          <MenuItem path="/client/dashboard" icon="dashboard" label="Tableau de bord" isActive={isActive} />
          
          {/* 2. Catalogue */}
          <MenuItem path="/client/products" icon="shopping_bag" label="Catalogue" isActive={isActive} />
          
          {/* 3. Favoris */}
          <MenuItem path="/client/favorites" icon="favorite" label="Favoris" isActive={isActive} />
          
          {/* 4. Mes commandes */}
          <MenuItem path="/client/orders" icon="receipt_long" label="Mes commandes" isActive={isActive} />
          
          {/* 5. Livraison */}
          <MenuItem path="/client/shipping" icon="local_shipping" label="Livraison" isActive={isActive} />
          
          {/* 6. Messagerie */}
          <MenuItem path="/client/msg" icon="chat" label="Messagerie" isActive={isActive} />
          
          {/* 7. Notifications */}
          <MenuItem path="/client/notifications" icon="notifications" label="Notifications" isActive={isActive} />

          {/* Séparateur */}
          <div className="my-3">
            <div className="w-full h-px bg-stone-100"></div>
          </div>
          
          {/* 8. Devenir vendeur (si client) */}
          {user?.role !== 'seller' && user?.role !== 'admin' && (
            <button
              onClick={() => setShowBecomeSellerModal(true)}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 text-amber-600 hover:bg-amber-50"
            >
              <span className="material-symbols-outlined text-xl">storefront</span>
              <span className="text-sm flex-1 text-left">Devenir vendeur</span>
            </button>
          )}

          {/* Lien vers espace vendeur (si déjà vendeur) */}
          {user?.role === 'seller' && (
            <button
              onClick={() => navigate('/seller/dashboard')}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 text-primary bg-primary/5 hover:bg-primary/10"
            >
              <span className="material-symbols-outlined text-xl">storefront</span>
              <span className="text-sm flex-1 text-left">Espace vendeur</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          )}

          {/* Séparateur */}
          <div className="my-3">
            <div className="w-full h-px bg-stone-100"></div>
          </div>
          
          {/* 9. Paramètres */}
          <MenuItem path="/client/settings" icon="settings" label="Paramètres" isActive={isActive} />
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
        {/* Top Bar */}
        <div className="bg-white/95 backdrop-blur-sm border-b border-[#e8e3dc] sticky top-0 z-20">
          <div className="px-6 py-3 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-headline italic text-primary">Espace Client</h1>
              <p className="text-[10px] text-stone-400 mt-0.5">Gérez vos achats et votre compte</p>
            </div>

            <div className="flex items-center gap-6">
              {/* Panier dans la top bar */}
              <Link to="/cart" className="flex items-center gap-2 text-stone-500 hover:text-primary transition">
                <span className="material-symbols-outlined text-xl">shopping_cart</span>
              </Link>

              <div className="hidden md:block w-px h-6 bg-[#e8e3dc]"></div>
              
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setShowProfileModal(true)}>
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-medium text-primary">{user?.name?.split(' ')[0] || 'Client'}</p>
                    <p className="text-[9px] text-stone-400 uppercase tracking-wider">
                      {user?.role === 'seller' ? 'Vendeur' : 'Client'}
                    </p>
                  </div>
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white text-sm font-bold shadow-md overflow-hidden">
                      {getAvatarUrl() ? (
                        <img src={getAvatarUrl()} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        user?.name?.charAt(0).toUpperCase() || 'C'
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
          {children}
        </div>
      </main>

      {/* Modal Devenir vendeur */}
      {showBecomeSellerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowBecomeSellerModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="text-center mb-4">
                <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-3xl text-amber-600">storefront</span>
                </div>
                <h2 className="text-xl font-headline text-primary">Devenir vendeur</h2>
                <p className="text-stone-500 text-sm mt-2">
                  Devenez vendeur sur Velvet et commencez à vendre vos produits à des milliers de clients.
                </p>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-3 text-sm text-stone-600">
                  <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                  <span>Créez votre boutique en ligne</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-stone-600">
                  <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                  <span>Gérez vos produits et stocks</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-stone-600">
                  <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                  <span>Accédez à vos statistiques de vente</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-stone-600">
                  <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                  <span>Recevez vos paiements directement</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowBecomeSellerModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 transition"
                >
                  Annuler
                </button>
                <button
                  onClick={handleBecomeSeller}
                  disabled={becomeSellerLoading}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary/80 text-white font-medium hover:from-primary/90 hover:to-primary transition disabled:opacity-50"
                >
                  {becomeSellerLoading ? 'Traitement...' : 'Devenir vendeur'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Profil */}
      <ProfileModal
        user={user}
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        onUpdate={handleUpdateUser}
      />
    </div>
  );
}