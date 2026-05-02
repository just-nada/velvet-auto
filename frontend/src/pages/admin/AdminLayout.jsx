import { useState, useEffect, useRef } from 'react';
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

const SectionDivider = ({ label, section, isOpen, onToggle }) => (
  <button
    onClick={() => onToggle(section)}
    className="w-full flex items-center justify-between px-4 py-3 mt-4 first:mt-0 text-[10px] font-bold uppercase tracking-wider text-stone-400 hover:text-primary transition-colors group"
  >
    <div className="flex items-center gap-2">
      <div className="w-4 h-px bg-stone-300 group-hover:bg-primary/50 transition"></div>
      <span>{label}</span>
      <div className="w-4 h-px bg-stone-300 group-hover:bg-primary/50 transition"></div>
    </div>
    <span className="material-symbols-outlined text-base transition-transform duration-200" style={{
      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)'
    }}>
      expand_more
    </span>
  </button>
);

export default function AdminLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const isMounted = useRef(true);
  
  const [openSections, setOpenSections] = useState({
    platform: true,
    seller: true,
    finance: true,
    communication: true
  });

  const getUserFromStorage = () => {
    const token = localStorage.getItem('token');
    const userData = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    if (!token || userData.role !== 'admin') return null;
    return userData;
  };

  const getAvatarUrl = () => {
    if (!user?.avatar) return null;
    if (user.avatar.startsWith('http')) return user.avatar;
    if (user.avatar.startsWith('data:')) return user.avatar;
    if (user.avatar.startsWith('/uploads/')) return `http://localhost:5000${user.avatar}`;
    return `http://localhost:5000/uploads/avatars/${user.avatar}`;
  };

  useEffect(() => {
    let isSubscribed = true;
    const validateAndRedirect = () => {
      const userData = getUserFromStorage();
      if (!userData) {
        if (isSubscribed) navigate('/auth');
        return;
      }
      if (isSubscribed) {
        setUser(userData);
        setIsLoading(false);
      }
    };
    validateAndRedirect();
    return () => { isSubscribed = false; };
  }, [navigate]);

  useEffect(() => {
    const handleStorageChange = () => {
      const userData = getUserFromStorage();
      if (userData && isMounted.current) setUser(userData);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    const refreshUserData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const response = await api.get('/auth/me');
          if (response.data) {
            const updatedUser = {
              id: response.data.id || response.data._id,
              name: response.data.name,
              email: response.data.email,
              role: response.data.role,
              phone: response.data.phone || '',
              avatar: response.data.avatar || '',
              address: response.data.address || { street: '', city: '', postalCode: '', country: 'France' }
            };
            localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
            setUser(updatedUser);
          }
        }
      } catch (error) {
        console.error('Erreur rafraîchissement données:', error);
      }
    };
    refreshUserData();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#fbf9f6] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-stone-500">Chargement...</p>
        </div>
      </div>
    );
  }

  const handleUpdateProfile = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
    window.dispatchEvent(new Event('storage'));
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('velvetUser');
    navigate('/auth');
  };

  const toggleSection = (section) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const isActive = (path) => location.pathname === path;

  return (
    <div className="min-h-screen bg-[#fbf9f6]">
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
          <MenuItem path="/admin" icon="dashboard" label="Dashboard" isActive={isActive} />

          <SectionDivider label="GESTION PLATEFORME" section="platform" isOpen={openSections.platform} onToggle={toggleSection} />
          {openSections.platform && (
            <div className="space-y-0.5 pl-2">
              <MenuItem path="/admin/products" icon="inventory_2" label="Catalogue" isActive={isActive} />
              <MenuItem path="/admin/categories" icon="category" label="Catégories" isActive={isActive} />
              <MenuItem path="/admin/orders" icon="local_shipping" label="Commandes" isActive={isActive} />
              <MenuItem path="/admin/users" icon="people" label="Utilisateurs" isActive={isActive} />
              {/* Remplacement de Vendeurs par Vendeurs & Paiements (fusion) */}
              <MenuItem path="/admin/sellers-payouts" icon="storefront" label="Vendeurs & Paiements" isActive={isActive} />
            </div>
          )}

          <SectionDivider label="MON ESPACE VENDEUR" section="seller" isOpen={openSections.seller} onToggle={toggleSection} />
          {openSections.seller && (
            <div className="space-y-0.5 pl-2">
              <MenuItem path="/admin/my-products" icon="store" label="Mes Produits" isActive={isActive} />
              <MenuItem path="/admin/my-orders" icon="receipt" label="Mes Ventes" isActive={isActive} />
            </div>
          )}

          <SectionDivider label="FINANCES" section="finance" isOpen={openSections.finance} onToggle={toggleSection} />
          {openSections.finance && (
            <div className="space-y-0.5 pl-2">
              {/* Entrée "Paiements Vendeurs" supprimée car intégrée à Vendeurs & Paiements */}
              <MenuItem path="/admin/reports" icon="analytics" label="Rapports" isActive={isActive} />
            </div>
          )}

          <SectionDivider label="COMMUNICATION" section="communication" isOpen={openSections.communication} onToggle={toggleSection} />
          {openSections.communication && (
            <div className="space-y-0.5 pl-2">
              <MenuItem path="/admin/announcements" icon="campaign" label="Annonces" isActive={isActive} />
              <MenuItem path="/admin/messages" icon="chat" label="Messagerie" isActive={isActive} />
              <MenuItem path="/admin/settings" icon="settings" label="Paramètres" isActive={isActive} />
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-[#e8e3dc]">
          <div className="flex items-center gap-2 text-[10px] text-stone-400">
            <div className="w-1 h-1 rounded-full bg-primary/40"></div>
            <span>Velvet Workshop v1.0</span>
          </div>
        </div>
      </aside>

      <main className="ml-64 min-h-screen">
        <div className="bg-white/95 backdrop-blur-sm border-b border-[#e8e3dc] sticky top-0 z-20">
          <div className="px-6 py-3 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-headline italic text-primary">Administration</h1>
              <p className="text-[10px] text-stone-400 mt-0.5">Gestion globale de la plateforme</p>
            </div>

            <div className="flex items-center gap-6">
              <div className="hidden md:block w-px h-6 bg-[#e8e3dc]"></div>
              
              <div className="flex items-center gap-4">
                <div 
                  className="flex items-center gap-3 cursor-pointer group"
                  onClick={() => setShowProfileModal(true)}
                >
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-medium text-primary">{user?.name?.split(' ')[0] || 'Admin'}</p>
                    <p className="text-[9px] text-stone-400 uppercase tracking-wider">Administrateur</p>
                  </div>
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white text-sm font-bold shadow-md overflow-hidden">
                      {getAvatarUrl() ? (
                        <img src={getAvatarUrl()} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        user?.name?.charAt(0).toUpperCase() || 'A'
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

      {showProfileModal && user && (
        <ProfileModal
          user={user}
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          onUpdate={handleUpdateProfile}
        />
      )}
    </div>
  );
}