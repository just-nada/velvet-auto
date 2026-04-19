import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminProducts() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [viewMode, setViewMode] = useState('admin');
  const [isTransitioning, setIsTransitioning] = useState(false);
  
  // États pour les annonces
  const [activeAnnouncements, setActiveAnnouncements] = useState([]);
  const [expandedAnnouncementId, setExpandedAnnouncementId] = useState(null);
  
  // États pour le modal produit
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    setUser(userData);
    
    if (!token || userData.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchProducts();
    fetchCategories();
    fetchActiveAnnouncements();
  }, [navigate]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Erreur chargement produits:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories/all');
      setCategories(response.data);
    } catch (error) {
      console.error('Erreur chargement catégories:', error);
    }
  };

  const fetchActiveAnnouncements = async () => {
    try {
      const response = await api.get('/announcements/active');
      setActiveAnnouncements(response.data);
    } catch (error) {
      console.error('Erreur chargement annonces actives:', error);
    }
  };

  const fetchRelatedProducts = async (categoryId, currentProductId) => {
    try {
      const response = await api.get(`/products?category=${categoryId}&limit=5`);
      setRelatedProducts(response.data.products.filter(p => p._id !== currentProductId).slice(0, 4));
    } catch (error) {
      console.error('Erreur chargement produits similaires:', error);
    }
  };

  const handleDelete = async (productId) => {
    if (window.confirm('⚠️ Supprimer définitivement ce produit ? Cette action est irréversible.')) {
      try {
        await api.delete(`/admin/products/${productId}/permanent`);
        fetchProducts();
      } catch (error) {
        console.error('Erreur suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  };

  const handleFeature = async (productId, featured) => {
    try {
      await api.put(`/admin/products/${productId}/feature`, { featured });
      fetchProducts();
    } catch (error) {
      console.error('Erreur mise en avant:', error);
      alert('Erreur lors de la mise en avant');
    }
  };

  const handleAddToCart = async () => {
    if (!user || user.role === 'admin') {
      alert('⚠️ Mode aperçu - L\'administrateur ne peut pas acheter de produits');
      return;
    }
    
    setAddingToCart(true);
    try {
      await api.post('/cart/add', {
        productId: selectedProduct._id,
        quantity: quantity
      });
      alert('✅ Produit ajouté au panier !');
    } catch (error) {
      console.error('Erreur ajout panier:', error);
      alert('Erreur lors de l\'ajout au panier');
    } finally {
      setAddingToCart(false);
    }
  };

  const openProductModal = async (product) => {
    setSelectedProduct(product);
    setSelectedImageIndex(0);
    setQuantity(1);
    setShowProductModal(true);
    
    const categoryId = typeof product.category === 'object' ? product.category?._id : product.category;
    if (categoryId) {
      await fetchRelatedProducts(categoryId, product._id);
    }
  };

  const closeProductModal = () => {
    setShowProductModal(false);
    setSelectedProduct(null);
    setRelatedProducts([]);
  };

  const toggleAnnouncement = (id) => {
    setExpandedAnnouncementId(expandedAnnouncementId === id ? null : id);
  };

  const getAnnouncementConfig = (type) => {
    const configs = {
      info: {
        icon: 'info',
        gradient: 'from-sky-500 to-blue-600',
        bgImage: 'https://images.unsplash.com/photo-1581091226033-d5c48150dbaa?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-sky-50',
        borderColor: 'border-sky-200',
        textColor: 'text-sky-700',
        label: 'Information'
      },
      warning: {
        icon: 'warning',
        gradient: 'from-amber-500 to-orange-600',
        bgImage: 'https://images.unsplash.com/photo-1581092335871-4d6a4f2f8d8a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-amber-50',
        borderColor: 'border-amber-200',
        textColor: 'text-amber-700',
        label: 'Attention'
      },
      success: {
        icon: 'check_circle',
        gradient: 'from-emerald-500 to-teal-600',
        bgImage: 'https://images.unsplash.com/photo-1581092160607-ee2c8e1c6e5a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-emerald-50',
        borderColor: 'border-emerald-200',
        textColor: 'text-emerald-700',
        label: 'Succès'
      },
      error: {
        icon: 'error',
        gradient: 'from-red-500 to-rose-600',
        bgImage: 'https://images.unsplash.com/photo-1581092335871-4d6a4f2f8d8a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-red-50',
        borderColor: 'border-red-200',
        textColor: 'text-red-700',
        label: 'Urgent'
      },
      promotion: {
        icon: 'local_offer',
        gradient: 'from-purple-500 to-violet-600',
        bgImage: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-purple-50',
        borderColor: 'border-purple-200',
        textColor: 'text-purple-700',
        label: 'Promotion'
      },
      event: {
        icon: 'event',
        gradient: 'from-rose-500 to-pink-600',
        bgImage: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-rose-50',
        borderColor: 'border-rose-200',
        textColor: 'text-rose-700',
        label: 'Événement'
      },
      product: {
        icon: 'inventory_2',
        gradient: 'from-indigo-500 to-blue-600',
        bgImage: 'https://images.unsplash.com/photo-1581092160607-ee2c8e1c6e5a?auto=format&fit=crop&w=800&q=80',
        lightBg: 'bg-indigo-50',
        borderColor: 'border-indigo-200',
        textColor: 'text-indigo-700',
        label: 'Nouveau produit'
      }
    };
    return configs[type] || configs.info;
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'https://placehold.co/400x400/eee/ccc?text=No+Image';
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
  };

  const getCategoryImageUrl = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/categories/${imagePath}`;
  };

  const getProductTypeLabel = (type) => {
    switch(type) {
      case 'official': return 'Produit officiel';
      case 'seller': return 'Produit vendeur';
      default: return 'Produit standard';
    }
  };

  const getProductTypeColor = (type) => {
    switch(type) {
      case 'official': return 'bg-blue-100 text-blue-700';
      case 'seller': return 'bg-purple-100 text-purple-700';
      default: return 'bg-stone-100 text-stone-700';
    }
  };

  const getFilteredCategories = () => {
    if (!categorySearch) return categories;
    const searchLower = categorySearch.toLowerCase();
    return categories.filter(cat => 
      cat.name.toLowerCase().includes(searchLower)
    );
  };

  const getSelectedCategoryName = () => {
    if (categoryFilter === 'all') return 'Toutes les catégories';
    const cat = categories.find(c => c._id === categoryFilter);
    return cat ? cat.name : 'Toutes les catégories';
  };

  const getOrganizedCategories = () => {
    const filtered = getFilteredCategories();
    const parents = filtered.filter(cat => !cat.parentCategory);
    const children = filtered.filter(cat => cat.parentCategory);
    return { parents, children };
  };

  const { parents: filteredParents, children: filteredChildren } = getOrganizedCategories();

  const filteredProducts = products.filter(product => {
    const matchesSearch = !searchTerm || 
      product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.sellerName?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesPriceMin = !priceMin || product.price >= parseFloat(priceMin);
    const matchesPriceMax = !priceMax || product.price <= parseFloat(priceMax);
    
    const productCategory = typeof product.category === 'object' ? product.category?._id : product.category;
    const matchesCategory = categoryFilter === 'all' || productCategory === categoryFilter;
    
    return matchesSearch && matchesPriceMin && matchesPriceMax && matchesCategory;
  });

  const handleViewChange = (newView) => {
    if (newView === viewMode) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setViewMode(newView);
      setTimeout(() => setIsTransitioning(false), 300);
    }, 200);
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement du catalogue...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6">
        {/* Header avec toggle button */}
        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Gestion du catalogue</h1>
            <p className="text-sm text-stone-500 mt-1">
              {viewMode === 'admin' && '👑 Vue administrateur - Gestion complète'}
              {viewMode === 'seller' && '🏪 Vue vendeur - Visualisation de votre catalogue'}
              {viewMode === 'client' && '🛒 Vue client - Découvrez les produits'}
            </p>
          </div>
          
          <div className="flex bg-stone-100 rounded-lg p-1 relative overflow-hidden">
            <div 
              className={`absolute top-1 bottom-1 w-[calc(33.33%-4px)] bg-white rounded-md shadow-sm transition-all duration-300 ease-out ${
                viewMode === 'admin' ? 'left-1' : viewMode === 'seller' ? 'left-[calc(33.33%+2px)]' : 'left-[calc(66.66%+2px)]'
              }`}
              style={{ width: 'calc(33.33% - 4px)' }}
            />
            <button
              onClick={() => handleViewChange('admin')}
              className={`relative z-10 px-4 py-2 rounded-md text-sm font-medium transition flex items-center gap-2 ${
                viewMode === 'admin' ? 'text-primary' : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <span className="material-symbols-outlined text-base">admin_panel_settings</span>
              Admin
            </button>
            <button
              onClick={() => handleViewChange('seller')}
              className={`relative z-10 px-4 py-2 rounded-md text-sm font-medium transition flex items-center gap-2 ${
                viewMode === 'seller' ? 'text-primary' : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <span className="material-symbols-outlined text-base">storefront</span>
              Vendeur
            </button>
            <button
              onClick={() => handleViewChange('client')}
              className={`relative z-10 px-4 py-2 rounded-md text-sm font-medium transition flex items-center gap-2 ${
                viewMode === 'client' ? 'text-primary' : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <span className="material-symbols-outlined text-base">shopping_bag</span>
              Client
            </button>
          </div>
        </div>

        {/* Filtres avancés */}
        <div className="bg-white rounded-xl p-5 mb-6 shadow-sm border border-stone-100">
          <div className="flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-primary text-lg">filter_alt</span>
            <h3 className="text-sm font-medium text-stone-700">Filtres de recherche</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Nom ou vendeur..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              />
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">search</span>
            </div>
            
            <div className="relative">
              <input
                type="number"
                placeholder="Prix min (€)"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              />
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">euro</span>
            </div>
            
            <div className="relative">
              <input
                type="number"
                placeholder="Prix max (€)"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              />
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">euro</span>
            </div>
            
            <div className="relative">
              <div className="relative">
                <div 
                  className="w-full pl-10 pr-8 py-2 border border-stone-200 rounded-lg cursor-pointer bg-white flex items-center gap-2"
                  onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                >
                  {categoryFilter !== 'all' && (() => {
                    const selectedCat = categories.find(c => c._id === categoryFilter);
                    const catImage = getCategoryImageUrl(selectedCat?.image);
                    return catImage ? (
                      <img src={catImage} alt="" className="w-5 h-5 rounded-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-stone-400 text-base">category</span>
                    );
                  })()}
                  <span className="flex-1 truncate text-sm">{getSelectedCategoryName()}</span>
                  <span className="material-symbols-outlined text-stone-400 text-base">expand_more</span>
                </div>
                {showCategoryDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-stone-200 rounded-lg shadow-lg z-20 max-h-80 overflow-hidden">
                    <div className="sticky top-0 bg-white p-2 border-b z-10">
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Rechercher une catégorie..."
                          value={categorySearch}
                          onChange={(e) => setCategorySearch(e.target.value)}
                          className="w-full pl-8 pr-2 py-1.5 text-sm border border-stone-200 rounded-md focus:ring-1 focus:ring-primary/40 outline-none"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <span className="material-symbols-outlined absolute left-2 top-1/2 -translate-y-1/2 text-stone-400 text-sm">search</span>
                      </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto">
                      <div
                        className="px-3 py-2 hover:bg-stone-50 cursor-pointer text-sm flex items-center gap-2"
                        onClick={() => {
                          setCategoryFilter('all');
                          setShowCategoryDropdown(false);
                          setCategorySearch('');
                        }}
                      >
                        <span className="material-symbols-outlined text-stone-400 text-base">all_inbox</span>
                        Toutes les catégories
                      </div>
                      {filteredParents.map(parent => (
                        <div key={parent._id}>
                          <div
                            className="px-3 py-2 hover:bg-stone-50 cursor-pointer text-sm flex items-center gap-2 font-medium"
                            onClick={() => {
                              setCategoryFilter(parent._id);
                              setShowCategoryDropdown(false);
                              setCategorySearch('');
                            }}
                          >
                            {getCategoryImageUrl(parent.image) ? (
                              <img src={getCategoryImageUrl(parent.image)} alt="" className="w-5 h-5 rounded-full object-cover" />
                            ) : (
                              <span className="material-symbols-outlined text-stone-400 text-base">folder</span>
                            )}
                            {parent.name}
                          </div>
                          {filteredChildren
                            .filter(child => {
                              const parentId = child.parentCategory?._id || child.parentCategory;
                              return parentId && parentId.toString() === parent._id.toString();
                            })
                            .map(child => (
                              <div
                                key={child._id}
                                className="px-3 py-2 pl-8 hover:bg-stone-50 cursor-pointer text-sm flex items-center gap-2"
                                onClick={() => {
                                  setCategoryFilter(child._id);
                                  setShowCategoryDropdown(false);
                                  setCategorySearch('');
                                }}
                              >
                                {getCategoryImageUrl(child.image) ? (
                                  <img src={getCategoryImageUrl(child.image)} alt="" className="w-5 h-5 rounded-full object-cover" />
                                ) : (
                                  <span className="material-symbols-outlined text-stone-400 text-base">subdirectory_arrow_right</span>
                                )}
                                {child.name}
                              </div>
                            ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {(searchTerm || priceMin || priceMax || categoryFilter !== 'all') && (
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => {
                  setSearchTerm('');
                  setPriceMin('');
                  setPriceMax('');
                  setCategoryFilter('all');
                  setCategorySearch('');
                }}
                className="text-sm text-primary hover:underline flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">refresh</span>
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>

        <div className="mb-4 flex justify-between items-center">
          <p className="text-sm text-stone-500">
            {filteredProducts.length} produit(s) trouvé(s)
          </p>
        </div>

        <div className={`transition-all duration-300 ease-out ${isTransitioning ? 'opacity-0 transform -translate-y-2' : 'opacity-100 transform translate-y-0'}`}>
          {viewMode === 'admin' ? (
            <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-stone-50 border-b">
                    <tr className="text-left text-xs uppercase tracking-wider text-stone-500">
                      <th className="px-6 py-4">Produit</th>
                      <th className="px-6 py-4">Vendeur</th>
                      <th className="px-6 py-4">Prix</th>
                      <th className="px-6 py-4">Catégorie</th>
                      <th className="px-6 py-4">Type</th>
                      <th className="px-6 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="px-6 py-12 text-center text-stone-500">
                          Aucun produit trouvé
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map(product => (
                        <tr key={product._id} className="hover:bg-stone-50 transition">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-lg bg-stone-100 overflow-hidden flex-shrink-0">
                                <img 
                                  src={getImageUrl(product.images?.[0])} 
                                  alt={product.name} 
                                  className="w-full h-full object-cover"
                                  onError={(e) => { e.target.src = 'https://placehold.co/400x400/eee/ccc?text=No+Image'; }}
                                />
                              </div>
                              <div>
                                <p className="font-medium">{product.name}</p>
                                <p className="text-xs text-stone-400">{product.brand || 'Marque non spécifiée'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm">{product.sellerName || 'Velvet Officiel'}</p>
                            <p className="text-xs text-stone-400">{product.sellerEmail}</p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="font-bold text-primary">{product.price?.toLocaleString()}€</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm bg-stone-100 px-2 py-1 rounded-full">
                              {typeof product.category === 'object' ? product.category?.name : product.category || 'Non catégorisé'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${getProductTypeColor(product.productType)}`}>
                              {getProductTypeLabel(product.productType)}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex gap-2">
                              <button 
                                onClick={() => handleFeature(product._id, !product.featured)} 
                                className={`p-1.5 rounded-lg transition ${
                                  product.featured 
                                    ? 'bg-amber-100 text-amber-600 hover:bg-amber-200' 
                                    : 'bg-stone-100 text-stone-400 hover:bg-amber-100 hover:text-amber-600'
                                }`} 
                                title={product.featured ? "Retirer de la une" : "Mettre à la une"}
                              >
                                <span className="material-symbols-outlined text-sm">star</span>
                              </button>
                              <button 
                                onClick={() => handleDelete(product._id)} 
                                className="p-1.5 bg-red-100 rounded-lg text-red-600 hover:bg-red-200 transition" 
                                title="Supprimer définitivement"
                              >
                                <span className="material-symbols-outlined text-sm">delete_forever</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : viewMode === 'seller' ? (
  <div>
    {/* Bandeau d'annonces pour les vendeurs */}
    {activeAnnouncements.length > 0 && (
      <div className="mb-8 space-y-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="material-symbols-outlined text-primary">campaign</span>
          <h3 className="font-headline text-primary text-lg">Annonces importantes</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeAnnouncements.map(announcement => {
            const config = getAnnouncementConfig(announcement.type);
            const isExpanded = expandedAnnouncementId === announcement._id;
            const hasProduct = announcement.productId || announcement.productName;
            
            return (
              <div 
                key={announcement._id}
                className={`group bg-white rounded-2xl border overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer relative ${config.borderColor}`}
                onClick={() => toggleAnnouncement(announcement._id)}
              >
                {/* Background image */}
                <div 
                  className="absolute inset-0 bg-cover bg-center opacity-10" 
                  style={{ backgroundImage: `url(${config.bgImage})` }}
                />
                <div className="absolute inset-0 bg-gradient-to-br from-black/5 to-transparent" />
                
                {/* En-tête */}
                <div className={`relative p-4 bg-gradient-to-r ${config.gradient} text-white`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                        <span className="material-symbols-outlined text-base">{config.icon}</span>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider">{config.label}</span>
                    </div>
                    <span className="text-xs opacity-80">
                      {new Date(announcement.createdAt).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  <h3 className="font-headline text-lg mt-2 line-clamp-2">{announcement.title}</h3>
                  {hasProduct && (
                    <div className="mt-2 flex items-center gap-1 text-xs bg-white/20 rounded-full px-2 py-0.5 w-fit backdrop-blur-sm">
                      <span className="material-symbols-outlined text-xs">inventory_2</span>
                      <span className="truncate max-w-[150px]">{announcement.productName}</span>
                    </div>
                  )}
                </div>
                
                {/* Contenu expansible */}
                <div className={`relative transition-all duration-500 overflow-hidden ${isExpanded ? 'max-h-60' : 'max-h-0'}`}>
                  <div className={`p-4 ${config.lightBg} border-t ${config.borderColor}`}>
                    <div className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm`}>
                        <span className={`material-symbols-outlined text-sm ${config.textColor}`}>{config.icon}</span>
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm ${config.textColor} leading-relaxed`}>
                          {announcement.content}
                        </p>
                        {hasProduct && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const product = products.find(p => p._id === announcement.productId);
                              if (product) openProductModal(product);
                            }}
                            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <span className="material-symbols-outlined text-xs">open_in_new</span>
                            Découvrir le produit
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Indicateur d'expansion */}
                <div className="relative px-4 pb-3 flex justify-center">
                  <div className={`w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center transition-all duration-300 ${isExpanded ? 'bg-primary/10' : 'group-hover:bg-stone-200'}`}>
                    <span className={`material-symbols-outlined text-stone-400 text-sm transition-transform duration-300 ${isExpanded ? 'rotate-180 text-primary' : ''}`}>
                      expand_more
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    )}

    {/* Grille des produits vendeur */}
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {filteredProducts.length === 0 ? (
        <div className="col-span-full text-center py-16 bg-gradient-to-br from-amber-50/50 to-white rounded-2xl border border-amber-100">
          <span className="material-symbols-outlined text-6xl text-amber-300">storefront</span>
          <p className="text-amber-600 mt-3">Aucun produit dans votre catalogue</p>
        </div>
      ) : (
        filteredProducts.map(product => (
          <div key={product._id} className="group bg-white rounded-2xl shadow-sm border border-amber-100 overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
            <div className="relative h-52 bg-gradient-to-br from-amber-50 to-stone-50 overflow-hidden">
              <img 
                src={getImageUrl(product.images?.[0])} 
                alt={product.name} 
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
              {product.featured && (
                <div className="absolute top-3 right-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                  <span className="material-symbols-outlined text-xs">star</span>
                  À la une
                </div>
              )}
            </div>
            <div className="p-5">
              <div className="flex justify-between items-start">
                <h3 className="font-headline text-lg text-primary line-clamp-1">{product.name}</h3>
                <span className={`text-xs px-2 py-1 rounded-full ${getProductTypeColor(product.productType)}`}>
                  {getProductTypeLabel(product.productType)}
                </span>
              </div>
              <p className="text-stone-500 text-sm line-clamp-2 mt-2">{product.description || 'Aucune description'}</p>
              <div className="mt-4 flex items-center justify-between">
                <div>
                  <p className="text-2xl font-bold text-primary">{product.price}€</p>
                  {product.brand && <p className="text-xs text-stone-400 mt-0.5">{product.brand}</p>}
                </div>
                <div className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full">
                  {product.sellerName || 'Officiel'}
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  </div>
) : (
            // Vue Client avec annonces intégrées
            <div>
              {/* Bandeau d'annonces */}
              {activeAnnouncements.length > 0 && (
                <div className="mb-8 space-y-4">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="material-symbols-outlined text-primary">campaign</span>
                    <h3 className="font-headline text-primary text-lg">Annonces importantes</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {activeAnnouncements.map(announcement => {
                      const config = getAnnouncementConfig(announcement.type);
                      const isExpanded = expandedAnnouncementId === announcement._id;
                      const hasProduct = announcement.productId || announcement.productName;
                      
                      return (
                        <div 
                          key={announcement._id}
                          className={`group bg-white rounded-2xl border overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer relative ${config.borderColor}`}
                          onClick={() => toggleAnnouncement(announcement._id)}
                        >
                          {/* Background image */}
                          <div 
                            className="absolute inset-0 bg-cover bg-center opacity-10" 
                            style={{ backgroundImage: `url(${config.bgImage})` }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-br from-black/5 to-transparent" />
                          
                          {/* En-tête */}
                          <div className={`relative p-4 bg-gradient-to-r ${config.gradient} text-white`}>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                                  <span className="material-symbols-outlined text-base">{config.icon}</span>
                                </div>
                                <span className="text-xs font-bold uppercase tracking-wider">{config.label}</span>
                              </div>
                              <span className="text-xs opacity-80">
                                {new Date(announcement.createdAt).toLocaleDateString('fr-FR')}
                              </span>
                            </div>
                            <h3 className="font-headline text-lg mt-2 line-clamp-2">{announcement.title}</h3>
                            {hasProduct && (
                              <div className="mt-2 flex items-center gap-1 text-xs bg-white/20 rounded-full px-2 py-0.5 w-fit backdrop-blur-sm">
                                <span className="material-symbols-outlined text-xs">inventory_2</span>
                                <span className="truncate max-w-[150px]">{announcement.productName}</span>
                              </div>
                            )}
                          </div>
                          
                          {/* Contenu expansible */}
                          <div className={`relative transition-all duration-500 overflow-hidden ${isExpanded ? 'max-h-60' : 'max-h-0'}`}>
                            <div className={`p-4 ${config.lightBg} border-t ${config.borderColor}`}>
                              <div className="flex items-start gap-3">
                                <div className={`w-8 h-8 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm`}>
                                  <span className={`material-symbols-outlined text-sm ${config.textColor}`}>{config.icon}</span>
                                </div>
                                <div className="flex-1">
                                  <p className={`text-sm ${config.textColor} leading-relaxed`}>
                                    {announcement.content}
                                  </p>
                                  {hasProduct && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const product = products.find(p => p._id === announcement.productId);
                                        if (product) openProductModal(product);
                                      }}
                                      className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                    >
                                      <span className="material-symbols-outlined text-xs">open_in_new</span>
                                      Découvrir le produit
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* Indicateur d'expansion */}
                          <div className="relative px-4 pb-3 flex justify-center">
                            <div className={`w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center transition-all duration-300 ${isExpanded ? 'bg-primary/10' : 'group-hover:bg-stone-200'}`}>
                              <span className={`material-symbols-outlined text-stone-400 text-sm transition-transform duration-300 ${isExpanded ? 'rotate-180 text-primary' : ''}`}>
                                expand_more
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Grille des produits */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.length === 0 ? (
                  <div className="col-span-full text-center py-16 bg-gradient-to-br from-primary/5 to-white rounded-2xl border border-primary/10">
                    <span className="material-symbols-outlined text-6xl text-primary/40">shopping_bag</span>
                    <p className="text-stone-500 mt-3">Aucun produit disponible pour le moment</p>
                  </div>
                ) : (
                  filteredProducts.map(product => (
                    <div key={product._id} className="group bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                      <div className="relative h-52 bg-gradient-to-br from-stone-100 to-stone-50 overflow-hidden">
                        <img 
                          src={getImageUrl(product.images?.[0])} 
                          alt={product.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        {product.featured && (
                          <div className="absolute top-3 right-3 bg-gradient-to-r from-primary to-primary/80 text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                            <span className="material-symbols-outlined text-xs">star</span>
                            À la une
                          </div>
                        )}
                        {product.comparePrice && product.comparePrice > product.price && (
                          <div className="absolute top-3 left-3 bg-gradient-to-r from-red-500 to-red-600 text-white text-xs px-2.5 py-1 rounded-full shadow-md">
                            -{Math.round((1 - product.price / product.comparePrice) * 100)}%
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <h3 className="font-headline text-lg text-primary line-clamp-1">{product.name}</h3>
                        <div className="flex items-center gap-2 mt-2">
                          <p className="text-2xl font-bold text-primary">{product.price}€</p>
                          {product.comparePrice && product.comparePrice > product.price && (
                            <p className="text-sm text-stone-400 line-through">{product.comparePrice}€</p>
                          )}
                        </div>
                        <p className="text-stone-500 text-sm line-clamp-2 mt-2">{product.description || 'Aucune description'}</p>
                        {product.brand && (
                          <p className="text-xs text-stone-400 mt-2">{product.brand}</p>
                        )}
                        <button 
                          onClick={() => openProductModal(product)}
                          className="w-full mt-4 py-2.5 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary/90 hover:to-primary transition-all duration-300 shadow-sm hover:shadow-md"
                        >
                          Voir le produit
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal aperçu produit - Vue client */}
      {showProductModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={closeProductModal}>
          <div className="bg-white rounded-2xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-stone-100 px-6 py-4 flex justify-between items-center">
              <h2 className="font-headline text-xl text-primary">Aperçu produit</h2>
              <button onClick={closeProductModal} className="p-2 rounded-lg hover:bg-stone-100 transition">
                <span className="material-symbols-outlined text-stone-400">close</span>
              </button>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Images */}
                <div>
                  <div className="aspect-square rounded-xl overflow-hidden bg-stone-100">
                    <img 
                      src={getImageUrl(selectedProduct.images?.[selectedImageIndex])} 
                      alt={selectedProduct.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {selectedProduct.images?.length > 1 && (
                    <div className="flex gap-2 mt-3 overflow-x-auto pb-2">
                      {selectedProduct.images.map((img, idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelectedImageIndex(idx)}
                          className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition ${
                            selectedImageIndex === idx ? 'border-primary' : 'border-transparent'
                          }`}
                        >
                          <img src={getImageUrl(img)} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                
                {/* Infos produit */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    {selectedProduct.featured && (
                      <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">star</span>
                        À la une
                      </span>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full ${getProductTypeColor(selectedProduct.productType)}`}>
                      {getProductTypeLabel(selectedProduct.productType)}
                    </span>
                  </div>
                  
                  <h1 className="font-headline text-2xl text-primary">{selectedProduct.name}</h1>
                  
                  {selectedProduct.brand && (
                    <p className="text-sm text-stone-500 mt-1">Marque: {selectedProduct.brand}</p>
                  )}
                  
                  <div className="mt-4">
                    <div className="flex items-center gap-2">
                      <p className="text-3xl font-bold text-primary">{selectedProduct.price}€</p>
                      {selectedProduct.comparePrice && selectedProduct.comparePrice > selectedProduct.price && (
                        <>
                          <p className="text-sm text-stone-400 line-through">{selectedProduct.comparePrice}€</p>
                          <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
                            -{Math.round((1 - selectedProduct.price / selectedProduct.comparePrice) * 100)}%
                          </span>
                        </>
                      )}
                    </div>
                    {selectedProduct.stock !== undefined && selectedProduct.stock > 0 ? (
                      <p className="text-sm text-green-600 mt-1">✓ En stock ({selectedProduct.stock} disponibles)</p>
                    ) : selectedProduct.stock === 0 ? (
                      <p className="text-sm text-red-600 mt-1">✗ Rupture de stock</p>
                    ) : (
                      <p className="text-sm text-green-600 mt-1">✓ En stock</p>
                    )}
                  </div>
                  
                  <div className="mt-6">
                    <h3 className="font-medium text-stone-700 mb-2">Description</h3>
                    <p className="text-stone-600 text-sm leading-relaxed whitespace-pre-line">
                      {selectedProduct.description || 'Aucune description disponible pour ce produit.'}
                    </p>
                  </div>
                  
                  {/* Quantité et ajout panier */}
                  {user?.role !== 'admin' && selectedProduct.stock !== 0 && selectedProduct.stock !== undefined && (
                    <div className="mt-6 pt-4 border-t border-stone-100">
                      <label className="block text-sm text-stone-600 mb-2">Quantité</label>
                      <div className="flex items-center gap-3 mb-4">
                        <button
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          className="w-8 h-8 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50"
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-medium">{quantity}</span>
                        <button
                          onClick={() => setQuantity(Math.min(selectedProduct.stock || 99, quantity + 1))}
                          className="w-8 h-8 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50"
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={handleAddToCart}
                        disabled={addingToCart || selectedProduct.stock === 0}
                        className="w-full py-3 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary/90 hover:to-primary transition disabled:opacity-50"
                      >
                        {addingToCart ? 'Ajout en cours...' : 'Ajouter au panier'}
                      </button>
                    </div>
                  )}
                  
                  {/* Message pour admin */}
                  {user?.role === 'admin' && (
                    <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-200">
                      <p className="text-sm text-amber-700 flex items-center gap-2">
                        <span className="material-symbols-outlined text-base">info</span>
                        Mode aperçu - L'admin ne peut pas acheter de produits
                      </p>
                    </div>
                  )}
                  
                  {/* Message si rupture de stock */}
                  {user?.role !== 'admin' && (selectedProduct.stock === 0 || selectedProduct.stock === undefined) && (
                    <div className="mt-6 p-4 bg-red-50 rounded-xl border border-red-200">
                      <p className="text-sm text-red-600 flex items-center gap-2">
                        <span className="material-symbols-outlined text-base">error</span>
                        Ce produit est actuellement en rupture de stock
                      </p>
                    </div>
                  )}
                  
                  {/* Vendeur info */}
                  {selectedProduct.sellerName && selectedProduct.productType === 'seller' && (
                    <div className="mt-4 pt-4 border-t border-stone-100">
                      <p className="text-xs text-stone-400">Vendu par</p>
                      <p className="text-sm font-medium">{selectedProduct.sellerName}</p>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Produits similaires */}
              {relatedProducts.length > 0 && (
                <div className="mt-8 pt-6 border-t border-stone-100">
                  <h3 className="font-headline text-lg text-primary mb-4">Produits similaires</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {relatedProducts.map(related => (
                      <div
                        key={related._id}
                        className="cursor-pointer group"
                        onClick={() => openProductModal(related)}
                      >
                        <div className="aspect-square rounded-lg overflow-hidden bg-stone-100">
                          <img 
                            src={getImageUrl(related.images?.[0])} 
                            alt={related.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        </div>
                        <p className="text-sm font-medium text-primary mt-2 line-clamp-1">{related.name}</p>
                        <p className="text-sm font-bold">{related.price}€</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}