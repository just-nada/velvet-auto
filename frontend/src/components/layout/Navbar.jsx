import { ShoppingCart, Search, Menu, X, User } from 'lucide-react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import api from '../../services/api';

export default function Navbar() {
  const [cartCount, setCartCount] = useState(() => {
    // Initialisation paresseuse - s'exécute une seule fois au montage
    const savedCount = localStorage.getItem('cartCount');
    return savedCount ? parseInt(savedCount) : 0;
  });
  
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [tempAvatar, setTempAvatar] = useState(null);
  const menuRef = useRef(null);
  
  const isAuthenticated = localStorage.getItem('token') !== null;

  // ✅ CORRECTION: Éviter setState synchrone dans useEffect
  // Utiliser une fonction asynchrone avec cleanup
  useEffect(() => {
    let isMounted = true;
    
    const fetchUser = async () => {
      try {
        const response = await api.get('/auth/me');
        if (isMounted) {
          setUser(response.data);
        }
      } catch (err) {
        console.error('Erreur chargement utilisateur:', err);
      }
    };
    
    if (isAuthenticated) {
      fetchUser();
    }
    
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Fermer le menu dropdown quand on clique en dehors
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Écouter les changements de localStorage pour l'utilisateur
  useEffect(() => {
    const handleStorageChange = () => {
      const savedUser = localStorage.getItem('velvetUser');
      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // ✅ CORRECTION: Séparer l'initialisation (dans useState) de l'abonnement aux événements
  useEffect(() => {
    // Uniquement l'abonnement aux mises à jour - PAS d'appel setState synchrone
    const handleCartUpdate = () => {
      const updatedCount = localStorage.getItem('cartCount');
      if (updatedCount) {
        setCartCount(parseInt(updatedCount));
      }
    };
    
    window.addEventListener('cartUpdated', handleCartUpdate);
    return () => window.removeEventListener('cartUpdated', handleCartUpdate);
  }, []); // Pas de setState synchrone dans le corps

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('velvetUser');
    setUserMenuOpen(false);
    navigate('/');
    window.location.reload();
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempAvatar(reader.result);
      };
      reader.readAsDataURL(file);
      
      const formData = new FormData();
      formData.append('avatar', file);
      
      try {
        const response = await api.put('/auth/avatar', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        setUser(prev => ({ ...prev, avatar: response.data.avatar }));
        setTempAvatar(null);
      } catch (err) {
        console.error('Erreur upload avatar:', err);
      }
    }
  };

  const handleUpdateProfile = async (updatedData) => {
    try {
      const response = await api.put('/auth/profile', updatedData);
      setUser(prev => ({ ...prev, ...response.data }));
      setProfileModalOpen(false);
    } catch (err) {
      console.error('Erreur mise à jour profil:', err);
    }
  };

  // Liens de navigation
  const navLinks = [
    { path: '/client/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { path: '/client/orders', label: 'Commandes', icon: 'local_shipping' },
    { path: '/client/favorites', label: 'Favoris', icon: 'favorite' },
    { path: '/client/wishlist', label: 'Wishlist', icon: 'bookmark' },
    { path: '/client/msg', label: 'Messages', icon: 'mail' },
    { path: '/client/shipping', label: 'Livraison', icon: 'local_shipping' },
    { path: '/client/settings', label: 'Paramètres', icon: 'settings' },
  ];

  const isActiveLink = (path) => location.pathname === path;

  return (
    <>
      <nav className="bg-[#fbf9f6]/95 backdrop-blur-xl fixed top-0 w-full z-50 shadow-[0_8px_32px_rgba(116,87,87,0.06)]">
        <div className="flex justify-between items-center px-4 md:px-8 h-16 md:h-20 max-w-[1600px] mx-auto">
          {/* Logo */}
          <div 
            onClick={() => navigate('/')}
            className="text-lg md:text-2xl font-headline italic tracking-tighter text-primary cursor-pointer whitespace-nowrap"
          >
            VELVET
          </div>

          {/* Navigation Desktop */}
          <div className="hidden md:flex items-center gap-6 lg:gap-8">
            <Link 
              to="/catalog" 
              className={`text-sm font-headline font-bold tracking-tight transition-colors pb-1 ${
                location.pathname === '/catalog' 
                  ? 'text-primary border-b-2 border-primary' 
                  : 'text-stone-500 hover:text-primary'
              }`}
            >
              Catalogue
            </Link>
            {isAuthenticated && navLinks.map(link => (
              <Link 
                key={link.path}
                to={link.path}
                className={`text-sm font-headline font-bold tracking-tight transition-colors pb-1 ${
                  isActiveLink(link.path) 
                    ? 'text-primary border-b-2 border-primary' 
                    : 'text-stone-500 hover:text-primary'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right Icons */}
          <div className="flex items-center gap-3 md:gap-6">
            {/* Search */}
            <div className="hidden lg:flex items-center bg-stone-100/50 rounded-full px-3 py-1.5 md:px-4 md:py-2 border border-outline/30">
              <Search className="text-stone-400 mr-1 md:mr-2" size={16} />
              <input 
                className="bg-transparent border-none focus:ring-0 text-xs md:text-sm text-primary w-28 md:w-48 placeholder:text-stone-400 outline-none" 
                placeholder="Search..." 
                type="text"
              />
            </div>

            {/* Cart */}
            <button 
              onClick={() => navigate('/cart')}
              className="relative hover:text-stone-400 transition-colors active:scale-95 p-1.5 md:p-2"
            >
              <ShoppingCart size={20} />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-accent text-primary text-[9px] md:text-[10px] font-bold w-4 h-4 md:w-5 md:h-5 flex items-center justify-center rounded-full">
                  {cartCount}
                </span>
              )}
            </button>

            {/* User Avatar / Menu */}
            <div className="relative" ref={menuRef}>
              <button 
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="hover:opacity-80 transition-all active:scale-95"
              >
                {isAuthenticated && user?.avatar ? (
                  <img 
                    src={tempAvatar || user.avatar} 
                    alt="Profile" 
                    className="w-8 h-8 md:w-9 md:h-9 rounded-full object-cover border-2 border-primary/30"
                  />
                ) : isAuthenticated ? (
                  <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white font-bold text-sm">
                    {user?.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                ) : (
                  <User size={20} className="text-primary" />
                )}
              </button>

              {/* Dropdown menu */}
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-lg border border-stone-100 py-2 z-50">
                  {isAuthenticated ? (
                    <>
                      <div className="px-4 py-3 border-b border-stone-100 flex items-center gap-3">
                        <div className="relative group">
                          <label className="cursor-pointer">
                            {tempAvatar || user?.avatar ? (
                              <img 
                                src={tempAvatar || user?.avatar} 
                                alt="Profile" 
                                className="w-12 h-12 rounded-full object-cover border-2 border-primary/30"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white font-bold text-lg">
                                {user?.name?.charAt(0).toUpperCase() || 'U'}
                              </div>
                            )}
                            <input 
                              type="file" 
                              accept="image/*" 
                              onChange={handleAvatarChange} 
                              className="hidden" 
                            />
                            <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                              <span className="material-symbols-outlined text-white text-sm">photo_camera</span>
                            </div>
                          </label>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-on-surface">{user?.name || 'Client'}</p>
                          <p className="text-xs text-stone-500 truncate max-w-[180px]">{user?.email || ''}</p>
                        </div>
                      </div>

                      <Link 
                        to="/client/dashboard" 
                        className="flex items-center gap-3 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50 transition"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <span className="material-symbols-outlined text-base">dashboard</span>
                        Tableau de bord
                      </Link>
                      <Link 
                        to="/client/orders" 
                        className="flex items-center gap-3 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50 transition"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <span className="material-symbols-outlined text-base">local_shipping</span>
                        Mes commandes
                      </Link>
                      <Link 
                        to="/client/settings" 
                        className="flex items-center gap-3 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50 transition"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <span className="material-symbols-outlined text-base">settings</span>
                        Paramètres
                      </Link>
                      
                      <button 
                        onClick={() => {
                          setProfileModalOpen(true);
                          setUserMenuOpen(false);
                        }}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50 transition w-full text-left"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                        Modifier mon profil
                      </button>
                      
                      <div className="border-t border-stone-100 my-1"></div>
                      
                      <button 
                        onClick={handleLogout}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-red-500 hover:bg-red-50 transition w-full text-left"
                      >
                        <span className="material-symbols-outlined text-base">logout</span>
                        Se déconnecter
                      </button>
                    </>
                  ) : (
                    <>
                      <Link 
                        to="/auth" 
                        className="flex items-center gap-3 px-4 py-2 text-sm text-primary hover:bg-stone-50 transition"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <span className="material-symbols-outlined text-base">login</span>
                        Se connecter
                      </Link>
                      <Link 
                        to="/auth" 
                        className="flex items-center gap-3 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50 transition"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <span className="material-symbols-outlined text-base">person_add</span>
                        S'inscrire
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Mobile menu button */}
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-1.5"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Modal modification profil */}
      {profileModalOpen && user && (
        <ProfileEditModal 
          user={user} 
          onClose={() => setProfileModalOpen(false)} 
          onUpdate={handleUpdateProfile}
        />
      )}

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="fixed top-16 left-0 right-0 bg-white z-40 shadow-lg md:hidden max-h-[calc(100vh-64px)] overflow-y-auto">
          <div className="flex flex-col p-4 gap-2">
            <Link 
              to="/catalog" 
              className={`py-3 px-4 font-bold ${
                location.pathname === '/catalog' 
                  ? 'text-primary border-b border-primary' 
                  : 'text-stone-600'
              }`}
              onClick={() => setMobileMenuOpen(false)}
            >
              Catalogue
            </Link>
            
            {isAuthenticated && (
              <>
                <div className="text-xs text-stone-400 uppercase tracking-wider px-4 pt-4 pb-2">Mon compte</div>
                {navLinks.map(link => (
                  <Link 
                    key={link.path}
                    to={link.path}
                    className={`py-2 px-4 rounded-lg flex items-center gap-3 ${
                      isActiveLink(link.path) 
                        ? 'text-primary bg-primary/10' 
                        : 'text-stone-600 hover:bg-stone-50'
                    }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <span className="material-symbols-outlined text-base">{link.icon}</span>
                    <span>{link.label}</span>
                  </Link>
                ))}
                <div className="h-px bg-stone-100 my-2"></div>
                <button onClick={handleLogout} className="py-2 px-4 text-red-500 text-left hover:bg-red-50 rounded-lg flex items-center gap-3">
                  <span className="material-symbols-outlined text-base">logout</span>
                  <span>Déconnexion</span>
                </button>
              </>
            )}
            
            {!isAuthenticated && (
              <Link to="/auth" className="py-3 px-4 text-primary font-medium" onClick={() => setMobileMenuOpen(false)}>
                Se connecter / S'inscrire
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// Composant Modal pour modifier le profil
function ProfileEditModal({ user, onClose, onUpdate }) {
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || { street: '', city: '', postalCode: '', country: 'France' }
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: { ...prev[parent], [child]: value }
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onUpdate(formData);
      setMessage('Profil mis à jour !');
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      console.error('Erreur mise à jour:', err);
      setMessage('Erreur lors de la mise à jour');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full mx-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center p-5 border-b">
          <h2 className="font-headline text-2xl text-primary">Mon profil</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 transition">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Nom</label>
            <input name="name" value={formData.name} onChange={handleChange} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" />
          </div>
          
          <div>
            <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Email</label>
            <input name="email" value={formData.email} onChange={handleChange} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" type="email" />
          </div>
          
          <div>
            <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Téléphone</label>
            <input name="phone" value={formData.phone} onChange={handleChange} placeholder="+33 6 12 34 56 78" className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" />
          </div>
          
          <div>
            <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Adresse</label>
            <input name="address.street" value={formData.address.street} onChange={handleChange} placeholder="Rue" className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200" />
          </div>
          
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Ville</label>
              <input name="address.city" value={formData.address.city} onChange={handleChange} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Code postal</label>
              <input name="address.postalCode" value={formData.address.postalCode} onChange={handleChange} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200" />
            </div>
          </div>

          {message && (
            <div className={`p-3 rounded-lg text-center text-sm ${message.includes('!') ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
              {message}
            </div>
          )}

          <button type="submit" disabled={loading} className="w-full bg-primary text-white py-3 rounded-xl font-bold uppercase tracking-wider hover:bg-stone-700 transition disabled:opacity-50">
            {loading ? 'Sauvegarde...' : 'Enregistrer'}
          </button>
        </form>
      </div>
    </div>
  );
}