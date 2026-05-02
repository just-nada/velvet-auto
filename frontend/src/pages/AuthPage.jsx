// pages/AuthPage.jsx
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import api from '../services/api';

export default function AuthPage() {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [selectedRole, setSelectedRole] = useState('user');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    confirmPassword: '',
    storeName: '',
    storeDescription: '',
    phone: ''
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // États pour la modale de suspension
  const [suspendedModal, setSuspendedModal] = useState(false);
  const [suspendedMessage, setSuspendedMessage] = useState('');

  // Domaines d'email autorisés
  const ALLOWED_EMAIL_DOMAINS = [
    'gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com',
    'icloud.com', 'protonmail.com', 'mail.com', 'aol.com'
  ];

  // Vérifier si l'utilisateur est déjà connecté
  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('velvetUser');
    if (token && user) {
      try {
        const userData = JSON.parse(user);
        redirectUser(userData.role);
      } catch (e) {
        console.error('Erreur lors de la lecture des données utilisateur', e);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
    const error = validateField(id, value);
    setErrors(prev => ({ ...prev, [id]: error }));
    setTouched(prev => ({ ...prev, [id]: true }));
    setServerError('');
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const error = validateField(field, formData[field]);
    setErrors(prev => ({ ...prev, [field]: error }));
  };

  const validatePasswordStrength = (password) => {
    const errorsList = [];
    if (password.length < 8) errorsList.push('8 caractères minimum');
    if (!/[A-Z]/.test(password)) errorsList.push('une majuscule');
    if (!/[0-9]/.test(password)) errorsList.push('un chiffre');
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errorsList.push('un caractère spécial (!@#$%^&*)');
    return errorsList;
  };

  const validateAlgerianPhone = (phone) => {
    const cleanPhone = phone.replace(/[\s\-()]/g, '');
    const patterns = [
      /^(0[567][0-9]{8})$/,
      /^([567][0-9]{8})$/,
      /^(\+213[567][0-9]{8})$/,
      /^(00213[567][0-9]{8})$/
    ];
    return patterns.some(pattern => pattern.test(cleanPhone));
  };

  const validateField = (field, value) => {
    switch (field) {
      case 'email': {
        if (!value) return 'L\'email est requis';
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!emailRegex.test(value)) return 'Format d\'email invalide (ex: nom@domaine.com)';
        const domain = value.split('@')[1]?.toLowerCase();
        if (!ALLOWED_EMAIL_DOMAINS.includes(domain)) {
          return `Domaine email non autorisé. Utilisez: ${ALLOWED_EMAIL_DOMAINS.join(', ')}`;
        }
        return '';
      }
      case 'password': {
        if (!value) return 'Le mot de passe est requis';
        if (!isLogin) {
          const passwordErrors = validatePasswordStrength(value);
          if (passwordErrors.length > 0) {
            return `Le mot de passe doit contenir: ${passwordErrors.join(', ')}`;
          }
        }
        if (isLogin && value.length < 6) return '6 caractères minimum';
        return '';
      }
      case 'confirmPassword': {
        if (!isLogin && !value) return 'Veuillez confirmer votre mot de passe';
        if (!isLogin && value !== formData.password) return 'Les mots de passe ne correspondent pas';
        return '';
      }
      case 'name': {
        if (!isLogin && !value) return 'Le nom est requis';
        if (!isLogin && value.length < 2) return 'Nom trop court (minimum 2 caractères)';
        if (!isLogin && value.length > 50) return 'Nom trop long (maximum 50 caractères)';
        const nameRegex = /^[a-zA-ZÀ-ÿ\s'-]+$/;
        if (!isLogin && !nameRegex.test(value)) {
          return 'Le nom ne peut contenir que des lettres, espaces, apostrophes et tirets';
        }
        return '';
      }
      case 'storeName': {
        if (!isLogin && selectedRole === 'seller' && !value) return 'Le nom de la boutique est requis';
        if (!isLogin && selectedRole === 'seller' && value.length < 2) return 'Nom de boutique trop court (minimum 2 caractères)';
        if (!isLogin && selectedRole === 'seller' && value.length > 50) return 'Nom de boutique trop long (maximum 50 caractères)';
        return '';
      }
      case 'phone': {
        if (!isLogin && selectedRole === 'seller' && value) {
          if (!validateAlgerianPhone(value)) {
            return 'Numéro de téléphone algérien invalide. Formats acceptés: 05XXXXXXXX, 06XXXXXXXX, 07XXXXXXXX, 5XXXXXXXX, 6XXXXXXXX, 7XXXXXXXX, +2135XXXXXXXX, +2136XXXXXXXX, +2137XXXXXXXX';
          }
        }
        return '';
      }
      default:
        return '';
    }
  };

  const getFieldError = (field) => errors[field] || '';
  const getFieldStatus = (field) => {
    if (!touched[field]) return '';
    if (getFieldError(field)) return 'error';
    if (formData[field]) return 'success';
    return '';
  };

  const isFormValid = () => {
    if (isLogin) {
      return formData.email && !validateField('email', formData.email) &&
             formData.password && !validateField('password', formData.password);
    }
    const emailValid = formData.email && !validateField('email', formData.email);
    const passwordValid = formData.password && !validateField('password', formData.password);
    const nameValid = formData.name && !validateField('name', formData.name);
    const confirmValid = formData.confirmPassword === formData.password && formData.confirmPassword;
    const storeValid = selectedRole !== 'seller' || (formData.storeName && !validateField('storeName', formData.storeName));
    const phoneValid = selectedRole !== 'seller' || !formData.phone || !validateField('phone', formData.phone);
    return emailValid && passwordValid && nameValid && confirmValid && storeValid && phoneValid;
  };

  const saveUserData = (user) => {
    const userData = {
      id: user.id || user._id,
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'user',
      phone: user.phone || '',
      avatar: user.avatar || '',
      storeName: user.storeName || '',
      storeDescription: user.storeDescription || '',
      address: user.address || { street: '', city: '', postalCode: '', country: 'Algérie' }
    };
    localStorage.setItem('velvetUser', JSON.stringify(userData));
    return userData;
  };

  const redirectUser = (role) => {
    console.log('Redirection pour le rôle:', role);
    const normalizedRole = String(role || '').toLowerCase();
    switch (normalizedRole) {
      case 'admin':
      case 'administrateur':
        navigate('/admin');
        break;
      case 'seller':
      case 'vendeur':
      case 'vendor':
        navigate('/seller/dashboard');
        break;
      case 'user':
      case 'client':
      case 'customer':
      default:
        navigate('/client/dashboard');
    }
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setErrors({});
    setTouched({});
    setServerError('');
    setFormData({
      email: '',
      password: '',
      name: '',
      confirmPassword: '',
      storeName: '',
      storeDescription: '',
      phone: ''
    });
    setSelectedRole('user');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const allFields = isLogin ? ['email', 'password'] : ['name', 'email', 'password', 'confirmPassword'];
    if (!isLogin && selectedRole === 'seller') {
      allFields.push('storeName');
      if (formData.phone) allFields.push('phone');
    }
    
    const newTouched = {};
    const newErrors = {};
    allFields.forEach(field => {
      newTouched[field] = true;
      const error = validateField(field, formData[field]);
      if (error) newErrors[field] = error;
    });
    setTouched(newTouched);
    setErrors(newErrors);
    
    if (Object.keys(newErrors).length > 0) {
      const firstErrorField = Object.keys(newErrors)[0];
      document.getElementById(firstErrorField)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    
    setLoading(true);
    setServerError('');
    
    try {
      let response;
      
      if (isLogin) {
        response = await api.post('/auth/login', {
          email: formData.email,
          password: formData.password
        });
      } else {
        let cleanPhone = formData.phone ? formData.phone.replace(/[\s\-()]/g, '') : undefined;
        if (cleanPhone && /^[567][0-9]{8}$/.test(cleanPhone)) cleanPhone = `0${cleanPhone}`;
        const registerData = {
          name: formData.name.trim(),
          email: formData.email.toLowerCase(),
          password: formData.password,
          role: selectedRole === 'seller' ? 'seller' : 'user',
          phone: cleanPhone
        };
        if (selectedRole === 'seller') {
          registerData.storeName = formData.storeName.trim();
          registerData.storeDescription = formData.storeDescription || '';
        }
        response = await api.post('/auth/register', registerData);
      }
      
      if (response.data.token) {
        localStorage.setItem('token', response.data.token);
        const userData = saveUserData(response.data.user);
        redirectUser(userData.role);
      } else if (response.data.user) {
        const userData = saveUserData(response.data.user);
        redirectUser(userData.role);
      } else {
        setServerError('Erreur: Impossible de compléter l\'authentification');
      }
    } catch (error) {
      console.error('Erreur authentification:', error);
      
      if (error.response?.status === 401) {
        setServerError('Email ou mot de passe incorrect');
      } else if (error.response?.status === 403) {
        // Compte suspendu
        setSuspendedMessage(error.response?.data?.message || 'Votre compte a été suspendu par l\'administrateur.');
        setSuspendedModal(true);
      } else if (error.response?.status === 409) {
        setServerError('Un compte existe déjà avec cet email');
      } else {
        setServerError(error.response?.data?.message || 'Une erreur est survenue, veuillez réessayer');
      }
    } finally {
      setLoading(false);
    }
  };

  const closeSuspendedModal = () => {
    setSuspendedModal(false);
    window.location.href = '/';
  };

  const formatPhoneNumber = (value) => {
    let cleaned = value.replace(/\D/g, '');
    
    if (cleaned.startsWith('213') && cleaned.length > 3) {
      const rest = cleaned.slice(3);
      if (rest.length <= 2) return `+213 ${rest}`;
      if (rest.length <= 4) return `+213 ${rest.slice(0, 2)} ${rest.slice(2)}`;
      if (rest.length <= 6) return `+213 ${rest.slice(0, 2)} ${rest.slice(2, 4)} ${rest.slice(4)}`;
      if (rest.length <= 8) return `+213 ${rest.slice(0, 2)} ${rest.slice(2, 4)} ${rest.slice(4, 6)} ${rest.slice(6)}`;
      if (rest.length <= 10) return `+213 ${rest.slice(0, 2)} ${rest.slice(2, 4)} ${rest.slice(4, 6)} ${rest.slice(6, 8)} ${rest.slice(8, 10)}`;
      return `+213 ${rest.slice(0, 2)} ${rest.slice(2, 4)} ${rest.slice(4, 6)} ${rest.slice(6, 8)} ${rest.slice(8, 10)}`;
    }
    
    if (cleaned.length <= 2) return cleaned;
    if (cleaned.length <= 4) return `${cleaned.slice(0, 2)} ${cleaned.slice(2)}`;
    if (cleaned.length <= 6) return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4)}`;
    if (cleaned.length <= 8) return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4, 6)} ${cleaned.slice(6)}`;
    if (cleaned.length <= 10) return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4, 6)} ${cleaned.slice(6, 8)} ${cleaned.slice(8, 10)}`;
    return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4, 6)} ${cleaned.slice(6, 8)} ${cleaned.slice(8, 10)}`;
  };

  const handlePhoneChange = (e) => {
    const rawValue = e.target.value;
    const formatted = formatPhoneNumber(rawValue);
    setFormData(prev => ({ ...prev, phone: formatted }));
    const error = validateField('phone', formatted);
    setErrors(prev => ({ ...prev, phone: error }));
    setTouched(prev => ({ ...prev, phone: true }));
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen flex flex-col md:flex-row pt-20">
        {/* Partie gauche - Visuel immersif */}
        <section className="hidden md:flex md:w-1/2 lg:w-3/5 relative bg-surface-container-high overflow-hidden min-h-[calc(100vh-80px)]">
          <div className="absolute inset-0 z-0">
            <img 
              className="w-full h-full object-cover filter brightness-75 contrast-90" 
              alt="Tableau de bord de voiture de collection" 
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

        {/* Partie droite - Formulaire */}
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
                  onClick={toggleMode}
                  className="text-primary font-medium hover:underline transition-all"
                >
                  {isLogin ? 'Créer un compte' : 'Se connecter'}
                </button>
              </p>
            </div>

            {serverError && (
              <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-red-500 text-sm">error</span>
                  <p className="text-red-600 text-sm">{serverError}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {!isLogin && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                      Je souhaite m'inscrire en tant que
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedRole('user')}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          selectedRole === 'user'
                            ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                            : 'border-stone-200 hover:border-primary/30'
                        }`}
                      >
                        <span className="material-symbols-outlined text-2xl text-primary block mx-auto mb-2">person</span>
                        <span className="text-sm font-medium">Client</span>
                        <p className="text-xs text-stone-400 mt-1">Achetez des pièces</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedRole('seller')}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          selectedRole === 'seller'
                            ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                            : 'border-stone-200 hover:border-primary/30'
                        }`}
                      >
                        <span className="material-symbols-outlined text-2xl text-primary block mx-auto mb-2">storefront</span>
                        <span className="text-sm font-medium">Vendeur</span>
                        <p className="text-xs text-stone-400 mt-1">Vendez vos produits</p>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="name">
                      Nom complet <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input 
                        className={`w-full bg-stone-50 border rounded-xl px-4 py-3 pr-10 text-on-surface focus:ring-2 focus:outline-none transition-all ${
                          getFieldStatus('name') === 'error' ? 'border-red-500 focus:ring-red-200' :
                          getFieldStatus('name') === 'success' ? 'border-green-500 focus:ring-green-200' :
                          'border-stone-200 focus:ring-primary/40'
                        }`}
                        id="name" 
                        placeholder="Jean Dupont" 
                        type="text"
                        value={formData.name}
                        onChange={handleChange}
                        onBlur={() => handleBlur('name')}
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2">
                        {getFieldStatus('name') === 'success' && (
                          <span className="material-symbols-outlined text-green-500 text-lg">check_circle</span>
                        )}
                        {getFieldStatus('name') === 'error' && (
                          <span className="material-symbols-outlined text-red-500 text-lg">error</span>
                        )}
                      </span>
                    </div>
                    {getFieldError('name') && (
                      <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">warning</span>
                        {getFieldError('name')}
                      </p>
                    )}
                  </div>

                  {selectedRole === 'seller' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="phone">
                          Téléphone <span className="text-red-500">*</span>
                          <span className="text-stone-400 text-[10px] ml-1">(Algérie)</span>
                        </label>
                        <div className="relative">
                          <input 
                            className={`w-full bg-stone-50 border rounded-xl px-4 py-3 pr-10 focus:ring-2 focus:outline-none transition-all ${
                              getFieldStatus('phone') === 'error' ? 'border-red-500 focus:ring-red-200' :
                              getFieldStatus('phone') === 'success' ? 'border-green-500 focus:ring-green-200' :
                              'border-stone-200 focus:ring-primary/40'
                            }`}
                            id="phone" 
                            placeholder="05 XX XX XX XX ou +213 5 XX XX XX XX" 
                            type="tel"
                            value={formData.phone}
                            onChange={handlePhoneChange}
                            onBlur={() => handleBlur('phone')}
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2">
                            {getFieldStatus('phone') === 'success' && (
                              <span className="material-symbols-outlined text-green-500 text-lg">check_circle</span>
                            )}
                            {getFieldStatus('phone') === 'error' && (
                              <span className="material-symbols-outlined text-red-500 text-lg">error</span>
                            )}
                          </span>
                        </div>
                        {getFieldError('phone') && (
                          <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs">warning</span>
                            {getFieldError('phone')}
                          </p>
                        )}
                        <p className="text-stone-400 text-[10px] mt-1">
                          Exemples: 0551234567, 551234567, +213551234567, +213 5 51 23 45 67
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="storeName">
                          Nom de la boutique <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input 
                            className={`w-full bg-stone-50 border rounded-xl px-4 py-3 pr-10 text-on-surface focus:ring-2 focus:outline-none transition-all ${
                              getFieldStatus('storeName') === 'error' ? 'border-red-500 focus:ring-red-200' :
                              getFieldStatus('storeName') === 'success' ? 'border-green-500 focus:ring-green-200' :
                              'border-stone-200 focus:ring-primary/40'
                            }`}
                            id="storeName" 
                            placeholder="Ma Boutique Auto" 
                            type="text"
                            value={formData.storeName}
                            onChange={handleChange}
                            onBlur={() => handleBlur('storeName')}
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2">
                            {getFieldStatus('storeName') === 'success' && (
                              <span className="material-symbols-outlined text-green-500 text-lg">check_circle</span>
                            )}
                            {getFieldStatus('storeName') === 'error' && (
                              <span className="material-symbols-outlined text-red-500 text-lg">error</span>
                            )}
                          </span>
                        </div>
                        {getFieldError('storeName') && (
                          <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs">warning</span>
                            {getFieldError('storeName')}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="storeDescription">
                          Description de la boutique <span className="text-stone-400">(optionnel)</span>
                        </label>
                        <textarea
                          id="storeDescription"
                          value={formData.storeDescription}
                          onChange={handleChange}
                          rows={3}
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary/40 outline-none resize-none"
                          placeholder="Décrivez votre activité, les marques que vous proposez, votre expérience..."
                        />
                      </div>
                    </>
                  )}
                </>
              )}

              {/* Email */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="email">
                  Email <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input 
                    className={`w-full bg-stone-50 border rounded-xl px-4 py-3 pr-10 text-on-surface focus:ring-2 focus:outline-none transition-all ${
                      getFieldStatus('email') === 'error' ? 'border-red-500 focus:ring-red-200' :
                      getFieldStatus('email') === 'success' ? 'border-green-500 focus:ring-green-200' :
                      'border-stone-200 focus:ring-primary/40'
                    }`}
                    id="email" 
                    placeholder="exemple@gmail.com"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={() => handleBlur('email')}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2">
                    {getFieldStatus('email') === 'success' && (
                      <span className="material-symbols-outlined text-green-500 text-lg">check_circle</span>
                    )}
                    {getFieldStatus('email') === 'error' && (
                      <span className="material-symbols-outlined text-red-500 text-lg">error</span>
                    )}
                  </span>
                </div>
                {getFieldError('email') && (
                  <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">warning</span>
                    {getFieldError('email')}
                  </p>
                )}
              </div>

              {/* Mot de passe */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-500" htmlFor="password">
                    Mot de passe <span className="text-red-500">*</span>
                  </label>
                  {isLogin && (
                    <Link 
                      to="/forgot-password"
                      className="text-[10px] font-bold uppercase tracking-wider text-primary hover:text-stone-600 transition-colors"
                    >
                      Mot de passe oublié ?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <input 
                    className={`w-full bg-stone-50 border rounded-xl px-4 py-3 pr-10 text-on-surface focus:ring-2 focus:outline-none transition-all ${
                      getFieldStatus('password') === 'error' ? 'border-red-500 focus:ring-red-200' :
                      getFieldStatus('password') === 'success' ? 'border-green-500 focus:ring-green-200' :
                      'border-stone-200 focus:ring-primary/40'
                    }`}
                    id="password" 
                    placeholder="••••••••" 
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={handleChange}
                    onBlur={() => handleBlur('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    <span className="material-symbols-outlined text-xl">
                      {showPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
                {getFieldError('password') && (
                  <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">warning</span>
                    {getFieldError('password')}
                  </p>
                )}
              </div>

              {!isLogin && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1" htmlFor="confirmPassword">
                    Confirmer le mot de passe <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input 
                      className={`w-full bg-stone-50 border rounded-xl px-4 py-3 pr-10 text-on-surface focus:ring-2 focus:outline-none transition-all ${
                        getFieldStatus('confirmPassword') === 'error' ? 'border-red-500 focus:ring-red-200' :
                        getFieldStatus('confirmPassword') === 'success' ? 'border-green-500 focus:ring-green-200' :
                        'border-stone-200 focus:ring-primary/40'
                      }`}
                      id="confirmPassword" 
                      placeholder="••••••••" 
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      onBlur={() => handleBlur('confirmPassword')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                    >
                      <span className="material-symbols-outlined text-xl">
                        {showConfirmPassword ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                  {getFieldError('confirmPassword') && (
                    <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">warning</span>
                      {getFieldError('confirmPassword')}
                    </p>
                  )}
                </div>
              )}

              <button 
                className={`w-full text-white font-bold uppercase tracking-wider py-3.5 rounded-xl shadow-md transition-all mt-6 ${
                  isFormValid() && !loading
                    ? 'bg-primary hover:bg-stone-700 cursor-pointer'
                    : 'bg-stone-300 cursor-not-allowed'
                }`}
                type="submit"
                disabled={loading || !isFormValid()}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Chargement...
                  </span>
                ) : (isLogin ? 'Se connecter' : selectedRole === 'seller' ? 'Créer ma boutique' : 'Créer mon compte')}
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

      {/* Modale de compte suspendu */}
      {suspendedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full mx-4 p-6 text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-4xl text-red-500">gavel</span>
            </div>
            <h2 className="font-headline text-xl text-primary mb-2">Compte suspendu</h2>
            <p className="text-stone-600 mb-6">{suspendedMessage}</p>
            <button
              onClick={closeSuspendedModal}
              className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-stone-700 transition"
            >
              Retour à l'accueil
            </button>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}