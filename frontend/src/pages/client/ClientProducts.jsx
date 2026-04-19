// pages/client/ClientProducts.jsx
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ClientLayout from './ClientLayout';
import api from '../../services/api';

export default function ClientProducts() {
  const [favorites, setFavorites] = useState([]);
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [expandedAnnouncementId, setExpandedAnnouncementId] = useState(null);
  const [user, setUser] = useState(null);
  
  // États pour le modal produit
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState([]);

  // Récupérer les favoris
  const fetchFavorites = async () => {
    try {
      const response = await api.get('/favorites');
      const favoriteIds = response.data.map(item => {
        const product = item.product || item;
        return product._id;
      });
      setFavorites(favoriteIds);
    } catch (error) {
      console.error('Erreur chargement favoris:', error);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    setUser(userData);
    
    if (!token) {
      navigate('/auth');
      return;
    }
    
    fetchAllData();
    fetchFavorites();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    
    try {
      const productsResponse = await api.get('/products');
      let productsData = [];
      if (productsResponse.data.products) {
        productsData = productsResponse.data.products;
      } else if (Array.isArray(productsResponse.data)) {
        productsData = productsResponse.data;
      }
      setProducts(productsData);
      
      await fetchCategories();
      await fetchAnnouncements();
      
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories');
      let categoriesData = [];
      if (Array.isArray(response.data)) {
        categoriesData = response.data;
      } else if (response.data.categories) {
        categoriesData = response.data.categories;
      }
      
      if (categoriesData.length === 0) {
        const fallbackResponse = await api.get('/categories/all');
        if (Array.isArray(fallbackResponse.data)) {
          categoriesData = fallbackResponse.data;
        } else if (fallbackResponse.data.categories) {
          categoriesData = fallbackResponse.data.categories;
        }
      }
      
      setCategories(categoriesData);
    } catch (error) {
      console.error('Erreur chargement catégories:', error);
      setCategories([]);
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const response = await api.get('/announcements/active');
      let announcementsData = [];
      if (Array.isArray(response.data)) {
        announcementsData = response.data;
      } else if (response.data.announcements) {
        announcementsData = response.data.announcements;
      }
      setAnnouncements(announcementsData);
    } catch (error) {
      console.error('Erreur chargement annonces:', error);
      setAnnouncements([]);
    }
  };

  const fetchRelatedProducts = async (categoryId, currentProductId) => {
    try {
      const response = await api.get(`/products?category=${categoryId}&limit=5`);
      const productsList = response.data.products || response.data || [];
      setRelatedProducts(productsList.filter(p => p._id !== currentProductId).slice(0, 4));
    } catch (error) {
      console.error('Erreur chargement produits similaires:', error);
      const related = products.filter(p => p.category === categoryId && p._id !== currentProductId).slice(0, 4);
      setRelatedProducts(related);
    }
  };

  const handleAddToFavorites = async (product) => {
    if (!user || user.role === 'admin') {
      showToast('⚠️ Veuillez vous connecter', 'warning');
      return;
    }
    
    try {
      const isFavorited = favorites.includes(product._id);
      
      if (isFavorited) {
        await api.delete(`/favorites/${product._id}`);
        setFavorites(favorites.filter(id => id !== product._id));
        showToast(`✓ ${product.name} retiré des favoris`, 'success');
      } else {
        await api.post('/favorites/add', { productId: product._id });
        setFavorites([...favorites, product._id]);
        showToast(`❤️ ${product.name} ajouté aux favoris`, 'success');
      }
    } catch (error) {
      console.error('Erreur favoris:', error);
      const errorMsg = error.response?.data?.message || 'Erreur lors de l\'opération';
      showToast(`❌ ${errorMsg}`, 'error');
    }
  };

  // Ajout au panier depuis le modal
  const handleAddToCartClick = async () => {
    if (!selectedProduct) return;
    
    // Vérifier le stock
    if (selectedProduct.stock <= 0) {
      showToast(`❌ ${selectedProduct.name} est en rupture de stock`, 'error');
      return;
    }
    
    if (quantity > selectedProduct.stock) {
      showToast(`Stock insuffisant. Seulement ${selectedProduct.stock} disponible(s)`, 'error');
      return;
    }
    
    setAddingToCart(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/auth');
        return;
      }
      
      const response = await api.post('/cart/add', {
        productId: selectedProduct._id,
        quantity: quantity,
        name: selectedProduct.name,
        price: selectedProduct.price,
        image: selectedProduct.images?.[0] || '',
        sellerId: selectedProduct.sellerId || null,
        sellerName: selectedProduct.sellerName || 'Velvet Officiel'
      });
      
      if (response.data) {
        showToast(`✓ ${selectedProduct.name} ajouté au panier`, 'success');
      }
    } catch (error) {
      console.error('Erreur ajout panier:', error);
      const errorMsg = error.response?.data?.message || 'Erreur lors de l\'ajout au panier';
      showToast(errorMsg, 'error');
    } finally {
      setAddingToCart(false);
    }
  };

  // Ajout rapide au panier depuis la carte
  const handleQuickAddToCart = async (product) => {
    // Vérifier le stock
    if (product.stock <= 0) {
      showToast(`❌ ${product.name} est en rupture de stock`, 'error');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/auth');
        return;
      }
      
      const response = await api.post('/cart/add', {
        productId: product._id,
        quantity: 1,
        name: product.name,
        price: product.price,
        image: product.images?.[0] || '',
        sellerId: product.sellerId || null,
        sellerName: product.sellerName || 'Velvet Officiel'
      });
      
      if (response.data) {
        showToast(`✓ ${product.name} ajouté au panier`, 'success');
      }
    } catch (error) {
      console.error('Erreur ajout panier:', error);
      const errorMsg = error.response?.data?.message || 'Erreur lors de l\'ajout au panier';
      showToast(errorMsg, 'error');
    }
  };

  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-amber-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg animate-fade-in-out`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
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

  const getFilteredCategories = () => {
    if (!categorySearch) return categories;
    const searchLower = categorySearch.toLowerCase();
    return categories.filter(cat => 
      cat.name?.toLowerCase().includes(searchLower)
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

  // Contenu du catalogue
  const catalogContent = () => {
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-2xl">autorenew</span>
            </div>
          </div>
          <p className="text-stone-500 mt-4 font-medium">Chargement du catalogue...</p>
        </div>
      );
    }

    return (
      <>
        {/* Header */}
        <div className="flex justify-between items-center mb-8 flex-wrap gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-headline italic text-primary">
              Catalogue Velvet
            </h1>
            <div className="flex items-center gap-2 mt-2">
              <div className="w-8 h-px bg-primary/30"></div>
              <p className="text-sm text-stone-400">
                {filteredProducts.length} pièces d'exception
              </p>
              <div className="w-8 h-px bg-primary/30"></div>
            </div>
          </div>
        </div>

        {/* Annonces */}
        {announcements.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-primary">campaign</span>
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Actualités</span>
              <div className="flex-1 h-px bg-stone-100"></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {announcements.map(announcement => {
                const config = getAnnouncementConfig(announcement.type);
                const isExpanded = expandedAnnouncementId === announcement._id;
                const hasProduct = announcement.productId || announcement.productName;
                
                return (
                  <div 
                    key={announcement._id}
                    className="group bg-white rounded-xl border overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer relative"
                    onClick={() => toggleAnnouncement(announcement._id)}
                  >
                    <div 
                      className="absolute inset-0 bg-cover bg-center opacity-10" 
                      style={{ backgroundImage: `url(${config.bgImage})` }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-br from-black/5 to-transparent" />
                    
                    <div className={`relative p-4 bg-gradient-to-r ${config.gradient} text-white`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                            <span className="material-symbols-outlined text-sm">{config.icon}</span>
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-wider">{config.label}</span>
                        </div>
                        <span className="text-[10px] opacity-60">
                          {new Date(announcement.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                      <h3 className="font-headline text-base mt-2 line-clamp-2">{announcement.title}</h3>
                      {hasProduct && (
                        <div className="mt-2 flex items-center gap-1 text-[10px] bg-white/20 rounded-full px-2 py-0.5 w-fit backdrop-blur-sm">
                          <span className="material-symbols-outlined text-xs">inventory_2</span>
                          <span className="truncate max-w-[150px]">{announcement.productName}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className={`relative transition-all duration-300 overflow-hidden ${isExpanded ? 'max-h-32' : 'max-h-0'}`}>
                      <div className={`p-4 ${config.lightBg} border-t ${config.borderColor}`}>
                        <div className="flex items-start gap-2">
                          <div className={`w-6 h-6 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm`}>
                            <span className={`material-symbols-outlined text-xs ${config.textColor}`}>{config.icon}</span>
                          </div>
                          <div className="flex-1">
                            <p className={`text-xs ${config.textColor} leading-relaxed`}>
                              {announcement.content}
                            </p>
                            {hasProduct && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const product = products.find(p => p._id === announcement.productId);
                                  if (product) openProductModal(product);
                                }}
                                className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-primary hover:underline"
                              >
                                <span className="material-symbols-outlined text-xs">open_in_new</span>
                                Découvrir
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="relative px-4 pb-2 flex justify-center">
                      <div className={`w-6 h-6 rounded-full bg-stone-100 flex items-center justify-center transition-all duration-300 ${isExpanded ? 'bg-primary/10' : 'group-hover:bg-stone-200'}`}>
                        <span className={`material-symbols-outlined text-stone-400 text-xs transition-transform duration-300 ${isExpanded ? 'rotate-180 text-primary' : ''}`}>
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

        {/* Filtres */}
        <div className="bg-white rounded-2xl p-6 mb-8 shadow-sm border border-stone-100">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-1 h-5 bg-primary rounded-full"></div>
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Affiner votre recherche</span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="material-symbols-outlined text-stone-300 text-lg group-focus-within:text-primary transition">search</span>
              </div>
              <input
                type="text"
                placeholder="Rechercher une pièce..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition"
              />
            </div>
            
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="material-symbols-outlined text-stone-300 text-lg">euro</span>
              </div>
              <input
                type="number"
                placeholder="Prix minimum"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition"
              />
            </div>
            
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="material-symbols-outlined text-stone-300 text-lg">euro</span>
              </div>
              <input
                type="number"
                placeholder="Prix maximum"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition"
              />
            </div>
            
            <div className="relative">
              <button 
                onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                className="w-full flex items-center justify-between gap-2 px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl hover:bg-stone-100 transition"
              >
                <div className="flex items-center gap-2 truncate">
                  {categoryFilter !== 'all' && (() => {
                    const selectedCat = categories.find(c => c._id === categoryFilter);
                    const catImage = getCategoryImageUrl(selectedCat?.image);
                    return catImage ? (
                      <img src={catImage} alt="" className="w-5 h-5 rounded-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-stone-400 text-base">category</span>
                    );
                  })()}
                  <span className="text-sm truncate">{getSelectedCategoryName()}</span>
                </div>
                <span className="material-symbols-outlined text-stone-400 text-base">
                  {showCategoryDropdown ? 'expand_less' : 'expand_more'}
                </span>
              </button>
              
              {showCategoryDropdown && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-stone-200 rounded-xl shadow-lg z-20 max-h-80 overflow-hidden">
                  <div className="sticky top-0 bg-white p-3 border-b">
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Rechercher une catégorie..."
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:ring-1 focus:ring-primary outline-none"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className="material-symbols-outlined absolute left-2 top-1/2 -translate-y-1/2 text-stone-400 text-sm">search</span>
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    <button
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-stone-50 transition flex items-center gap-2"
                      onClick={() => {
                        setCategoryFilter('all');
                        setShowCategoryDropdown(false);
                        setCategorySearch('');
                      }}
                    >
                      <span className="material-symbols-outlined text-stone-400 text-base">all_inbox</span>
                      Toutes les catégories
                    </button>
                    {filteredParents.map(parent => (
                      <div key={parent._id}>
                        <button
                          className="w-full px-4 py-2.5 text-left text-sm hover:bg-stone-50 transition flex items-center gap-2 font-medium"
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
                        </button>
                        {filteredChildren
                          .filter(child => {
                            const parentId = child.parentCategory?._id || child.parentCategory;
                            return parentId && parentId.toString() === parent._id.toString();
                          })
                          .map(child => (
                            <button
                              key={child._id}
                              className="w-full pl-10 pr-4 py-2 text-left text-sm hover:bg-stone-50 transition flex items-center gap-2"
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
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">refresh</span>
                Réinitialiser
              </button>
            </div>
          )}
        </div>

        {/* Grille des produits */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-gradient-to-br from-stone-50 to-white rounded-3xl border border-stone-100">
            <div className="w-20 h-20 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl text-stone-300">search_off</span>
            </div>
            <p className="text-stone-500 font-medium">Aucun produit trouvé</p>
            <p className="text-sm text-stone-400 mt-1">Essayez de modifier vos critères de recherche</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
            {filteredProducts.map(product => (
              <div 
                key={product._id} 
                className="group bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-xl transition-all duration-500 hover:-translate-y-2"
              >
                <div className="relative h-64 bg-gradient-to-br from-stone-100 to-stone-50 overflow-hidden">
                  <img 
                    src={getImageUrl(product.images?.[0])} 
                    alt={product.name} 
                    className="w-full h-full object-cover group-hover:scale-110 transition duration-700"
                    onError={(e) => { e.target.src = 'https://placehold.co/400x400/eee/ccc?text=No+Image'; }}
                  />
                  
                  <div className="absolute top-3 left-3 flex gap-2">
                    {product.featured && (
                      <span className="bg-gradient-to-r from-primary to-primary/80 text-white text-[10px] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                        <span className="material-symbols-outlined text-xs">star</span>
                        À la une
                      </span>
                    )}
                    {product.certified && (
                      <span className="bg-amber-500 text-white text-[10px] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                        <span className="material-symbols-outlined text-xs">verified</span>
                        Certifié
                      </span>
                    )}
                    {product.stock === 0 && (
                      <span className="bg-red-500 text-white text-[10px] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                        <span className="material-symbols-outlined text-xs">block</span>
                        Rupture
                      </span>
                    )}
                    {product.comparePrice && product.comparePrice > product.price && (
                      <span className="bg-red-500 text-white text-[10px] px-2.5 py-1 rounded-full shadow-md">
                        -{Math.round((1 - product.price / product.comparePrice) * 100)}%
                      </span>
                    )}
                  </div>
                  
                  <div className="absolute bottom-3 left-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToFavorites(product);
                      }}
                      className={`flex-1 py-1.5 backdrop-blur-sm rounded-lg transition text-xs font-medium flex items-center justify-center gap-1 ${
                        favorites.includes(product._id)
                          ? 'bg-red-500 text-white'
                          : 'bg-white/90 text-stone-600 hover:text-red-500 hover:bg-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: favorites.includes(product._id) ? "'FILL' 1" : "" }}>
                        favorite
                      </span>
                      {favorites.includes(product._id) ? 'Favori' : 'Favoris'}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openProductModal(product);
                      }}
                      className="flex-1 py-1.5 bg-white/90 backdrop-blur-sm rounded-lg text-stone-600 hover:text-primary hover:bg-white transition text-xs font-medium flex items-center justify-center gap-1"
                    >
                      <span className="material-symbols-outlined text-sm">visibility</span>
                      Voir
                    </button>
                  </div>
                </div>
                
                <div className="p-5">
                  <h3 className="font-headline text-lg text-primary line-clamp-1">{product.name}</h3>
                  {product.brand && (
                    <p className="text-xs text-stone-400 uppercase tracking-wider mt-1">{product.brand}</p>
                  )}
                  <div className="flex items-baseline gap-2 mt-2">
                    <p className="text-2xl font-bold text-primary">{product.price} DA</p>
                    {product.comparePrice && product.comparePrice > product.price && (
                      <p className="text-sm text-stone-400 line-through">{product.comparePrice} DA</p>
                    )}
                  </div>
                  <p className="text-stone-500 text-sm line-clamp-2 mt-2">
                    {product.description || 'Aucune description disponible'}
                  </p>
                  <div className="flex gap-2 mt-4">
                    {product.stock > 0 ? (
                      <button 
                        onClick={() => handleQuickAddToCart(product)}
                        className="flex-1 py-2 bg-primary text-white rounded-xl font-medium text-sm hover:bg-primary/90 transition flex items-center justify-center gap-1"
                      >
                        <span className="material-symbols-outlined text-sm">shopping_cart</span>
                        Ajouter
                      </button>
                    ) : (
                      <button 
                        disabled
                        className="flex-1 py-2 bg-stone-300 text-stone-500 rounded-xl font-medium text-sm cursor-not-allowed flex items-center justify-center gap-1"
                      >
                        <span className="material-symbols-outlined text-sm">block</span>
                        Rupture
                      </button>
                    )}
                    <button 
                      onClick={() => openProductModal(product)}
                      className="px-4 py-2 bg-stone-100 text-stone-700 rounded-xl font-medium text-sm hover:bg-stone-200 transition"
                    >
                      Détails
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </>
    );
  };

  // Retour avec ClientLayout
  return (
    <ClientLayout>
      {catalogContent()}
      
      {/* Modal produit - placé ici pour être en dehors du layout */}
      {showProductModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={closeProductModal}>
          <div className="bg-white rounded-2xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-stone-100 px-6 py-4 flex justify-between items-center">
              <h2 className="font-headline text-xl text-primary">Détail du produit</h2>
              <button 
    onClick={() => {
      console.log('🟢 [ClientProducts] Contacter vendeur - ID:', selectedProduct.sellerId);
      console.log('🟢 [ClientProducts] Contacter vendeur - Nom:', selectedProduct.sellerName);
      navigate(`/client/msg?seller=${selectedProduct.sellerId}`);
    }}
    className="mt-2 text-xs text-blue-600 hover:underline flex items-center gap-1"
  >
    <span className="material-symbols-outlined text-sm">chat</span>
    Contacter le vendeur
  </button>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
                
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {selectedProduct.featured && (
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">star</span>
                        À la une
                      </span>
                    )}
                    {selectedProduct.certified && (
                      <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">verified</span>
                        Certifié
                      </span>
                    )}
                    {selectedProduct.stock === 0 && (
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">block</span>
                        Rupture de stock
                      </span>
                    )}
                  </div>
                  
                  <h1 className="font-headline text-2xl text-primary">{selectedProduct.name}</h1>
                  
                  {selectedProduct.brand && (
                    <p className="text-sm text-stone-500 mt-1">
                      <span className="text-stone-400">Marque:</span> {selectedProduct.brand}
                    </p>
                  )}
                  
                  {/* Affichage du vendeur */}
                  <div className="mt-2 p-3 bg-stone-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-stone-400 text-sm">storefront</span>
                      <span className="text-xs text-stone-500">Vendu par</span>
                    </div>
                    <p className="text-sm font-medium text-primary mt-1">
                      {selectedProduct.sellerName || 'Velvet Officiel'}
                    </p>
                    {selectedProduct.sellerId && (
                      <button 
    onClick={() => {
      // Extraire l'ID correctement
      const sellerId = selectedProduct.sellerId?._id || selectedProduct.sellerId;
      console.log('ID vendeur extrait:', sellerId);
      navigate(`/client/msg?seller=${sellerId}`);
    }}
    className="mt-2 text-xs text-blue-600 hover:underline flex items-center gap-1"
  >
    <span className="material-symbols-outlined text-sm">chat</span>
    Contacter le vendeur
  </button>
                    )}
                  </div>
                  
                  <div className="mt-4">
                    <div className="flex items-center gap-2">
                      <p className="text-3xl font-bold text-primary">{selectedProduct.price} DA</p>
                      {selectedProduct.comparePrice && selectedProduct.comparePrice > selectedProduct.price && (
                        <>
                          <p className="text-sm text-stone-400 line-through">{selectedProduct.comparePrice} DA</p>
                          <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
                            -{Math.round((1 - selectedProduct.price / selectedProduct.comparePrice) * 100)}%
                          </span>
                        </>
                      )}
                    </div>
                    {selectedProduct.stock > 0 ? (
                      <p className="text-sm text-green-600 mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">check_circle</span>
                        En stock ({selectedProduct.stock} disponibles)
                      </p>
                    ) : (
                      <p className="text-sm text-red-600 mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">error</span>
                        Rupture de stock
                      </p>
                    )}
                  </div>
                  
                  <div className="mt-6">
                    <h3 className="font-medium text-stone-700 mb-2">Description</h3>
                    <p className="text-stone-600 text-sm leading-relaxed whitespace-pre-line">
                      {selectedProduct.description || 'Aucune description disponible pour ce produit.'}
                    </p>
                  </div>
                  
                  {selectedProduct.stock > 0 && (
                    <div className="mt-6 pt-4 border-t border-stone-100">
                      <label className="block text-sm text-stone-600 mb-2">Quantité</label>
                      <div className="flex items-center gap-3 mb-4">
                        <button
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          disabled={quantity <= 1}
                          className="w-8 h-8 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50 transition disabled:opacity-50"
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-medium">{quantity}</span>
                        <button
                          onClick={() => setQuantity(Math.min(selectedProduct.stock, quantity + 1))}
                          disabled={quantity >= selectedProduct.stock}
                          className="w-8 h-8 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50 transition disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={handleAddToCartClick}
                          disabled={addingToCart}
                          className="flex-1 py-3 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary/90 hover:to-primary transition disabled:opacity-50"
                        >
                          {addingToCart ? 'Ajout en cours...' : 'Ajouter au panier'}
                        </button>
                        <button
                          onClick={() => handleAddToFavorites(selectedProduct)}
                          className={`w-12 h-12 rounded-xl border border-stone-200 flex items-center justify-center transition ${
                            favorites.includes(selectedProduct._id) ? 'bg-red-50 border-red-200' : 'hover:border-red-200 hover:bg-red-50'
                          }`}
                          title="Ajouter aux favoris"
                        >
                          <span className={`material-symbols-outlined ${favorites.includes(selectedProduct._id) ? 'text-red-500' : 'text-stone-500 hover:text-red-500'}`}>
                            favorite
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              {relatedProducts.length > 0 && (
                <div className="mt-8 pt-6 border-t border-stone-100">
                  <h3 className="font-headline text-lg text-primary mb-4">Vous pourriez aussi aimer</h3>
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
                        <p className="text-sm font-bold">{related.price} DA</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeInOut {
          0% { opacity: 0; transform: translateX(-50%) translateY(20px); }
          15% { opacity: 1; transform: translateX(-50%) translateY(0); }
          85% { opacity: 1; transform: translateX(-50%) translateY(0); }
          100% { opacity: 0; transform: translateX(-50%) translateY(-20px); }
        }
        .animate-fade-in-out {
          animation: fadeInOut 2.5s ease-in-out forwards;
        }
      `}</style>
    </ClientLayout>
  );
}