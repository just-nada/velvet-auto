// pages/seller/SellerSettings.jsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import SellerLayout from './SellerLayout';
import api from '../../services/api';

export default function SellerSettings() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('profile');
  const [avatarPreview, setAvatarPreview] = useState(null);
  
  // Données utilisateur
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: { street: '', city: '', postalCode: '', country: 'Algérie' }
  });
  
  // Infos boutique
  const [storeInfo, setStoreInfo] = useState({
    storeName: '',
    storeDescription: '',
    isVerified: false,
    totalEarnings: 0,
    totalSales: 0,
    totalPayouts: 0
  });
  
  // Notifications
  const [notifications, setNotifications] = useState({
    newOrderEmail: true,
    orderStatusEmail: true,
    payoutNotification: true,
    lowStockAlert: true,
    marketingEmails: false
  });
  
  // Mot de passe
  const [passwordData, setPasswordData] = useState({ current: '', new: '', confirm: '' });

  const showMessage = (msg, type = 'success') => {
    setMessage({ text: msg, type });
    setTimeout(() => setMessage(null), 4000);
  };

  // ========== FONCTION POUR OBTENIR L'URL DE L'AVATAR (CORRIGÉE) ==========
  const getAvatarUrl = () => {
    // 1. Si on a un aperçu local (après upload)
    if (avatarPreview) return avatarPreview;
    
    // 2. Si l'utilisateur a un avatar dans ses données
    if (user?.avatar) {
      const avatar = user.avatar;
      // Déjà une URL complète
      if (avatar.startsWith('http')) return avatar;
      // Chemin relatif commençant par /uploads/
      if (avatar.startsWith('/uploads/')) return `http://localhost:5000${avatar}`;
      // Sinon, on suppose que c'est un nom de fichier stocké dans /uploads/avatars/
      return `http://localhost:5000/uploads/avatars/${avatar}`;
    }
    
    // 3. Fallback avec initiales
    const name = user?.name || 'Vendeur';
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=745757&color=fff&size=128&bold=true`;
  };

  const fetchSellerData = async () => {
    try {
      setLoading(true);
      // Récupérer l'utilisateur connecté
      const userRes = await api.get('/auth/me');
      const userData = userRes.data;
      console.log('📦 Données utilisateur reçues:', userData);
      console.log('🖼️ Avatar brut reçu:', userData.avatar);
      
      setUser(userData);
      setAvatarPreview(null); // Pas d'aperçu local au chargement
      setFormData({
        name: userData.name || '',
        email: userData.email || '',
        phone: userData.phone || '',
        address: userData.address || { street: '', city: '', postalCode: '', country: 'Algérie' }
      });
      
      // Informations boutique depuis sellerInfo
      const sellerInfo = userData.sellerInfo || {};
      setStoreInfo({
        storeName: sellerInfo.storeName || '',
        storeDescription: sellerInfo.storeDescription || '',
        isVerified: sellerInfo.isVerified || false,
        totalEarnings: sellerInfo.totalEarnings || 0,
        totalSales: sellerInfo.totalSales || 0,
        totalPayouts: sellerInfo.totalPayouts || 0
      });
      
      // Préférences notifications
      const prefs = sellerInfo.notificationPrefs || {
        newOrderEmail: true,
        orderStatusEmail: true,
        payoutNotification: true,
        lowStockAlert: true,
        marketingEmails: false
      };
      setNotifications(prefs);
      
    } catch (error) {
      console.error('Erreur chargement données vendeur:', error);
      showMessage('Impossible de charger vos informations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    if (!token || (userData.role !== 'seller' && userData.role !== 'admin')) {
      navigate('/auth');
      return;
    }
    fetchSellerData();
  }, [navigate]);

  // Upload avatar
  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showMessage('Veuillez sélectionner une image', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showMessage('L\'image ne doit pas dépasser 5 Mo', 'error');
      return;
    }
    // Prévisualisation locale
    const reader = new FileReader();
    reader.onloadend = () => setAvatarPreview(reader.result);
    reader.readAsDataURL(file);
    
    const formDataFile = new FormData();
    formDataFile.append('avatar', file);
    try {
      const response = await api.put('/auth/avatar', formDataFile, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showMessage('Photo de profil mise à jour !', 'success');
      // La réponse doit contenir l'URL ou le nom du fichier
      const newAvatar = response.data.avatar;
      const updatedUser = { ...user, avatar: newAvatar };
      localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
      setUser(updatedUser);
      setAvatarPreview(null); // Retour à l'URL réelle
    } catch (error) {
      console.error('Erreur upload avatar:', error);
      showMessage('Erreur lors de l\'upload', 'error');
      setAvatarPreview(user?.avatar || null);
    }
  };

  const handleInputChange = (e) => {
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

  const handleStoreChange = (e) => {
    const { name, value } = e.target;
    setStoreInfo(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await api.put('/auth/profile', formData);
      showMessage('Profil mis à jour avec succès !', 'success');
      const updatedUser = { ...user, ...formData };
      localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (error) {
      console.error('Erreur sauvegarde profil:', error);
      showMessage('Erreur lors de la sauvegarde', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStore = async () => {
    setSaving(true);
    try {
      await api.put('/seller/store-info', {
        storeName: storeInfo.storeName,
        storeDescription: storeInfo.storeDescription
      });
      showMessage('Informations de la boutique mises à jour !', 'success');
      const updatedUser = { ...user, sellerInfo: { ...user.sellerInfo, storeName: storeInfo.storeName, storeDescription: storeInfo.storeDescription } };
      localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (error) {
      console.error('Erreur sauvegarde boutique:', error);
      showMessage('Erreur lors de la sauvegarde', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (passwordData.new !== passwordData.confirm) {
      showMessage('Les nouveaux mots de passe ne correspondent pas', 'error');
      return;
    }
    if (passwordData.new.length < 6) {
      showMessage('Le mot de passe doit contenir au moins 6 caractères', 'error');
      return;
    }
    if (!passwordData.current) {
      showMessage('Veuillez entrer votre mot de passe actuel', 'error');
      return;
    }
    try {
      await api.put('/auth/password', { current: passwordData.current, new: passwordData.new });
      showMessage('Mot de passe mis à jour avec succès !', 'success');
      setPasswordData({ current: '', new: '', confirm: '' });
    } catch (error) {
      showMessage(error.response?.data?.message || 'Erreur lors de la mise à jour', 'error');
    }
  };

  const handleUpdateNotifications = async () => {
    try {
      await api.put('/seller/notifications/preferences', notifications);
      showMessage('Préférences de notification mises à jour !', 'success');
    } catch (error) {
      console.error('Erreur mise à jour notifications:', error);
      showMessage('Erreur lors de la mise à jour', 'error');
    }
  };

  const tabs = [
    { id: 'profile', label: '👤 Profil', icon: 'person' },
    { id: 'store', label: '🏪 Boutique', icon: 'storefront' },
    { id: 'security', label: '🔒 Sécurité', icon: 'lock' },
    { id: 'notifications', label: '🔔 Notifications', icon: 'notifications' }
  ];

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement...</p>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <header className="mb-8">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Paramètres vendeur</h1>
          <p className="text-sm text-stone-500">Gérez votre profil, votre boutique et vos préférences</p>
        </header>

        {message && (
          <div className={`mb-6 p-4 rounded-xl ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {message.text}
          </div>
        )}

        <div className="flex gap-2 border-b mb-6 overflow-x-auto pb-px">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 font-medium transition whitespace-nowrap flex items-center gap-2 ${
                activeTab === tab.id ? 'border-b-2 border-primary text-primary' : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <span className="material-symbols-outlined text-base">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
          <div className="p-6 space-y-6">
            {/* Profil */}
            {activeTab === 'profile' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-1 flex flex-col items-center text-center">
                  <div className="relative group cursor-pointer mb-4" onClick={() => fileInputRef.current?.click()}>
                    <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-primary/20">
                      <img
                        className="w-full h-full object-cover"
                        alt="Avatar"
                        src={getAvatarUrl()}
                        onError={(e) => {
                          console.warn('⚠️ Erreur chargement avatar, fallback vers initiales');
                          e.target.onerror = null;
                          const name = user?.name || 'Vendeur';
                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=745757&color=fff&size=128&bold=true`;
                        }}
                      />
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition">
                      <span className="material-symbols-outlined text-white text-2xl">photo_camera</span>
                    </div>
                    <input type="file" ref={fileInputRef} onChange={handleAvatarChange} accept="image/*" className="hidden" />
                  </div>
                  <h2 className="text-xl font-headline text-primary">{user?.name}</h2>
                  <span className="text-sm text-stone-500 uppercase tracking-widest mt-1">Vendeur</span>
                  {storeInfo.isVerified && (
                    <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full mt-2">
                      <span className="material-symbols-outlined text-sm">verified</span> Boutique vérifiée
                    </span>
                  )}
                </div>

                <div className="md:col-span-2 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Nom complet</label>
                      <input name="name" value={formData.name} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Email</label>
                      <input name="email" value={formData.email} disabled className="w-full bg-stone-100 border border-stone-200 rounded-lg p-3 text-stone-500 cursor-not-allowed" type="email" />
                      <p className="text-[10px] text-stone-400 mt-1">L'email ne peut pas être modifié.</p>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Téléphone</label>
                      <input name="phone" value={formData.phone} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="tel" placeholder="+213 5XX XX XX XX" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Pays</label>
                      <select name="address.country" value={formData.address.country} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none">
                        <option value="Algérie">Algérie</option>
                        <option value="France">France</option>
                        <option value="Belgique">Belgique</option>
                        <option value="Suisse">Suisse</option>
                        <option value="Canada">Canada</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Adresse</label>
                    <input name="address.street" value={formData.address.street} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" placeholder="Rue, numéro, etc." />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Ville</label>
                      <input name="address.city" value={formData.address.city} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" placeholder="Alger" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Code postal</label>
                      <input name="address.postalCode" value={formData.address.postalCode} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" placeholder="16000" />
                    </div>
                  </div>
                  <div className="flex justify-end pt-4">
                    <button onClick={handleSaveProfile} disabled={saving} className="bg-primary text-white px-8 py-3 rounded-xl font-bold text-sm uppercase tracking-wider hover:bg-stone-700 transition disabled:opacity-50">
                      {saving ? 'Sauvegarde...' : 'Sauvegarder'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Boutique */}
            {activeTab === 'store' && (
              <div className="space-y-5">
                <div className="border-b pb-4">
                  <h3 className="font-headline text-lg text-primary mb-1">Informations de la boutique</h3>
                  <p className="text-xs text-stone-400">Ces informations apparaîtront sur vos produits et dans les commandes.</p>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Nom de la boutique <span className="text-red-500">*</span></label>
                  <input name="storeName" value={storeInfo.storeName} onChange={handleStoreChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" placeholder="Ma Boutique Auto" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Description de la boutique</label>
                  <textarea name="storeDescription" value={storeInfo.storeDescription} onChange={handleStoreChange} rows={4} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none resize-none" placeholder="Décrivez votre activité, les marques que vous proposez..." />
                </div>
                <div className="bg-stone-50 p-4 rounded-lg">
                  <h4 className="font-medium text-primary text-sm mb-2">Statistiques</h4>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-2xl font-bold text-primary">{storeInfo.totalSales}</p>
                      <p className="text-[10px] text-stone-400">Ventes</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-primary">{new Intl.NumberFormat('fr-DZ').format(storeInfo.totalEarnings)} DA</p>
                      <p className="text-[10px] text-stone-400">Gains nets</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-primary">{new Intl.NumberFormat('fr-DZ').format(storeInfo.totalPayouts)} DA</p>
                      <p className="text-[10px] text-stone-400">Reversements</p>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end pt-4">
                  <button onClick={handleSaveStore} disabled={saving} className="bg-primary text-white px-8 py-3 rounded-xl font-bold text-sm uppercase tracking-wider hover:bg-stone-700 transition disabled:opacity-50">
                    {saving ? 'Sauvegarde...' : 'Mettre à jour'}
                  </button>
                </div>
              </div>
            )}

            {/* Sécurité */}
            {activeTab === 'security' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-5">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="material-symbols-outlined text-primary text-2xl">lock</span>
                    <h4 className="font-headline text-lg">Changer le mot de passe</h4>
                  </div>
                  <div className="space-y-4">
                    <input className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Mot de passe actuel" type="password" value={passwordData.current} onChange={(e) => setPasswordData({ ...passwordData, current: e.target.value })} />
                    <input className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Nouveau mot de passe (min. 6 caractères)" type="password" value={passwordData.new} onChange={(e) => setPasswordData({ ...passwordData, new: e.target.value })} />
                    <input className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Confirmer le nouveau mot de passe" type="password" value={passwordData.confirm} onChange={(e) => setPasswordData({ ...passwordData, confirm: e.target.value })} />
                    <button onClick={handleUpdatePassword} className="w-full py-3 bg-primary text-white font-bold rounded-lg hover:bg-stone-700 transition">Mettre à jour</button>
                  </div>
                </div>
                <div className="space-y-5 p-6 bg-primary/5 rounded-xl border border-primary/20">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-primary text-2xl">verified_user</span>
                      <h4 className="font-headline text-lg">Demande de vérification</h4>
                    </div>
                    {storeInfo.isVerified ? (
                      <span className="px-2 py-1 bg-green-100 text-green-700 text-[10px] font-bold uppercase rounded-full">Vérifié</span>
                    ) : (
                      <span className="px-2 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold uppercase rounded-full">En attente</span>
                    )}
                  </div>
                  <p className="text-sm text-stone-600">Pour bénéficier du badge "Boutique vérifiée", contactez l'administrateur.</p>
                  {!storeInfo.isVerified && (
                    <button onClick={() => alert('Fonctionnalité à venir')} className="w-full py-3 bg-primary text-white font-bold rounded-lg hover:bg-stone-700 transition">
                      Demander la vérification
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Notifications */}
            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-stone-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg"><span className="material-symbols-outlined text-primary">shopping_cart</span></div>
                    <div><h4 className="font-medium">Nouvelle commande</h4><p className="text-xs text-stone-500">Recevoir une alerte lors d'une nouvelle commande</p></div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0">
                    <input checked={notifications.newOrderEmail} onChange={(e) => setNotifications({ ...notifications, newOrderEmail: e.target.checked })} type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-stone-50 rounded-lg">
                  <div className="flex items-center gap-3"><div className="p-2 bg-primary/10 rounded-lg"><span className="material-symbols-outlined text-primary">local_shipping</span></div><div><h4 className="font-medium">Mise à jour du statut</h4><p className="text-xs text-stone-500">Notification lors du changement de statut d'une commande</p></div></div>
                  <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0"><input checked={notifications.orderStatusEmail} onChange={(e) => setNotifications({ ...notifications, orderStatusEmail: e.target.checked })} type="checkbox" className="sr-only peer" /><div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div></label>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-stone-50 rounded-lg">
                  <div className="flex items-center gap-3"><div className="p-2 bg-primary/10 rounded-lg"><span className="material-symbols-outlined text-primary">payments</span></div><div><h4 className="font-medium">Paiement reçu</h4><p className="text-xs text-stone-500">Notification lorsqu'un paiement vous est reversé</p></div></div>
                  <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0"><input checked={notifications.payoutNotification} onChange={(e) => setNotifications({ ...notifications, payoutNotification: e.target.checked })} type="checkbox" className="sr-only peer" /><div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div></label>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-stone-50 rounded-lg">
                  <div className="flex items-center gap-3"><div className="p-2 bg-primary/10 rounded-lg"><span className="material-symbols-outlined text-primary">inventory</span></div><div><h4 className="font-medium">Stock faible</h4><p className="text-xs text-stone-500">Alerte lorsqu'un produit atteint un stock minimal</p></div></div>
                  <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0"><input checked={notifications.lowStockAlert} onChange={(e) => setNotifications({ ...notifications, lowStockAlert: e.target.checked })} type="checkbox" className="sr-only peer" /><div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div></label>
                </div>
                <div className="flex justify-end pt-4">
                  <button onClick={handleUpdateNotifications} className="bg-primary text-white px-6 py-2.5 rounded-lg text-sm font-bold hover:bg-stone-700 transition">Appliquer les préférences</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </SellerLayout>
  );
}