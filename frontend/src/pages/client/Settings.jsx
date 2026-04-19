import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ClientLayout from './ClientLayout';
import api from '../../services/api';

export default function Settings() {
  const navigate = useNavigate();
  const topRef = useRef(null);
  const bottomRef = useRef(null);
  const [user, setUser] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const fileInputRef = useRef(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: { street: '', city: '', postalCode: '', country: 'France' }
  });
  const [notifications, setNotifications] = useState({
    emailDigest: true,
    pushNotifications: true,
    smsMarketing: false
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('profile');
  const [passwordData, setPasswordData] = useState({ current: '', new: '', confirm: '' });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    fetchUserData();
  }, [navigate]);

  const fetchUserData = async () => {
    try {
      const [userRes, notifRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/dashboard/notifications/preferences').catch(() => ({ data: { emailDigest: true, pushNotifications: true, smsMarketing: false } }))
      ]);
      setUser(userRes.data);
      setAvatarPreview(userRes.data.avatar || null);
      setFormData({
        name: userRes.data.name || '',
        email: userRes.data.email || '',
        phone: userRes.data.phone || '',
        address: userRes.data.address || { street: '', city: '', postalCode: '', country: 'France' }
      });
      setNotifications(notifRes.data);
    } catch (error) {
      console.error('Erreur chargement profil:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      showMessage('Veuillez sélectionner une image', 'error');
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) {
      showMessage('L\'image ne doit pas dépasser 5MB', 'error');
      return;
    }
    
    const reader = new FileReader();
    reader.onloadend = () => setAvatarPreview(reader.result);
    reader.readAsDataURL(file);
    
    setUploading(true);
    const formData = new FormData();
    formData.append('avatar', file);
    
    try {
      const response = await api.put('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showMessage('Photo de profil mise à jour !', 'success');
      const updatedUser = { ...user, avatar: response.data.avatar };
      localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (error) {
      console.error('Erreur upload:', error);
      showMessage('Erreur lors de l\'upload', 'error');
      setAvatarPreview(user?.avatar || null);
    } finally {
      setUploading(false);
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

  const showMessage = (msg, type = 'success') => {
    setMessage({ text: msg, type });
    setTimeout(() => setMessage(null), 3000);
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
      console.error('Erreur sauvegarde:', error);
      showMessage(error.response?.data?.message || 'Erreur lors de la sauvegarde', 'error');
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
      await api.put('/dashboard/notifications/preferences', notifications);
      showMessage('Préférences de notification mises à jour !', 'success');
    } catch (error) {
      console.error('Erreur mise à jour notifications:', error);
      showMessage(error.response?.data?.message || 'Erreur lors de la mise à jour', 'error');
    }
  };

  const getAvatarUrl = () => {
    if (avatarPreview) return avatarPreview;
    if (user?.avatar) {
      if (user.avatar.startsWith('http')) return user.avatar;
      if (user.avatar.startsWith('/uploads/')) return `http://localhost:5000${user.avatar}`;
      return `http://localhost:5000/uploads/avatars/${user.avatar}`;
    }
    return `https://ui-avatars.com/api/?name=${user?.name || 'User'}&background=745757&color=fff&size=128`;
  };

  const tabs = [
    { id: 'profile', label: '👤 Profil', icon: 'person' },
    { id: 'security', label: '🔒 Sécurité', icon: 'lock' },
    { id: 'notifications', label: '🔔 Notifications', icon: 'notifications' }
  ];

  if (loading) {
    return (
      <ClientLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement de vos paramètres...</p>
        </div>
      </ClientLayout>
    );
  }

  return (
    <ClientLayout>
      <div ref={topRef} />
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Paramètres</h1>
          <p className="text-sm text-stone-500">Configurez votre espace personnel</p>
        </header>

        {message && (
          <div className={`mb-6 p-4 rounded-xl ${
            message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
            {message.text}
          </div>
        )}

        {/* Tabs */}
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
            {/* Profile Section */}
            {activeTab === 'profile' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-1 flex flex-col items-center text-center">
                  <div className="relative group cursor-pointer mb-4" onClick={() => fileInputRef.current?.click()}>
                    <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-primary/20">
                      <img className="w-full h-full object-cover" alt="Profile" src={getAvatarUrl()} />
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition">
                      <span className="material-symbols-outlined text-white text-2xl">photo_camera</span>
                    </div>
                    <input type="file" ref={fileInputRef} onChange={handleAvatarChange} accept="image/*" className="hidden" disabled={uploading} />
                  </div>
                  {uploading && <p className="text-xs text-primary mt-1">Upload en cours...</p>}
                  <h2 className="text-xl font-headline text-primary">{user?.name}</h2>
                  <span className="text-sm text-stone-500 uppercase tracking-widest mt-1">
                    {user?.role === 'seller' ? 'Vendeur' : 'Client'}
                  </span>
                </div>

                <div className="md:col-span-2 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Nom complet</label>
                      <input name="name" value={formData.name} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Email</label>
                      <input name="email" value={formData.email} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="email" disabled />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Téléphone</label>
                      <input name="phone" value={formData.phone} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="tel" placeholder="+33 6 12 34 56 78" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Pays</label>
                      <select name="address.country" value={formData.address.country} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none">
                        <option value="France">France</option>
                        <option value="Belgium">Belgique</option>
                        <option value="Switzerland">Suisse</option>
                        <option value="Canada">Canada</option>
                      </select>
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Adresse</label>
                    <input name="address.street" value={formData.address.street} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" placeholder="142 Atelier Avenue" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Ville</label>
                      <input name="address.city" value={formData.address.city} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" placeholder="Paris" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Code postal</label>
                      <input name="address.postalCode" value={formData.address.postalCode} onChange={handleInputChange} className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" type="text" placeholder="75001" />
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

            {/* Security Section */}
            {activeTab === 'security' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-5">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="material-symbols-outlined text-primary text-2xl">lock</span>
                    <h4 className="font-headline text-lg">Changer le mot de passe</h4>
                  </div>
                  <div className="space-y-4">
                    <input className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Mot de passe actuel" type="password" value={passwordData.current} onChange={(e) => setPasswordData({...passwordData, current: e.target.value})} />
                    <input className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Nouveau mot de passe (min. 6 caractères)" type="password" value={passwordData.new} onChange={(e) => setPasswordData({...passwordData, new: e.target.value})} />
                    <input className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Confirmer le nouveau mot de passe" type="password" value={passwordData.confirm} onChange={(e) => setPasswordData({...passwordData, confirm: e.target.value})} />
                    <button onClick={handleUpdatePassword} className="w-full py-3 bg-primary text-white font-bold rounded-lg hover:bg-stone-700 transition">
                      Mettre à jour
                    </button>
                  </div>
                </div>
                
                <div className="space-y-5 p-6 bg-primary/5 rounded-xl border border-primary/20">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-primary text-2xl">verified_user</span>
                      <h4 className="font-headline text-lg">Double authentification (2FA)</h4>
                    </div>
                    <span className="px-2 py-1 bg-primary/20 text-primary text-[10px] font-bold uppercase rounded-full">Recommandé</span>
                  </div>
                  <p className="text-sm text-stone-600">Ajoutez une couche de sécurité supplémentaire à votre compte.</p>
                  <button className="w-full py-3 bg-primary text-white font-bold rounded-lg hover:bg-stone-700 transition">
                    Activer la 2FA
                  </button>
                </div>
              </div>
            )}

            {/* Notifications Section */}
            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-stone-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg"><span className="material-symbols-outlined text-primary">alternate_email</span></div>
                    <div><h4 className="font-medium">Email Digests</h4><p className="text-xs text-stone-500">Recevez notre newsletter hebdomadaire</p></div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0">
                    <input checked={notifications.emailDigest} onChange={(e) => setNotifications({...notifications, emailDigest: e.target.checked})} type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>
                
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-stone-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg"><span className="material-symbols-outlined text-primary">notifications_active</span></div>
                    <div><h4 className="font-medium">Notifications push</h4><p className="text-xs text-stone-500">Alertes en temps réel</p></div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0">
                    <input checked={notifications.pushNotifications} onChange={(e) => setNotifications({...notifications, pushNotifications: e.target.checked})} type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>
                
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-stone-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg"><span className="material-symbols-outlined text-primary">sms</span></div>
                    <div><h4 className="font-medium">SMS Marketing</h4><p className="text-xs text-stone-500">Offres exclusives par SMS</p></div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0">
                    <input checked={notifications.smsMarketing} onChange={(e) => setNotifications({...notifications, smsMarketing: e.target.checked})} type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>
                
                <div className="flex justify-end pt-4">
                  <button onClick={handleUpdateNotifications} className="bg-primary text-white px-6 py-2.5 rounded-lg text-sm font-bold hover:bg-stone-700 transition">
                    Appliquer les préférences
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div ref={bottomRef} className="h-4" />
      </div>

      {/* Scroll buttons */}
      <div className="fixed bottom-8 right-8 flex flex-col gap-3 z-40">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_upward</span>
        </button>
        <button onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })} className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-stone-700 transition">
          <span className="material-symbols-outlined text-base">arrow_downward</span>
        </button>
      </div>
    </ClientLayout>
  );
}