// pages/client/Favorites.jsx
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import ClientLayout from './ClientLayout';

function FavoritesContent() {
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [productStocks, setProductStocks] = useState({});
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addingToCartModal, setAddingToCartModal] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState([]);

  useEffect(() => {
    fetchFavorites();
  }, []);

  const fetchFavorites = async () => {
    setLoading(true);
    try {
      const response = await api.get('/favorites');
      console.log('Favoris chargés:', response.data);
      const favoritesData = response.data || [];
      setFavorites(favoritesData);
      
      // Charger les stocks des produits favoris
      await fetchStocksForFavorites(favoritesData);
    } catch (error) {
      console.error('Erreur chargement favoris:', error);
      showToast('Erreur de chargement des favoris', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchStocksForFavorites = async (favoritesData) => {
    const stocks = {};
    for (const item of favoritesData) {
      const product = item.product || item;
      if (product && product._id) {
        try {
          const response = await api.get(`/products/${product._id}`);
          stocks[product._id] = response.data.product?.stock || response.data?.stock || 0;
        } catch (error) {
          console.error('Erreur chargement stock:', error);
          stocks[product._id] = 0;
        }
      }
    }
    setProductStocks(stocks);
  };

  const fetchRelatedProducts = async (categoryId, currentProductId) => {
    try {
      const response = await api.get(`/products?category=${categoryId}&limit=5`);
      const productsList = response.data.products || response.data || [];
      setRelatedProducts(productsList.filter(p => p._id !== currentProductId).slice(0, 4));
    } catch (error) {
      console.error('Erreur chargement produits similaires:', error);
      setRelatedProducts([]);
    }
  };

  const removeFromFavorites = async (productId) => {
    setRemovingId(productId);
    try {
      await api.delete(`/favorites/${productId}`);
      setFavorites(favorites.filter(item => {
        const product = item.product || item;
        return product._id !== productId;
      }));
      showToast('✓ Produit retiré des favoris', 'success');
    } catch (error) {
      console.error('Erreur suppression:', error);
      showToast('Erreur lors de la suppression', 'error');
    } finally {
      setRemovingId(null);
    }
  };

  const addToCart = async (product) => {
    if (!product || !product._id) {
      showToast('Produit invalide', 'error');
      return;
    }
    
    const currentStock = productStocks[product._id] || 0;
    if (currentStock <= 0) {
      showToast(`❌ ${product.name} est en rupture de stock`, 'error');
      return;
    }
    
    setAddingToCart(product._id);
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
      console.error('Erreur détaillée:', error);
      const errorMsg = error.response?.data?.message || 'Erreur lors de l\'ajout au panier';
      showToast(errorMsg, 'error');
    } finally {
      setAddingToCart(null);
    }
  };

  const addToCartFromModal = async () => {
    if (!selectedProduct) return;
    
    const currentStock = productStocks[selectedProduct._id] || 0;
    if (currentStock <= 0) {
      showToast(`❌ ${selectedProduct.name} est en rupture de stock`, 'error');
      return;
    }
    
    if (quantity > currentStock) {
      showToast(`Stock insuffisant. Seulement ${currentStock} disponible(s)`, 'error');
      return;
    }
    
    setAddingToCartModal(true);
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
      setAddingToCartModal(false);
    }
  };

  const moveAllToCart = async () => {
    let successCount = 0;
    let errorCount = 0;
    let outOfStockCount = 0;
    
    for (const item of favorites) {
      const product = item.product || item;
      if (product && product._id) {
        const currentStock = productStocks[product._id] || 0;
        
        if (currentStock <= 0) {
          outOfStockCount++;
          continue;
        }
        
        try {
          await api.post('/cart/add', {
            productId: product._id,
            quantity: 1,
            name: product.name,
            price: product.price,
            image: product.images?.[0] || '',
            sellerId: product.sellerId || null,
            sellerName: product.sellerName || 'Velvet Officiel'
          });
          successCount++;
        } catch (error) {
          console.error('Erreur ajout produit:', product.name, error);
          errorCount++;
        }
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
    
    if (outOfStockCount > 0) {
      showToast(`⚠️ ${outOfStockCount} produit(s) en rupture de stock`, 'error');
    }
    if (successCount > 0) {
      showToast(`✓ ${successCount} produit(s) ajouté(s) au panier`, 'success');
    }
    if (errorCount > 0) {
      showToast(`⚠️ ${errorCount} produit(s) non ajoutés`, 'error');
    }
  };

  const clearAllFavorites = async () => {
    if (window.confirm('⚠️ Voulez-vous vraiment supprimer tous vos favoris ?')) {
      try {
        await api.delete('/favorites/clear/all');
        setFavorites([]);
        showToast('✓ Tous les favoris ont été supprimés', 'success');
      } catch (error) {
        console.error('Erreur vidage favoris:', error);
        showToast('Erreur lors de la suppression', 'error');
      }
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

  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg animate-fade-in-out`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'https://placehold.co/400x400/eee/ccc?text=No+Image';
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
  };

  const getProduct = (item) => {
    return item.product || item;
  };

  const handleViewProduct = (productId) => {
    if (productId) {
      navigate(`/product/${productId}`);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-2xl">autorenew</span>
          </div>
        </div>
        <p className="text-stone-500 mt-4 font-medium">Chargement de vos favoris...</p>
      </div>
    );
  }

  const validFavorites = favorites.filter(item => {
    const product = getProduct(item);
    return product && product._id;
  });

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-8 flex-wrap gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-headline italic text-primary">Mes favoris</h1>
          <div className="flex items-center gap-2 mt-2">
            <div className="w-8 h-px bg-primary/30"></div>
            <p className="text-sm text-stone-400">{validFavorites.length} produit(s) sauvegardé(s)</p>
            <div className="w-8 h-px bg-primary/30"></div>
          </div>
        </div>
        
        {validFavorites.length > 0 && (
          <div className="flex gap-3">
            <button
              onClick={moveAllToCart}
              className="px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition flex items-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-base">shopping_cart</span>
              Tout ajouter au panier
            </button>
            <button
              onClick={clearAllFavorites}
              className="px-5 py-2.5 border border-red-200 text-red-500 rounded-xl text-sm font-medium hover:bg-red-50 transition flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-base">delete_sweep</span>
              Tout supprimer
            </button>
          </div>
        )}
      </div>

      {validFavorites.length === 0 ? (
        <div className="text-center py-20 bg-gradient-to-br from-stone-50 to-white rounded-3xl border border-stone-100">
          <div className="w-20 h-20 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl text-stone-300">favorite_border</span>
          </div>
          <p className="text-stone-500 font-medium">Aucun favori</p>
          <p className="text-sm text-stone-400 mt-1">Ajoutez des produits à vos favoris pour les retrouver facilement</p>
          <Link to="/client/products" className="inline-block mt-6 px-6 py-2.5 bg-primary text-white rounded-xl text-sm hover:bg-primary/90 transition">
            Explorer le catalogue
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {validFavorites.map(item => {
            const product = getProduct(item);
            if (!product || !product._id) return null;
            
            const currentStock = productStocks[product._id] || 0;
            const isOutOfStock = currentStock === 0;
            
            return (
              <div 
                key={product._id} 
                className={`group bg-white rounded-2xl shadow-sm border overflow-hidden transition-all duration-500 hover:-translate-y-2 ${
                  isOutOfStock ? 'border-red-200 opacity-75' : 'border-stone-100 hover:shadow-xl'
                }`}
              >
                <div 
                  className="relative h-52 bg-gradient-to-br from-stone-100 to-stone-50 overflow-hidden cursor-pointer"
                  onClick={() => handleViewProduct(product._id)}
                >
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
                    {isOutOfStock && (
                      <span className="bg-red-500 text-white text-[10px] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                        <span className="material-symbols-outlined text-xs">block</span>
                        Rupture
                      </span>
                    )}
                  </div>
                  
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromFavorites(product._id);
                    }}
                    disabled={removingId === product._id}
                    className="absolute top-3 right-3 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center shadow-md hover:bg-red-50 transition"
                    title="Retirer des favoris"
                  >
                    {removingId === product._id ? (
                      <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <span className="material-symbols-outlined text-red-500 text-base" style={{ fontVariationSettings: "'FILL' 1" }}>favorite</span>
                    )}
                  </button>
                </div>
                
                <div className="p-5">
                  <div onClick={() => handleViewProduct(product._id)} className="cursor-pointer">
                    <h3 className="font-headline text-lg text-primary line-clamp-1 hover:underline transition">
                      {product.name}
                    </h3>
                  </div>
                  
                  {product.brand && (
                    <p className="text-xs text-stone-400 uppercase tracking-wider mt-1">{product.brand}</p>
                  )}
                  
                  <div className="flex items-baseline gap-2 mt-3">
                    <p className="text-2xl font-bold text-primary">{product.price} DA</p>
                  </div>
                  
                  {isOutOfStock && (
                    <p className="text-red-500 text-xs mt-2 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">block</span>
                      Rupture de stock
                    </p>
                  )}
                  
                  <div className="flex gap-2 mt-4">
                    {!isOutOfStock ? (
                      <button 
                        onClick={() => addToCart(product)}
                        disabled={addingToCart === product._id}
                        className="flex-1 py-2.5 bg-primary text-white rounded-xl font-medium text-sm hover:bg-primary/90 transition disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {addingToCart === product._id ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Ajout...
                          </>
                        ) : (
                          <>
                            <span className="material-symbols-outlined text-sm">shopping_cart</span>
                            Ajouter au panier
                          </>
                        )}
                      </button>
                    ) : (
                      <button 
                        disabled
                        className="flex-1 py-2.5 bg-stone-300 text-stone-500 rounded-xl font-medium text-sm cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <span className="material-symbols-outlined text-sm">block</span>
                        Rupture
                      </button>
                    )}
                    
                    <button
                      onClick={() => openProductModal(product)}
                      className="px-4 py-2.5 border border-stone-200 rounded-xl text-sm text-stone-600 hover:bg-stone-50 transition flex items-center justify-center"
                      title="Voir les détails"
                    >
                      <span className="material-symbols-outlined text-sm">visibility</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Détails du produit */}
      {showProductModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={closeProductModal}>
          <div className="bg-white rounded-2xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-stone-100 px-6 py-4 flex justify-between items-center">
              <h2 className="font-headline text-xl text-primary">Détail du produit</h2>
              <button 
    onClick={() => {
      console.log('🟢 [Favorites] Contacter vendeur - ID:', selectedProduct.sellerId);
      console.log('🟢 [Favorites] Contacter vendeur - Nom:', selectedProduct.sellerName);
      closeProductModal();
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
                    {(productStocks[selectedProduct._id] || 0) === 0 && (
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
                  
                  {/* Vendeur */}
                  <div className="mt-2 p-3 bg-stone-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-stone-400 text-sm">storefront</span>
                      <span className="text-xs text-stone-500">Vendu par</span>
                    </div>
                    <p className="text-sm font-medium text-primary mt-1">
                      {selectedProduct.sellerName || 'Velvet Officiel'}
                    </p>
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
                    {(productStocks[selectedProduct._id] || 0) > 0 ? (
                      <p className="text-sm text-green-600 mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">check_circle</span>
                        En stock ({productStocks[selectedProduct._id]} disponibles)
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
                  
                  {(productStocks[selectedProduct._id] || 0) > 0 && (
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
                          onClick={() => setQuantity(Math.min(productStocks[selectedProduct._id] || 99, quantity + 1))}
                          disabled={quantity >= (productStocks[selectedProduct._id] || 0)}
                          className="w-8 h-8 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50 transition disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={addToCartFromModal}
                          disabled={addingToCartModal}
                          className="flex-1 py-3 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary/90 hover:to-primary transition disabled:opacity-50"
                        >
                          {addingToCartModal ? 'Ajout en cours...' : 'Ajouter au panier'}
                        </button>
                        <button
                          onClick={() => {
                            const isFav = favorites.some(f => {
                              const p = getProduct(f);
                              return p._id === selectedProduct._id;
                            });
                            if (isFav) {
                              removeFromFavorites(selectedProduct._id);
                            } else {
                              // Ajouter aux favoris
                              api.post('/favorites/add', { productId: selectedProduct._id })
                                .then(() => {
                                  setFavorites([...favorites, selectedProduct]);
                                  showToast('❤️ Ajouté aux favoris', 'success');
                                })
                                .catch(err => console.error(err));
                            }
                          }}
                          className="w-12 h-12 rounded-xl border border-stone-200 flex items-center justify-center hover:border-red-200 hover:bg-red-50 transition"
                          title="Ajouter aux favoris"
                        >
                          <span className="material-symbols-outlined text-stone-500 hover:text-red-500">favorite</span>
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
    </div>
  );
}

export default function Favorites() {
  return (
    <ClientLayout>
      <FavoritesContent />
    </ClientLayout>
  );
}