import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import api from '../services/api';

export default function AuthPage() {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
    setTouched(prev => ({ ...prev, [id]: true }));
    setServerError('');
    if (errors[id]) {
      setErrors(prev => ({ ...prev, [id]: '' }));
    }
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const error = validateField(field, formData[field]);
    if (error) {
      setErrors(prev => ({ ...prev, [field]: error }));
    } else {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateEmail = (email) => {
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return regex.test(email);
  };

  const validatePassword = (password) => {
    if (password.length < 6) return false;
    if (!/[A-Z]/.test(password)) return false;
    if (!/[0-9]/.test(password)) return false;
    return true;
  };

  const validateField = (field, value) => {
    switch(field) {
      case 'email':
        if (!value) return 'L\'email est requis';
        if (!validateEmail(value)) return 'Email invalide (ex: nom@domaine.com)';
        return '';
      case 'password':
        if (!value) return 'Le mot de passe est requis';
        if (!isLogin && !validatePassword(value)) {
          return 'Le mot de passe doit contenir 6+ caractères, une majuscule et un chiffre';
        }
        if (isLogin && value.length < 6) return '6 caractères minimum';
        return '';
      case 'confirmPassword':
        if (!isLogin && value !== formData.password) {
          return 'Les mots de passe ne correspondent pas';
        }
        return '';
      case 'name':
        if (!isLogin && !value) return 'Le nom est requis';
        if (!isLogin && value.length < 2) return 'Nom trop court (minimum 2 caractères)';
        return '';
      default:
        return '';
    }
  };

  const getFieldError = (field) => {
    if (errors[field]) return errors[field];
    if (!touched[field]) return '';
    return validateField(field, formData[field]);
  };

  const isFormValid = () => {
    const emailValid = formData.email && validateEmail(formData.email);
    const passwordValid = formData.password && (isLogin ? formData.password.length >= 6 : validatePassword(formData.password));
    const nameValid = isLogin ? true : (formData.name && formData.name.length >= 2);
    const confirmValid = isLogin ? true : (formData.confirmPassword === formData.password);
    
    return emailValid && passwordValid && nameValid && confirmValid;
  };

  // Fonction pour sauvegarder TOUTES les données utilisateur
  const saveUserData = (user) => {
    const userData = {
      id: user.id || user._id,
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'user',
      phone: user.phone || '',
      avatar: user.avatar || '',
      address: user.address || { 
        street: '', 
        city: '', 
        postalCode: '', 
        country: 'France' 
      }
    };
    localStorage.setItem('velvetUser', JSON.stringify(userData));
    return userData;
  };

  // Fonction pour gérer la redirection selon le rôle
  const redirectUser = (role) => {
    console.log('Redirection pour le rôle:', role);
    
    switch(role) {
      case 'admin':
        navigate('/admin');
        break;
      case 'seller':
        navigate('/seller/Sellerdashboard');
        break;
      default:
        navigate('/client/dashboard');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const allFields = isLogin ? ['email', 'password'] : ['name', 'email', 'password', 'confirmPassword'];
    const newTouched = {};
    const newErrors = {};
    allFields.forEach(field => {
      newTouched[field] = true;
      const error = validateField(field, formData[field]);
      if (error) newErrors[field] = error;
    });
    setTouched(newTouched);
    setErrors(newErrors);
    
    if (Object.keys(newErrors).length > 0) return;
    
    setLoading(true);
    setServerError('');
    
    try {
      let response;
      if (isLogin) {
        // Connexion
        response = await api.post('/auth/login', {
          email: formData.email,
          password: formData.password
        });
      } else {
        // Inscription
        response = await api.post('/auth/register', {
          name: formData.name,
          email: formData.email,
          password: formData.password
        });
      }
      
      if (response.data.token) {
        // Sauvegarder le token
        localStorage.setItem('token', response.data.token);
        
        // Sauvegarder TOUTES les données utilisateur (avec gestion des cas manquants)
        const userData = saveUserData(response.data.user);
        
        // Transférer le panier temporaire vers la wishlist (si nécessaire)
        const pendingCart = localStorage.getItem('pendingCart');
        if (pendingCart) {
          const cartItems = JSON.parse(pendingCart);
          for (const item of cartItems) {
            try {
              await api.post(`/wishlist/${item.id}`, {});
            } catch (err) {
              console.error('Erreur transfert wishlist:', err);
            }
          }
          localStorage.removeItem('pendingCart');
        }
        
        // Rediriger selon le rôle
        redirectUser(userData.role);
      } else {
        setServerError('Erreur: Pas de token reçu');
      }
    } catch (error) {
      console.error('Erreur authentification:', error);
      setServerError(error.response?.data?.message || 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen flex flex-col md:flex-row pt-20">
        {/* Left Side - Immersive Visual */}
        <section className="hidden md:flex md:w-1/2 lg:w-3/5 relative bg-surface-container-high overflow-hidden min-h-[calc(100vh-80px)]">
          <div className="absolute inset-0 z-0">
            <img 
              className="w-full h-full object-cover filter brightness-75 contrast-90" 
              alt="Vintage classic sports car dashboard" 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDyOcIfDr5qI9k38C2N1bsR-knX44zr9eRcUVcfIZBhmDO8uLis0bIGbbNFHGJtxJJbpBjxYN4G_REcoTMm8Kj_brbKn8MQhSoI4zq-aI_AyhLCrBMUVdIzKalwmBqIL0l8uuLXklHLsnTVdK_1p5tLb-5QeK60A6iLt0jjqIwP4TVNhdyVbHgOY2fKBeV3AFKKKdMcFWnjAfv1omwajEMuHXsrgmFMwCCyQBTKOjNpFX4viMw4WMBbgJppSb-cYGg5yikxY_Nucct6"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/30 to-transparent"></div>
          <div className="relative z-10 p-12 flex flex-col justify-between h-full w-full">
            <div>
              <h1 className="text-3xl lg:text-4xl font-headline italic tracking-tight text-white mb-3">
                Velvet Workshop
              </h1>
              <div className="w-16 h-px bg-white/40"></div>
            </div>
            <div className="max-w-md">
              <h2 className="text-2xl lg:text-3xl font-headline text-white mb-4 leading-tight">
                L'Atelier Numérique de l'Excellence Automobile.
              </h2>
              <p className="text-white/70 font-body text-base leading-relaxed mb-6">
                Rejoignez une communauté de passionnés où la précision de l'ingénierie rencontre l'élégance du design.
              </p>
              <div className="grid grid-cols-2 gap-6 pt-6 border-t border-white/20">
                <div>
                  <span className="block text-white font-headline text-xl italic">1,200+</span>
                  <span className="text-white/50 text-[10px] font-label uppercase tracking-widest">Pièces Rares</span>
                </div>
                <div>
                  <span className="block text-white font-headline text-xl italic">24/7</span>
                  <span className="text-white/50 text-[10px] font-label uppercase tracking-widest">Atelier Dédié</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Side - Form */}
        <section className="flex-1 flex items-center justify-center p-6 md:p-12 bg-surface z-20 min-h-[calc(100vh-80px)] overflow-y-auto">
          <div className="w-full max-w-md">
            <div className="md:hidden text-center mb-8">
              <span className="text-2xl font-headline italic text-primary">Velvet Workshop</span>
              <p className="text-xs text-stone-400 mt-1">Atelier de Curateurs</p>
            </div>

            <div className="mb-8">
              <h3 className="text-3xl font-headline font-light tracking-tight text-on-surface">
                {isLogin ? 'Bienvenue.' : 'Rejoignez-nous.'}
              </h3>
              <p className="text-stone-500 text-sm mt-2">
                {isLogin ? 'Accédez à votre espace personnel ou ' : 'Déjà un compte ? '}
                <button 
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setErrors({});
                    setTouched({});
                    setServerError('');
                    setFormData({ email: '', password: '', name: '', confirmPassword: '' });
                  }}
                  className="text-primary font-medium hover:underline transition-all"
                >
                  {isLogin ? 'Créer un compte' : 'Se connecter'}
                </button>
              </p>
            </div>

            {serverError && (
              <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4">
                <p className="text-red-600 text-sm">{serverError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {!isLogin && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="name">
                    Nom complet
                  </label>
                  <div className="relative">
                    <input 
                      className={`w-full bg-stone-50 border rounded-xl px-4 py-3 text-on-surface focus:ring-2 focus:ring-primary/40 outline-none transition-all ${
                        getFieldError('name') ? 'border-red-500' : touched.name && !getFieldError('name') && formData.name ? 'border-green-500' : 'border-stone-200'
                      }`}
                      id="name" 
                      placeholder="Jean Dupont" 
                      type="text"
                      value={formData.name}
                      onChange={handleChange}
                      onBlur={() => handleBlur('name')}
                    />
                    <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-xl">
                      person
                    </span>
                  </div>
                  {getFieldError('name') && (
                    <p className="text-red-500 text-xs mt-1">{getFieldError('name')}</p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="email">
                  Email Professionnel
                </label>
                <div className="relative">
                  <input 
                    className={`w-full bg-stone-50 border rounded-xl px-4 py-3 text-on-surface focus:ring-2 focus:ring-primary/40 outline-none transition-all ${
                      getFieldError('email') ? 'border-red-500' : touched.email && !getFieldError('email') && formData.email ? 'border-green-500' : 'border-stone-200'
                    }`}
                    id="email" 
                    placeholder="exemple@domaine.com"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={() => handleBlur('email')}
                  />
                  <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-xl">
                    alternate_email
                  </span>
                </div>
                {getFieldError('email') && (
                  <p className="text-red-500 text-xs mt-1">{getFieldError('email')}</p>
                )}
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-500" htmlFor="password">
                    Mot de passe
                  </label>
                  {isLogin && (
                    <button 
                      type="button"
                      className="text-[10px] font-bold uppercase tracking-wider text-primary hover:text-stone-600 transition-colors"
                    >
                      Mot de passe oublié ?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input 
                    className={`w-full bg-stone-50 border rounded-xl px-4 py-3 text-on-surface focus:ring-2 focus:ring-primary/40 outline-none transition-all ${
                      getFieldError('password') ? 'border-red-500' : touched.password && !getFieldError('password') && formData.password ? 'border-green-500' : 'border-stone-200'
                    }`}
                    id="password" 
                    placeholder="••••••••••••" 
                    type="password"
                    value={formData.password}
                    onChange={handleChange}
                    onBlur={() => handleBlur('password')}
                  />
                  <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-xl">
                    lock
                  </span>
                </div>
                {getFieldError('password') && (
                  <p className="text-red-500 text-xs mt-1">{getFieldError('password')}</p>
                )}
              </div>

              {!isLogin && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="confirmPassword">
                    Confirmer le mot de passe
                  </label>
                  <div className="relative">
                    <input 
                      className={`w-full bg-stone-50 border rounded-xl px-4 py-3 text-on-surface focus:ring-2 focus:ring-primary/40 outline-none transition-all ${
                        getFieldError('confirmPassword') ? 'border-red-500' : touched.confirmPassword && !getFieldError('confirmPassword') && formData.confirmPassword ? 'border-green-500' : 'border-stone-200'
                      }`}
                      id="confirmPassword" 
                      placeholder="••••••••••••" 
                      type="password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      onBlur={() => handleBlur('confirmPassword')}
                    />
                    <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-xl">
                      verified
                    </span>
                  </div>
                  {getFieldError('confirmPassword') && (
                    <p className="text-red-500 text-xs mt-1">{getFieldError('confirmPassword')}</p>
                  )}
                </div>
              )}

              <button 
                className="w-full bg-primary text-white font-bold uppercase tracking-wider py-3.5 rounded-xl shadow-md hover:bg-stone-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-6" 
                type="submit"
                disabled={loading || !isFormValid()}
              >
                {loading ? 'Chargement...' : (isLogin ? 'Se connecter' : 'Créer mon compte')}
              </button>
            </form>

            <div className="relative flex items-center my-8">
              <div className="flex-grow border-t border-stone-200"></div>
              <span className="flex-shrink mx-4 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                ou continuer avec
              </span>
              <div className="flex-grow border-t border-stone-200"></div>
            </div>

            <button 
              className="w-full flex items-center justify-center gap-3 bg-white border border-stone-200 py-3 rounded-xl hover:bg-stone-50 transition-colors"
              onClick={() => alert('Connexion Google - Fonctionnalité à venir')}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.909 3.292-2.09 4.413-1.477 1.408-3.791 2.893-7.75 2.893-6.107 0-10.821-4.912-10.821-10.92s4.714-10.92 10.821-10.92c3.303 0 5.674 1.284 7.45 2.946l2.306-2.307C18.232 1.233 15.684 0 12.48 0 6.168 0 1.05 5.118 1.05 11.438s5.118 11.438 11.43 11.438c3.411 0 5.992-1.121 7.91-3.136 2.039-2.039 2.684-4.887 2.684-7.234 0-.464-.04-.902-.112-1.324H12.48z" fill="currentColor"></path>
              </svg>
              <span className="text-sm font-medium">Continuer avec Google</span>
            </button>

            <p className="text-[10px] font-medium uppercase tracking-wider text-stone-400 text-center mt-8 leading-relaxed">
              En continuant, vous acceptez les <Link to="/terms" className="underline hover:text-primary transition-colors">Conditions Générales</Link><br/>
              &amp; la <Link to="/privacy" className="underline hover:text-primary transition-colors">Politique de Confidentialité</Link> de Velvet Workshop.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}