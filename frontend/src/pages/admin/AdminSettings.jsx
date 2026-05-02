// pages/admin/AdminSettings.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminSettings() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState({
    siteName: 'Velvet Workshop',
    siteDescription: 'Plateforme de pièces automobiles d\'exception',
    contactEmail: 'contact@velvetworkshop.com',
    commissionRate: 15,
    minPayoutAmount: 1000,  // DZD
    freeShippingThreshold: 10000,
    maintenanceMode: false,
    currency: 'DA',
    dateFormat: 'dd/mm/yyyy',
    timezone: 'Africa/Algiers',
    enableNotifications: true,
    enableEmailAlerts: true,
    enableSMSAlerts: false,
    maxProductImages: 10,
    autoApproveProducts: false,
    productModerationNotes: true,
    enableReviews: true,
    autoPublishReviews: false,
    maxReviewLength: 500,
    enableWishlist: true,
    enableCompare: true,
    itemsPerPage: 12,
    defaultSort: 'newest',
    enableGuestCheckout: false,
    requireAccountForCheckout: true,
    enableCoupons: true,
    enableReferrals: false,
    enableAbandonedCartReminders: true,
    abandonedCartDelay: 60,
    enableNewsletter: true,
    newsletterFooterText: 'Recevez nos offres exclusives',
    socialFacebook: '',
    socialInstagram: '',
    socialTwitter: '',
    socialYoutube: '',
    googleAnalyticsId: '',
    metaKeywords: '',
    metaDescription: '',
    faviconUrl: '',
    logoUrl: '',
    enableCache: true,
    cacheDuration: 3600,
    backupFrequency: 'daily',
    logLevel: 'info',
    // SMTP
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPass: '',
    smtpFromEmail: '',
    smtpFromName: '',
    enableSSL: true,
    enableTLS: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('general');
  const [backupStatus, setBackupStatus] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [faviconPreview, setFaviconPreview] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchSettings();
    fetchBackupStatus();
  }, [navigate]);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/settings');
      if (response.data) {
        setSettings(prev => ({ ...prev, ...response.data }));
        setLogoPreview(response.data.logoUrl || null);
        setFaviconPreview(response.data.faviconUrl || null);
      }
    } catch (error) {
      console.error('Erreur chargement paramètres:', error);
      setMessage({ type: 'error', text: 'Impossible de charger les paramètres.' });
    } finally {
      setLoading(false);
    }
  };

  const fetchBackupStatus = async () => {
    try {
      const response = await api.get('/admin/backup/status');
      if (response.data) setBackupStatus(response.data);
    } catch (error) {
      console.error('Erreur statut backup:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const validateSettings = () => {
    if (settings.commissionRate < 0 || settings.commissionRate > 100) {
      setMessage({ type: 'error', text: 'Le taux de commission doit être entre 0 et 100%' });
      return false;
    }
    if (settings.minPayoutAmount < 0) {
      setMessage({ type: 'error', text: 'Le montant minimum de paiement ne peut pas être négatif' });
      return false;
    }
    if (settings.freeShippingThreshold < 0) {
      setMessage({ type: 'error', text: 'Le seuil de livraison gratuite ne peut pas être négatif' });
      return false;
    }
    if (settings.maxProductImages < 1 || settings.maxProductImages > 30) {
      setMessage({ type: 'error', text: 'Le nombre maximum d\'images par produit doit être entre 1 et 30' });
      return false;
    }
    if (settings.itemsPerPage < 4 || settings.itemsPerPage > 100) {
      setMessage({ type: 'error', text: 'Le nombre d\'articles par page doit être entre 4 et 100' });
      return false;
    }
    if (settings.maxReviewLength < 50 || settings.maxReviewLength > 5000) {
      setMessage({ type: 'error', text: 'La longueur maximale des avis doit être entre 50 et 5000' });
      return false;
    }
    if (settings.abandonedCartDelay < 5) {
      setMessage({ type: 'error', text: 'Le délai de rappel panier abandonné doit être d\'au moins 5 minutes' });
      return false;
    }
    if (settings.smtpPort && (settings.smtpPort < 1 || settings.smtpPort > 65535)) {
      setMessage({ type: 'error', text: 'Le port SMTP doit être valide (1-65535)' });
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validateSettings()) return;
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      setMessage({ type: 'success', text: 'Paramètres sauvegardés avec succès !' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      setMessage({ type: 'error', text: 'Erreur lors de la sauvegarde.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Réinitialiser tous les paramètres ? Cette action est irréversible.')) return;
    setSaving(true);
    try {
      await api.post('/admin/settings/reset');
      await fetchSettings();
      setMessage({ type: 'success', text: 'Paramètres réinitialisés !' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Erreur réinitialisation:', error);
      setMessage({ type: 'error', text: 'Erreur lors de la réinitialisation.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBackup = async () => {
    try {
      await api.post('/admin/backup/create');
      setMessage({ type: 'success', text: 'Sauvegarde créée avec succès !' });
      fetchBackupStatus();
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Erreur création backup:', error);
      setMessage({ type: 'error', text: 'Erreur lors de la création de la sauvegarde' });
    }
  };

  const handleClearCache = async () => {
    try {
      await api.post('/admin/cache/clear');
      setMessage({ type: 'success', text: 'Cache vidé avec succès !' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Erreur vidage cache:', error);
      setMessage({ type: 'error', text: 'Erreur lors du vidage du cache' });
    }
  };

  const handleImageUpload = async (e, fieldName) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Veuillez sélectionner une image' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'L\'image ne doit pas dépasser 2MB' });
      return;
    }
    const formData = new FormData();
    formData.append('image', file);
    try {
      const response = await api.post('/admin/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = response.data.url;
      setSettings(prev => ({ ...prev, [fieldName]: url }));
      if (fieldName === 'logoUrl') setLogoPreview(url);
      if (fieldName === 'faviconUrl') setFaviconPreview(url);
      setMessage({ type: 'success', text: 'Image téléchargée avec succès' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Erreur upload image:', error);
      setMessage({ type: 'error', text: 'Erreur lors du téléchargement de l\'image' });
    }
  };

  const tabs = [
    { id: 'general', label: '📋 Général', icon: 'settings' },
    { id: 'commerce', label: '💰 Commerce', icon: 'shopping_cart' },
    { id: 'products', label: '🏷️ Produits', icon: 'inventory_2' },
    { id: 'social', label: '🌐 Réseaux sociaux', icon: 'share' },
    { id: 'seo', label: '🔍 SEO', icon: 'search' },
    { id: 'email', label: '📧 Email', icon: 'mail' },
    { id: 'advanced', label: '⚙️ Avancé', icon: 'developer_mode' }
  ];

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement des paramètres...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Paramètres</h1>
          <p className="text-sm text-stone-500 mt-1">Configuration avancée de la plateforme</p>
        </div>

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
            {/* Onglet Général */}
            {activeTab === 'general' && (
              <>
                <div>
                  <h2 className="font-headline text-lg text-primary mb-4">Informations du site</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Nom du site</label>
                      <input name="siteName" value={settings.siteName} onChange={handleChange} className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Email de contact</label>
                      <input name="contactEmail" value={settings.contactEmail} onChange={handleChange} type="email" className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm text-stone-500 mb-1">Description du site</label>
                      <textarea name="siteDescription" value={settings.siteDescription} onChange={handleChange} rows={3} className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Préférences régionales</h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Devise</label>
                      <select name="currency" value={settings.currency} onChange={handleChange} className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none">
                        <option value="DA">Dinars Algérien (DA)</option>
                        <option value="EUR">Euro (€)</option>
                        <option value="USD">Dollar ($)</option>
                        <option value="GBP">Livre (£)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Format date</label>
                      <select name="dateFormat" value={settings.dateFormat} onChange={handleChange} className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none">
                        <option value="dd/mm/yyyy">DD/MM/YYYY</option>
                        <option value="mm/dd/yyyy">MM/DD/YYYY</option>
                        <option value="yyyy-mm-dd">YYYY-MM-DD</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Fuseau horaire</label>
                      <select name="timezone" value={settings.timezone} onChange={handleChange} className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none">
                        <option value="Africa/Algiers">Africa/Algiers</option>
                        <option value="Europe/Paris">Europe/Paris</option>
                        <option value="Europe/London">Europe/London</option>
                        <option value="America/New_York">America/New_York</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Images & Branding</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Logo</label>
                      <div className="flex items-start gap-3">
                        {logoPreview && (
                          <div className="w-16 h-16 rounded-lg border border-stone-200 overflow-hidden bg-stone-50">
                            <img src={logoPreview} alt="Logo" className="w-full h-full object-contain" />
                          </div>
                        )}
                        <div className="flex-1">
                          <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'logoUrl')} className="block w-full text-sm text-stone-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-white hover:file:bg-stone-700" />
                          <input name="logoUrl" value={settings.logoUrl} onChange={handleChange} placeholder="ou URL directe" className="w-full mt-2 px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none text-sm" />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Favicon</label>
                      <div className="flex items-start gap-3">
                        {faviconPreview && (
                          <div className="w-8 h-8 rounded border border-stone-200 overflow-hidden">
                            <img src={faviconPreview} alt="Favicon" className="w-full h-full object-contain" />
                          </div>
                        )}
                        <div className="flex-1">
                          <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'faviconUrl')} className="block w-full text-sm text-stone-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-white hover:file:bg-stone-700" />
                          <input name="faviconUrl" value={settings.faviconUrl} onChange={handleChange} placeholder="ou URL directe" className="w-full mt-2 px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none text-sm" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Onglet Commerce */}
            {activeTab === 'commerce' && (
              <>
                <div>
                  <h2 className="font-headline text-lg text-primary mb-4">Commissions & Paiements</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Commission (%)</label>
                      <input name="commissionRate" value={settings.commissionRate} onChange={handleChange} type="number" min="0" max="100" step="0.5" className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
                      <p className="text-xs text-stone-400 mt-1">Commission prélevée sur chaque vente</p>
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Paiement minimum (DA)</label>
                      <input name="minPayoutAmount" value={settings.minPayoutAmount} onChange={handleChange} type="number" min="0" step="100" className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
                      <p className="text-xs text-stone-400 mt-1">Seuil minimum pour les paiements vendeurs</p>
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Livraison offerte dès (DA)</label>
                      <input name="freeShippingThreshold" value={settings.freeShippingThreshold} onChange={handleChange} type="number" min="0" step="100" className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Panier & Commandes</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Commande sans compte</p><p className="text-sm text-stone-500">Permettre aux clients de commander sans créer de compte</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableGuestCheckout" checked={settings.enableGuestCheckout} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Rappels panier abandonné</p><p className="text-sm text-stone-500">Envoyer des emails aux clients qui n'ont pas finalisé leur commande</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableAbandonedCartReminders" checked={settings.enableAbandonedCartReminders} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    {settings.enableAbandonedCartReminders && (
                      <div>
                        <label className="block text-sm text-stone-500 mb-1">Délai avant rappel (minutes)</label>
                        <input name="abandonedCartDelay" value={settings.abandonedCartDelay} onChange={handleChange} type="number" min="5" className="w-32 px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Coupons & Parrainage</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Activer les coupons</p><p className="text-sm text-stone-500">Permettre l'utilisation de codes promo</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableCoupons" checked={settings.enableCoupons} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Programme de parrainage</p><p className="text-sm text-stone-500">Récompenser les clients qui parrainent d'autres clients</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableReferrals" checked={settings.enableReferrals} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Onglet Produits */}
            {activeTab === 'products' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-headline text-lg text-primary mb-4">Configuration des produits</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Images max par produit</label>
                      <input name="maxProductImages" value={settings.maxProductImages} onChange={handleChange} type="number" min="1" max="20" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Produits par page</label>
                      <input name="itemsPerPage" value={settings.itemsPerPage} onChange={handleChange} type="number" min="4" max="48" step="4" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Tri par défaut</label>
                      <select name="defaultSort" value={settings.defaultSort} onChange={handleChange} className="w-full px-4 py-2 border border-stone-200 rounded-lg">
                        <option value="newest">Plus récents</option>
                        <option value="price_asc">Prix croissant</option>
                        <option value="price_desc">Prix décroissant</option>
                        <option value="popular">Plus populaires</option>
                        <option value="rating">Mieux notés</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Modération des produits</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Approbation automatique</p><p className="text-sm text-stone-500">Approuver automatiquement les produits des vendeurs vérifiés</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="autoApproveProducts" checked={settings.autoApproveProducts} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Notes de modération</p><p className="text-sm text-stone-500">Ajouter des notes internes lors de la modération</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="productModerationNotes" checked={settings.productModerationNotes} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                  </div>
                </div>
                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Avis clients</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Activer les avis</p><p className="text-sm text-stone-500">Permettre aux clients de laisser des avis</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableReviews" checked={settings.enableReviews} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    {settings.enableReviews && (
                      <>
                        <div className="flex items-center justify-between">
                          <div><p className="font-medium">Publication automatique</p><p className="text-sm text-stone-500">Publier les avis sans modération</p></div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input name="autoPublishReviews" checked={settings.autoPublishReviews} onChange={handleChange} type="checkbox" className="sr-only peer" />
                            <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                          </label>
                        </div>
                        <div>
                          <label className="block text-sm text-stone-500 mb-1">Longueur max (caractères)</label>
                          <input name="maxReviewLength" value={settings.maxReviewLength} onChange={handleChange} type="number" min="50" max="2000" step="50" className="w-48 px-4 py-2 border border-stone-200 rounded-lg" />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Onglet Réseaux sociaux */}
            {activeTab === 'social' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Facebook</label>
                  <input name="socialFacebook" value={settings.socialFacebook} onChange={handleChange} placeholder="https://facebook.com/votrepage" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Instagram</label>
                  <input name="socialInstagram" value={settings.socialInstagram} onChange={handleChange} placeholder="https://instagram.com/votrecompte" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Twitter / X</label>
                  <input name="socialTwitter" value={settings.socialTwitter} onChange={handleChange} placeholder="https://twitter.com/votrecompte" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-stone-500 mb-1">YouTube</label>
                  <input name="socialYoutube" value={settings.socialYoutube} onChange={handleChange} placeholder="https://youtube.com/c/votrechaine" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                </div>
                <div className="pt-6 border-t">
                  <div className="flex items-center justify-between">
                    <div><p className="font-medium">Activer la newsletter</p><p className="text-sm text-stone-500">Permettre l'inscription à la newsletter</p></div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input name="enableNewsletter" checked={settings.enableNewsletter} onChange={handleChange} type="checkbox" className="sr-only peer" />
                      <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                    </label>
                  </div>
                  {settings.enableNewsletter && (
                    <div className="mt-3">
                      <label className="block text-sm text-stone-500 mb-1">Texte du footer newsletter</label>
                      <input name="newsletterFooterText" value={settings.newsletterFooterText} onChange={handleChange} className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Onglet SEO */}
            {activeTab === 'seo' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Meta description</label>
                  <textarea name="metaDescription" value={settings.metaDescription} onChange={handleChange} rows={3} maxLength="160" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                  <p className="text-xs text-stone-400 mt-1">{settings.metaDescription.length}/160 caractères</p>
                </div>
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Mots-clés</label>
                  <input name="metaKeywords" value={settings.metaKeywords} onChange={handleChange} placeholder="mots-clés, séparés, par, virgules" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Google Analytics ID</label>
                  <input name="googleAnalyticsId" value={settings.googleAnalyticsId} onChange={handleChange} placeholder="G-XXXXXXXXXX" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                </div>
              </div>
            )}

            {/* Onglet Email (SMTP) */}
            {activeTab === 'email' && (
              <div className="space-y-4">
                <h2 className="font-headline text-lg text-primary mb-4">Configuration SMTP (Email)</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-stone-500 mb-1">Serveur SMTP</label>
                    <input name="smtpHost" value={settings.smtpHost} onChange={handleChange} placeholder="smtp.gmail.com" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm text-stone-500 mb-1">Port</label>
                    <input name="smtpPort" value={settings.smtpPort} onChange={handleChange} type="number" min="1" max="65535" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm text-stone-500 mb-1">Nom d'utilisateur</label>
                    <input name="smtpUser" value={settings.smtpUser} onChange={handleChange} placeholder="utilisateur@example.com" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm text-stone-500 mb-1">Mot de passe</label>
                    <input name="smtpPass" value={settings.smtpPass} onChange={handleChange} type="password" placeholder="••••••••" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm text-stone-500 mb-1">Email d'expédition</label>
                    <input name="smtpFromEmail" value={settings.smtpFromEmail} onChange={handleChange} placeholder="noreply@velvetworkshop.com" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm text-stone-500 mb-1">Nom d'expédition</label>
                    <input name="smtpFromName" value={settings.smtpFromName} onChange={handleChange} placeholder="Velvet Workshop" className="w-full px-4 py-2 border border-stone-200 rounded-lg" />
                  </div>
                </div>
                <div className="flex gap-4 mt-2">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name="enableSSL" checked={settings.enableSSL} onChange={handleChange} className="rounded border-stone-300" />
                    <span className="text-sm">Utiliser SSL</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name="enableTLS" checked={settings.enableTLS} onChange={handleChange} className="rounded border-stone-300" />
                    <span className="text-sm">Utiliser TLS</span>
                  </label>
                </div>
                <p className="text-xs text-stone-400">Configurez les paramètres SMTP pour l'envoi des emails (notifications, newsletters, etc.)</p>
              </div>
            )}

            {/* Onglet Avancé */}
            {activeTab === 'advanced' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-headline text-lg text-primary mb-4">Notifications</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Notifications push</p><p className="text-sm text-stone-500">Activer les notifications sur le site</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableNotifications" checked={settings.enableNotifications} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Alertes email</p><p className="text-sm text-stone-500">Recevoir des alertes par email</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableEmailAlerts" checked={settings.enableEmailAlerts} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Alertes SMS</p><p className="text-sm text-stone-500">Recevoir des alertes par SMS</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableSMSAlerts" checked={settings.enableSMSAlerts} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Cache & Performance</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium">Activer le cache</p><p className="text-sm text-stone-500">Améliorer les performances du site</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input name="enableCache" checked={settings.enableCache} onChange={handleChange} type="checkbox" className="sr-only peer" />
                        <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                      </label>
                    </div>
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Durée du cache (secondes)</label>
                      <input name="cacheDuration" value={settings.cacheDuration} onChange={handleChange} type="number" step="60" className="w-48 px-4 py-2 border border-stone-200 rounded-lg" />
                    </div>
                    <button onClick={handleClearCache} className="px-4 py-2 bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200 transition">Vider le cache</button>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Sauvegardes</h2>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm text-stone-500 mb-1">Fréquence des sauvegardes</label>
                      <select name="backupFrequency" value={settings.backupFrequency} onChange={handleChange} className="w-48 px-4 py-2 border border-stone-200 rounded-lg">
                        <option value="daily">Quotidienne</option>
                        <option value="weekly">Hebdomadaire</option>
                        <option value="monthly">Mensuelle</option>
                      </select>
                    </div>
                    {backupStatus && (
                      <div className="p-3 bg-stone-50 rounded-lg">
                        <p className="text-sm"><span className="font-medium">Dernière sauvegarde:</span> {backupStatus.lastBackup ? new Date(backupStatus.lastBackup).toLocaleString() : 'Jamais'}</p>
                        <p className="text-sm mt-1"><span className="font-medium">Taille:</span> {backupStatus.size || 'N/A'}</p>
                      </div>
                    )}
                    <button onClick={handleCreateBackup} className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-stone-700 transition">Créer une sauvegarde manuelle</button>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Mode maintenance</h2>
                  <div className="flex items-center justify-between p-4 bg-amber-50 rounded-lg">
                    <div>
                      <p className="font-medium">Activer le mode maintenance</p>
                      <p className="text-sm text-stone-500">Restreindre l'accès au site pendant la maintenance</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input name="maintenanceMode" checked={settings.maintenanceMode} onChange={handleChange} type="checkbox" className="sr-only peer" />
                      <div className="w-11 h-6 bg-stone-300 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                    </label>
                  </div>
                </div>

                <div className="pt-6 border-t">
                  <h2 className="font-headline text-lg text-primary mb-4">Logs</h2>
                  <div>
                    <label className="block text-sm text-stone-500 mb-1">Niveau de log</label>
                    <select name="logLevel" value={settings.logLevel} onChange={handleChange} className="w-48 px-4 py-2 border border-stone-200 rounded-lg">
                      <option value="debug">Debug</option>
                      <option value="info">Info</option>
                      <option value="warn">Warning</option>
                      <option value="error">Error</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-6 border-t flex justify-end gap-3">
              <button onClick={handleReset} disabled={saving} className="px-6 py-2 border border-red-300 text-red-600 rounded-xl font-medium hover:bg-red-50 transition disabled:opacity-50">
                Réinitialiser
              </button>
              <button onClick={handleSave} disabled={saving} className="px-8 py-3 bg-primary text-white rounded-xl font-bold hover:bg-stone-700 transition disabled:opacity-50 flex items-center gap-2">
                {saving ? (
                  <>
                    <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
                    Sauvegarde...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-base">save</span>
                    Sauvegarder
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}