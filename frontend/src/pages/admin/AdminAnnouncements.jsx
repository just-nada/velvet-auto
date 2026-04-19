import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminAnnouncements() {
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [showProductSearch, setShowProductSearch] = useState(false);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    type: 'info',
    isActive: true,
    productId: null,
    productName: ''
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchAnnouncements();
    fetchProducts();
  }, [navigate]);

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/announcements');
      setAnnouncements(response.data);
    } catch (error) {
      console.error('Erreur chargement annonces:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await api.get('/admin/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Erreur chargement produits:', error);
    }
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      alert('Le titre est requis');
      return;
    }
    if (!formData.content.trim()) {
      alert('Le contenu est requis');
      return;
    }
    
    try {
      const dataToSend = {
        title: formData.title,
        content: formData.content,
        type: formData.type,
        isActive: formData.isActive,
        productId: formData.productId || null,
        productName: formData.productName || ''
      };
      
      if (editingAnnouncement) {
        await api.put(`/admin/announcements/${editingAnnouncement._id}`, dataToSend);
        alert('Annonce modifiée avec succès !');
      } else {
        await api.post('/admin/announcements', dataToSend);
        alert('Annonce créée avec succès !');
      }
      setShowForm(false);
      setEditingAnnouncement(null);
      setSelectedProduct(null);
      setFormData({ title: '', content: '', type: 'info', isActive: true, productId: null, productName: '' });
      fetchAnnouncements();
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert('Erreur lors de la sauvegarde: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Supprimer cette annonce ?')) {
      try {
        await api.delete(`/admin/announcements/${id}`);
        fetchAnnouncements();
        alert('Annonce supprimée');
      } catch (error) {
        console.error('Erreur suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  };

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      await api.put(`/admin/announcements/${id}/toggle`, { isActive: !currentStatus });
      fetchAnnouncements();
    } catch (error) {
      console.error('Erreur changement statut:', error);
      alert('Erreur lors du changement de statut');
    }
  };

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    setFormData({
      ...formData,
      productId: product._id,
      productName: product.name,
      title: `✨ Nouveauté: ${product.name}`,
      content: `Découvrez notre offre spéciale sur ${product.name} ! Prix: ${product.price}€${product.comparePrice ? ` (au lieu de ${product.comparePrice}€)` : ''}. Ne manquez pas cette opportunité !`
    });
    setShowProductSearch(false);
    setProductSearchTerm('');
  };

  const filteredProducts = products.filter(product =>
    product.name?.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
    (product.brand && product.brand.toLowerCase().includes(productSearchTerm.toLowerCase()))
  ).slice(0, 10);

  const getTypeConfig = (type) => {
    const configs = {
      info: {
        icon: 'info',
        gradient: 'from-sky-500 to-blue-600',
        bgImage: 'https://images.unsplash.com/photo-1581091226033-d5c48150dbaa?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-sky-50',
        borderColor: 'border-sky-200',
        textColor: 'text-sky-700',
        label: 'Information',
        description: '📘 Pour les annonces générales et informatives'
      },
      warning: {
        icon: 'warning',
        gradient: 'from-amber-500 to-orange-600',
        bgImage: 'https://images.unsplash.com/photo-1581092335871-4d6a4f2f8d8a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-amber-50',
        borderColor: 'border-amber-200',
        textColor: 'text-amber-700',
        label: 'Attention',
        description: '⚠️ Pour avertir les utilisateurs d\'un problème'
      },
      success: {
        icon: 'check_circle',
        gradient: 'from-emerald-500 to-teal-600',
        bgImage: 'https://images.unsplash.com/photo-1581092160607-ee2c8e1c6e5a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-emerald-50',
        borderColor: 'border-emerald-200',
        textColor: 'text-emerald-700',
        label: 'Succès / Nouveauté',
        description: '✅ Pour annoncer une nouvelle fonctionnalité ou un succès'
      },
      error: {
        icon: 'error',
        gradient: 'from-red-500 to-rose-600',
        bgImage: 'https://images.unsplash.com/photo-1581092335871-4d6a4f2f8d8a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-red-50',
        borderColor: 'border-red-200',
        textColor: 'text-red-700',
        label: 'Urgent / Critique',
        description: '🔴 Pour les problèmes urgents nécessitant une action immédiate'
      },
      promotion: {
        icon: 'local_offer',
        gradient: 'from-purple-500 to-violet-600',
        bgImage: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-purple-50',
        borderColor: 'border-purple-200',
        textColor: 'text-purple-700',
        label: 'Promotion',
        description: '🏷️ Pour les offres spéciales et réductions'
      },
      event: {
        icon: 'event',
        gradient: 'from-rose-500 to-pink-600',
        bgImage: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-rose-50',
        borderColor: 'border-rose-200',
        textColor: 'text-rose-700',
        label: 'Événement',
        description: '📅 Pour les événements à venir (salons, lives, etc.)'
      },
      product: {
        icon: 'inventory_2',
        gradient: 'from-indigo-500 to-blue-600',
        bgImage: 'https://images.unsplash.com/photo-1581092160607-ee2c8e1c6e5a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-indigo-50',
        borderColor: 'border-indigo-200',
        textColor: 'text-indigo-700',
        label: 'Nouveau produit',
        description: '🛍️ Pour présenter un nouveau produit en vedette'
      }
    };
    return configs[type] || configs.info;
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6 md:p-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Annonces</h1>
            <p className="text-sm text-stone-500 mt-1">Gérez les annonces visibles sur toute la plateforme</p>
          </div>
          <button
            onClick={() => {
              setEditingAnnouncement(null);
              setSelectedProduct(null);
              setFormData({ title: '', content: '', type: 'info', isActive: true, productId: null, productName: '' });
              setShowForm(true);
            }}
            className="bg-gradient-to-r from-primary to-primary/80 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:from-primary/90 hover:to-primary transition-all duration-300 flex items-center gap-2 shadow-md"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Nouvelle annonce
          </button>
        </div>

        {/* Légende des types */}
        <div className="mb-6 p-4 bg-stone-50 rounded-xl">
          <p className="text-xs text-stone-500 mb-2">📌 Types d'annonces :</p>
          <div className="flex flex-wrap gap-3">
            <span className="text-xs text-sky-600">📘 Information</span>
            <span className="text-xs text-amber-600">⚠️ Attention</span>
            <span className="text-xs text-emerald-600">✅ Succès/Nouveauté</span>
            <span className="text-xs text-red-600">🔴 Urgent</span>
            <span className="text-xs text-purple-600">🏷️ Promotion</span>
            <span className="text-xs text-rose-600">📅 Événement</span>
            <span className="text-xs text-indigo-600">🛍️ Nouveau produit</span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Total annonces</p>
            <p className="text-3xl font-bold text-primary mt-1">{announcements.length}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Actives</p>
            <p className="text-3xl font-bold text-green-600 mt-1">{announcements.filter(a => a.isActive).length}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Inactives</p>
            <p className="text-3xl font-bold text-stone-500 mt-1">{announcements.filter(a => !a.isActive).length}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-100">
            <p className="text-xs text-stone-400 uppercase tracking-wider">Ce mois</p>
            <p className="text-3xl font-bold text-primary mt-1">
              {announcements.filter(a => {
                const date = new Date(a.createdAt);
                const now = new Date();
                return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
              }).length}
            </p>
          </div>
        </div>

        {/* Formulaire Modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowForm(false)}>
            <div className="bg-white rounded-2xl max-w-lg w-full mx-4 p-6 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <h2 className="font-headline text-xl text-primary">
                  {editingAnnouncement ? 'Modifier l\'annonce' : 'Nouvelle annonce'}
                </h2>
                <button onClick={() => setShowForm(false)} className="text-stone-400 hover:text-stone-600">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Titre</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                    className="w-full px-4 py-2 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/40 outline-none"
                    required
                    placeholder="Titre de l'annonce"
                  />
                </div>
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Contenu</label>
                  <textarea
                    value={formData.content}
                    onChange={(e) => setFormData({...formData, content: e.target.value})}
                    rows={4}
                    className="w-full px-4 py-2 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/40 outline-none"
                    required
                    placeholder="Description détaillée..."
                  />
                </div>
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Type d'annonce</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({...formData, type: e.target.value})}
                    className="w-full px-4 py-2 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/40 outline-none"
                  >
                    <option value="info">📘 Information</option>
                    <option value="warning">⚠️ Attention</option>
                    <option value="success">✅ Succès / Nouveauté</option>
                    <option value="error">🔴 Urgent</option>
                    <option value="promotion">🏷️ Promotion</option>
                    <option value="event">📅 Événement</option>
                    <option value="product">🛍️ Nouveau produit</option>
                  </select>
                  <p className="text-xs text-stone-400 mt-1">{getTypeConfig(formData.type).description}</p>
                </div>

                {/* Section produit associé */}
                <div className="border-t border-stone-100 pt-4">
                  <label className="block text-sm text-stone-500 mb-2">Produit associé (optionnel)</label>
                  {selectedProduct ? (
                    <div className="flex items-center justify-between p-3 bg-indigo-50 rounded-xl border border-indigo-200">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-indigo-100 overflow-hidden">
                          {selectedProduct.images?.[0] && (
                            <img src={getImageUrl(selectedProduct.images[0])} alt={selectedProduct.name} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-indigo-700">{selectedProduct.name}</p>
                          <p className="text-xs text-indigo-500">{selectedProduct.price}€</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProduct(null);
                          setFormData({...formData, productId: null, productName: ''});
                        }}
                        className="p-1 rounded-full bg-red-100 text-red-600 hover:bg-red-200"
                      >
                        <span className="material-symbols-outlined text-sm">close</span>
                      </button>
                    </div>
                  ) : (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowProductSearch(!showProductSearch)}
                        className="w-full py-2 border border-dashed border-stone-300 rounded-xl text-stone-500 hover:border-primary hover:text-primary transition flex items-center justify-center gap-2"
                      >
                        <span className="material-symbols-outlined text-base">search</span>
                        Rechercher un produit
                      </button>
                      {showProductSearch && (
                        <div className="mt-3 p-3 bg-stone-50 rounded-xl">
                          <input
                            type="text"
                            placeholder="Rechercher par nom ou marque..."
                            value={productSearchTerm}
                            onChange={(e) => setProductSearchTerm(e.target.value)}
                            className="w-full px-3 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none text-sm"
                            autoFocus
                          />
                          <div className="mt-2 max-h-48 overflow-y-auto space-y-1">
                            {filteredProducts.map(product => (
                              <button
                                key={product._id}
                                type="button"
                                onClick={() => handleSelectProduct(product)}
                                className="w-full p-2 text-left hover:bg-white rounded-lg transition flex items-center gap-3"
                              >
                                <div className="w-8 h-8 rounded bg-stone-100 overflow-hidden">
                                  {product.images?.[0] && (
                                    <img src={getImageUrl(product.images[0])} alt={product.name} className="w-full h-full object-cover" />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <p className="text-sm font-medium">{product.name}</p>
                                  <p className="text-xs text-stone-500">{product.price}€</p>
                                </div>
                              </button>
                            ))}
                            {filteredProducts.length === 0 && productSearchTerm && (
                              <p className="text-center text-sm text-stone-400 py-2">Aucun produit trouvé</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({...formData, isActive: e.target.checked})}
                    className="w-4 h-4 rounded border-stone-300 text-primary focus:ring-primary"
                  />
                  <label className="text-sm">Publier immédiatement (active)</label>
                </div>
                <div className="flex gap-3 pt-4">
                  <button type="submit" className="flex-1 bg-gradient-to-r from-primary to-primary/80 text-white py-2.5 rounded-xl font-medium hover:from-primary/90 hover:to-primary transition-all duration-300">
                    {editingAnnouncement ? 'Mettre à jour' : 'Publier'}
                  </button>
                  <button type="button" onClick={() => setShowForm(false)} className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition">
                    Annuler
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Liste des annonces avec effets visuels améliorés */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {announcements.map(announcement => {
            const typeConfig = getTypeConfig(announcement.type);
            const isExpanded = expandedId === announcement._id;
            const hasProduct = announcement.productId || announcement.productName;
            
            return (
              <div 
                key={announcement._id} 
                className={`group bg-white rounded-2xl border overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer relative ${
                  !announcement.isActive ? 'opacity-60' : ''
                } ${typeConfig.borderColor}`}
                onClick={() => toggleExpand(announcement._id)}
              >
                {/* Background image avec overlay */}
                <div 
                  className="absolute inset-0 bg-cover bg-center opacity-15" 
                  style={{ backgroundImage: `url(${typeConfig.bgImage})` }}
                />
                <div className="absolute inset-0 bg-gradient-to-br from-black/10 to-transparent" />
                
                {/* En-tête avec dégradé */}
                <div className={`relative p-5 bg-gradient-to-r ${typeConfig.gradient} text-white`}>
                  <div className="absolute top-0 right-0 w-32 h-32 opacity-10">
                    <span className="material-symbols-outlined text-8xl">{typeConfig.icon}</span>
                  </div>
                  <div className="relative z-10">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                          <span className="material-symbols-outlined text-base">{typeConfig.icon}</span>
                        </div>
                        <span className="text-xs font-bold uppercase tracking-wider">{typeConfig.label}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleStatus(announcement._id, announcement.isActive);
                          }}
                          className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition backdrop-blur-sm"
                          title={announcement.isActive ? 'Désactiver' : 'Activer'}
                        >
                          <span className="material-symbols-outlined text-sm">
                            {announcement.isActive ? 'visibility' : 'visibility_off'}
                          </span>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingAnnouncement(announcement);
                            setSelectedProduct(announcement.productId ? {_id: announcement.productId, name: announcement.productName} : null);
                            setFormData({
                              title: announcement.title,
                              content: announcement.content,
                              type: announcement.type,
                              isActive: announcement.isActive,
                              productId: announcement.productId || null,
                              productName: announcement.productName || ''
                            });
                            setShowForm(true);
                          }}
                          className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition backdrop-blur-sm"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(announcement._id);
                          }}
                          className="p-1.5 rounded-full bg-white/20 hover:bg-red-500/50 transition backdrop-blur-sm"
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                        </button>
                      </div>
                    </div>
                    <h3 className="font-headline text-xl mt-3 line-clamp-2">{announcement.title}</h3>
                    {hasProduct && (
                      <div className="mt-2 flex items-center gap-1 text-xs bg-white/20 rounded-full px-2 py-0.5 w-fit backdrop-blur-sm">
                        <span className="material-symbols-outlined text-xs">inventory_2</span>
                        <span className="truncate max-w-[150px]">{announcement.productName}</span>
                      </div>
                    )}
                    <p className="text-xs opacity-80 mt-2 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">schedule</span>
                      {new Date(announcement.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                  </div>
                </div>
                
                {/* Contenu expansible avec animation */}
                <div className={`relative transition-all duration-500 ease-out overflow-hidden ${isExpanded ? 'max-h-80' : 'max-h-0'}`}>
                  <div className={`p-5 ${typeConfig.lightBg} border-t ${typeConfig.borderColor}`}>
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-md`}>
                        <span className={`material-symbols-outlined text-lg ${typeConfig.textColor}`}>{typeConfig.icon}</span>
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm ${typeConfig.textColor} leading-relaxed`}>
                          {announcement.content}
                        </p>
                        {hasProduct && (
                          <div className="mt-4 flex items-center gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const product = products.find(p => p._id === announcement.productId);
                                if (product) {
                                  // Naviguer vers le produit dans la vue admin
                                  navigate(`/admin/products?product=${announcement.productId}`);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200 text-primary border border-primary/20"
                            >
                              <span className="material-symbols-outlined text-sm">open_in_new</span>
                              Voir le produit
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Indicateur de clic avec animation */}
                <div className="relative px-5 pb-4 flex justify-center">
                  <div className={`w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center transition-all duration-300 ${isExpanded ? 'bg-primary/10' : 'group-hover:bg-stone-200'}`}>
                    <span className={`material-symbols-outlined text-stone-400 text-base transition-all duration-300 ${isExpanded ? 'rotate-180 text-primary' : ''}`}>
                      expand_more
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {announcements.length === 0 && (
            <div className="col-span-full text-center py-20 bg-gradient-to-br from-stone-50 to-white rounded-2xl border border-stone-100">
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-4xl text-primary">campaign</span>
              </div>
              <p className="text-stone-500 mt-2">Aucune annonce pour le moment</p>
              <button
                onClick={() => {
                  setEditingAnnouncement(null);
                  setSelectedProduct(null);
                  setFormData({ title: '', content: '', type: 'info', isActive: true, productId: null, productName: '' });
                  setShowForm(true);
                }}
                className="mt-4 text-primary hover:underline text-sm flex items-center gap-1 mx-auto"
              >
                <span className="material-symbols-outlined text-sm">add</span>
                Créer la première annonce
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}