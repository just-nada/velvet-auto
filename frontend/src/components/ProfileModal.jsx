// ProfileModal.jsx - CORRIGÉ (affichage photo)
import { useState, useEffect } from 'react';
import api from '../services/api';

export default function ProfileModal({ user, isOpen, onClose, onUpdate }) {
  const [activeTab, setActiveTab] = useState('profile');
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || { street: '', city: '', postalCode: '', country: 'France' }
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || { street: '', city: '', postalCode: '', country: 'France' }
      });
      // Récupérer l'URL complète de l'avatar
      if (user.avatar) {
        let avatarUrl = user.avatar;
        if (!avatarUrl.startsWith('http') && !avatarUrl.startsWith('data:')) {
          if (avatarUrl.startsWith('/uploads/')) {
            avatarUrl = `http://localhost:5000${avatarUrl}`;
          } else {
            avatarUrl = `http://localhost:5000/uploads/avatars/${avatarUrl}`;
          }
        }
        setAvatarPreview(avatarUrl);
      } else {
        setAvatarPreview(null);
      }
    }
  }, [user]);

  if (!isOpen) return null;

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

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({ ...prev, [name]: value }));
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      setMessageType('error');
      setMessage('Veuillez sélectionner une image');
      setTimeout(() => setMessage(''), 3000);
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) {
      setMessageType('error');
      setMessage('L\'image ne doit pas dépasser 5MB');
      setTimeout(() => setMessage(''), 3000);
      return;
    }
    
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarPreview(reader.result);
    };
    reader.readAsDataURL(file);
    
    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append('avatar', file);
    
    try {
      const response = await api.put('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setMessageType('success');
      setMessage('Photo de profil mise à jour !');
      
      let avatarUrl = response.data.avatar;
      if (avatarUrl && !avatarUrl.startsWith('http') && !avatarUrl.startsWith('data:')) {
        if (avatarUrl.startsWith('/uploads/')) {
          avatarUrl = `http://localhost:5000${avatarUrl}`;
        } else {
          avatarUrl = `http://localhost:5000/uploads/avatars/${avatarUrl}`;
        }
      }
      setAvatarPreview(avatarUrl);
      
      const updatedUser = { ...user, avatar: response.data.avatar };
      localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
      
      if (onUpdate) {
        onUpdate(updatedUser);
      }
      
      setTimeout(() => setMessage(''), 2000);
    } catch (error) {
      console.error('Erreur upload:', error);
      setMessageType('error');
      setMessage('Erreur lors de l\'upload');
      if (user?.avatar) {
        let oldAvatarUrl = user.avatar;
        if (!oldAvatarUrl.startsWith('http') && !oldAvatarUrl.startsWith('data:')) {
          if (oldAvatarUrl.startsWith('/uploads/')) {
            oldAvatarUrl = `http://localhost:5000${oldAvatarUrl}`;
          } else {
            oldAvatarUrl = `http://localhost:5000/uploads/avatars/${oldAvatarUrl}`;
          }
        }
        setAvatarPreview(oldAvatarUrl);
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmitProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    
    try {
      const response = await api.put('/auth/profile', {
        name: formData.name,
        phone: formData.phone,
        address: formData.address
      });
      
      setMessageType('success');
      setMessage('Profil mis à jour avec succès !');
      
      const updatedUser = {
        ...response.data,
        avatar: response.data.avatar || user?.avatar
      };
      
      localStorage.setItem('velvetUser', JSON.stringify(updatedUser));
      
      if (onUpdate) {
        onUpdate(updatedUser);
      }
      
      setFormData({
        name: updatedUser.name || '',
        email: updatedUser.email || '',
        phone: updatedUser.phone || '',
        address: updatedUser.address || { street: '', city: '', postalCode: '', country: 'France' }
      });
      
      setTimeout(() => {
        setMessage('');
      }, 3000);
      
    } catch (error) {
      console.error('Erreur mise à jour:', error);
      setMessageType('error');
      setMessage(error.response?.data?.message || 'Erreur lors de la mise à jour');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitPassword = async (e) => {
    e.preventDefault();
    
    if (!passwordData.currentPassword || !passwordData.newPassword) {
      setMessageType('error');
      setMessage('Veuillez remplir tous les champs');
      return;
    }
    
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setMessageType('error');
      setMessage('Les nouveaux mots de passe ne correspondent pas');
      return;
    }
    
    if (passwordData.newPassword.length < 6) {
      setMessageType('error');
      setMessage('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }
    
    setLoading(true);
    setMessage('');
    
    try {
      await api.put('/auth/password', {
        current: passwordData.currentPassword,
        new: passwordData.newPassword
      });
      
      setMessageType('success');
      setMessage('Mot de passe modifié avec succès !');
      
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      
      setTimeout(() => {
        setMessage('');
      }, 3000);
      
    } catch (error) {
      console.error('Erreur changement mot de passe:', error);
      setMessageType('error');
      setMessage(error.response?.data?.message || 'Erreur lors du changement de mot de passe');
    } finally {
      setLoading(false);
    }
  };

  const getAvatarUrl = () => {
    if (avatarPreview) return avatarPreview;
    if (user?.avatar) {
      let avatarUrl = user.avatar;
      if (!avatarUrl.startsWith('http') && !avatarUrl.startsWith('data:')) {
        if (avatarUrl.startsWith('/uploads/')) {
          avatarUrl = `http://localhost:5000${avatarUrl}`;
        } else {
          avatarUrl = `http://localhost:5000/uploads/avatars/${avatarUrl}`;
        }
      }
      return avatarUrl;
    }
    const initial = user?.name?.charAt(0) || 'U';
    return `https://ui-avatars.com/api/?name=${initial}&background=745757&color=fff&size=128`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full mx-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Tabs */}
        <div className="flex border-b">
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex-1 py-3 text-center font-medium transition ${
              activeTab === 'profile' ? 'text-primary border-b-2 border-primary' : 'text-stone-400 hover:text-stone-600'
            }`}
          >
            <span className="material-symbols-outlined text-base mr-1 align-middle">person</span>
            Profil
          </button>
          <button
            onClick={() => setActiveTab('password')}
            className={`flex-1 py-3 text-center font-medium transition ${
              activeTab === 'password' ? 'text-primary border-b-2 border-primary' : 'text-stone-400 hover:text-stone-600'
            }`}
          >
            <span className="material-symbols-outlined text-base mr-1 align-middle">lock</span>
            Sécurité
          </button>
        </div>

        {activeTab === 'profile' ? (
          <form onSubmit={handleSubmitProfile} className="p-5 space-y-4">
            {/* Avatar */}
            <div className="flex justify-center mb-4">
              <div className="relative group cursor-pointer">
                <div className="w-24 h-24 rounded-full overflow-hidden bg-gradient-to-br from-primary to-primary-container flex items-center justify-center shadow-md">
                  <img 
                    src={getAvatarUrl()} 
                    alt="Profile" 
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.onerror = null;
                      const initial = user?.name?.charAt(0) || 'U';
                      e.target.src = `https://ui-avatars.com/api/?name=${initial}&background=745757&color=fff&size=128`;
                    }}
                  />
                </div>
                <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition cursor-pointer">
                  <span className="material-symbols-outlined text-white text-2xl">photo_camera</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                    disabled={uploadingAvatar}
                  />
                </label>
                {uploadingAvatar && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full">
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>
            </div>

            {/* Nom */}
            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Nom</label>
              <input 
                name="name" 
                value={formData.name} 
                onChange={handleChange} 
                className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" 
              />
            </div>
            
            {/* Email (non modifiable) */}
            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Email</label>
              <input 
                name="email" 
                value={formData.email} 
                disabled 
                className="w-full bg-stone-100 rounded-lg p-3 border border-stone-200 text-stone-400 cursor-not-allowed" 
                type="email" 
              />
              <p className="text-[10px] text-stone-400 mt-1">L'email ne peut pas être modifié</p>
            </div>
            
            {/* Téléphone */}
            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Téléphone</label>
              <input 
                name="phone" 
                value={formData.phone} 
                onChange={handleChange} 
                placeholder="+33 6 12 34 56 78" 
                className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" 
              />
            </div>
            
            {/* Adresse */}
            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Adresse</label>
              <input 
                name="address.street" 
                value={formData.address.street} 
                onChange={handleChange} 
                placeholder="Rue" 
                className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200" 
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Ville</label>
                <input 
                  name="address.city" 
                  value={formData.address.city} 
                  onChange={handleChange} 
                  className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200" 
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Code postal</label>
                <input 
                  name="address.postalCode" 
                  value={formData.address.postalCode} 
                  onChange={handleChange} 
                  className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200" 
                />
              </div>
            </div>

            {message && (
              <div className={`p-3 rounded-lg text-center text-sm ${
                messageType === 'success' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'
              }`}>
                {message}
              </div>
            )}

            <div className="flex gap-3">
              <button type="submit" disabled={loading} className="flex-1 bg-primary text-white py-3 rounded-xl font-bold uppercase tracking-wider hover:bg-stone-700 transition disabled:opacity-50">
                {loading ? 'Sauvegarde...' : 'Enregistrer'}
              </button>
              <button type="button" onClick={onClose} className="flex-1 border border-stone-200 py-3 rounded-xl font-bold hover:bg-stone-50 transition">
                Fermer
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmitPassword} className="p-5 space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Mot de passe actuel</label>
              <input 
                name="currentPassword" 
                type="password"
                value={passwordData.currentPassword} 
                onChange={handlePasswordChange} 
                placeholder="••••••••" 
                className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" 
                required
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Nouveau mot de passe</label>
              <input 
                name="newPassword" 
                type="password"
                value={passwordData.newPassword} 
                onChange={handlePasswordChange} 
                placeholder="••••••••" 
                className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" 
                required
              />
              <p className="text-[10px] text-stone-400 mt-1">Minimum 6 caractères</p>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-stone-500 mb-1">Confirmer le mot de passe</label>
              <input 
                name="confirmPassword" 
                type="password"
                value={passwordData.confirmPassword} 
                onChange={handlePasswordChange} 
                placeholder="••••••••" 
                className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" 
                required
              />
            </div>

            {message && (
              <div className={`p-3 rounded-lg text-center text-sm ${
                messageType === 'success' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'
              }`}>
                {message}
              </div>
            )}

            <div className="flex gap-3">
              <button type="submit" disabled={loading} className="flex-1 bg-primary text-white py-3 rounded-xl font-bold uppercase tracking-wider hover:bg-stone-700 transition disabled:opacity-50">
                {loading ? 'Changement...' : 'Changer le mot de passe'}
              </button>
              <button type="button" onClick={onClose} className="flex-1 border border-stone-200 py-3 rounded-xl font-bold hover:bg-stone-50 transition">
                Fermer
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}