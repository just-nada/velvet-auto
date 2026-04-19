// pages/CartPage.jsx
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ClientLayout from './client/ClientLayout';
import api from '../services/api';
import CheckoutModal from '../components/CheckoutModal';

export default function CartPage() {
  const navigate = useNavigate();
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState(null);
  const [productStocks, setProductStocks] = useState({});
  const [stockErrors, setStockErrors] = useState({});
  const [showCheckout, setShowCheckout] = useState(false);
  
  // États pour la sélection des produits
  const [selectedItems, setSelectedItems] = useState({});
  const [selectAll, setSelectAll] = useState(true);

  // Mettre à jour le compteur du panier
  const updateCartCount = (items) => {
    const count = items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
    setCartCount(count);
    localStorage.setItem('cartCount', count.toString());
    window.dispatchEvent(new Event('cartUpdated'));
  };

  // Initialiser la sélection de tous les produits
  useEffect(() => {
    if (cart.items && cart.items.length > 0) {
      const initialSelection = {};
      cart.items.forEach(item => {
        initialSelection[item.productId] = true;
      });
      setSelectedItems(initialSelection);
      setSelectAll(true);
    }
  }, [cart.items]);

  // Charger le panier
  const fetchCart = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/auth');
        return;
      }
      
      const response = await api.get('/cart');
      console.log('Panier chargé:', response.data);
      setCart(response.data);
      updateCartCount(response.data.items);
      setError(null);
    } catch (error) {
      console.error('Erreur chargement panier:', error);
      setError('Impossible de charger votre panier');
    } finally {
      setLoading(false);
    }
  };

  // Charger les stocks des produits
  const fetchProductStocks = async (items) => {
    const stocks = {};
    for (const item of items) {
      try {
        const response = await api.get(`/products/${item.productId}`);
        stocks[item.productId] = response.data.product?.stock || response.data?.stock || 0;
      } catch (error) {
        console.error('Erreur chargement stock:', error);
        stocks[item.productId] = 0;
      }
    }
    setProductStocks(stocks);
  };

  useEffect(() => {
    fetchCart();
  }, []);

  useEffect(() => {
    if (cart.items && cart.items.length > 0) {
      fetchProductStocks(cart.items);
    }
  }, [cart.items]);

  // Mettre à jour la quantité avec vérification de stock
  const updateQuantity = async (productId, newQuantity) => {
    if (newQuantity < 1) return;
    
    // Vérifier le stock actuel
    let currentStock = productStocks[productId] || 0;
    
    // Si le stock n'est pas chargé, le charger
    if (currentStock === 0) {
      try {
        const stockResponse = await api.get(`/products/${productId}`);
        currentStock = stockResponse.data.product?.stock || stockResponse.data?.stock || 0;
        setProductStocks(prev => ({ ...prev, [productId]: currentStock }));
      } catch (error) {
        console.error('Erreur vérification stock:', error);
      }
    }
    
    if (newQuantity > currentStock) {
      setStockErrors(prev => ({ ...prev, [productId]: `Stock limité à ${currentStock} unités` }));
      showToast(`Stock insuffisant. Maximum ${currentStock} unités disponibles.`, 'error');
      setTimeout(() => {
        setStockErrors(prev => ({ ...prev, [productId]: null }));
      }, 3000);
      return;
    }
    
    setStockErrors(prev => ({ ...prev, [productId]: null }));
    setUpdatingId(productId);
    
    try {
      const response = await api.put(`/cart/update/${productId}`, { quantity: newQuantity });
      setCart(response.data.cart);
      updateCartCount(response.data.cart.items);
      showToast('Quantité mise à jour', 'success');
    } catch (error) {
      console.error('Erreur mise à jour:', error);
      showToast('Erreur lors de la mise à jour', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Supprimer un article
  const removeItem = async (productId) => {
    setUpdatingId(productId);
    try {
      const response = await api.delete(`/cart/remove/${productId}`);
      setCart(response.data.cart);
      updateCartCount(response.data.cart.items);
      showToast('Article supprimé', 'success');
    } catch (error) {
      console.error('Erreur suppression:', error);
      showToast('Erreur lors de la suppression', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Vider le panier
  const clearCart = async () => {
    if (!window.confirm('⚠️ Voulez-vous vraiment vider votre panier ?')) return;
    
    try {
      await api.delete('/cart/clear');
      setCart({ items: [], total: 0 });
      updateCartCount([]);
      showToast('Panier vidé', 'success');
    } catch (error) {
      console.error('Erreur vidage:', error);
      showToast('Erreur lors du vidage', 'error');
    }
  };

  // Sélectionner/désélectionner un produit
  const toggleSelectItem = (productId) => {
    setSelectedItems(prev => ({
      ...prev,
      [productId]: !prev[productId]
    }));
    const newSelectedItems = { ...selectedItems, [productId]: !selectedItems[productId] };
    const allSelected = cart.items.every(item => newSelectedItems[item.productId]);
    setSelectAll(allSelected);
  };

  // Sélectionner/désélectionner tous les produits
  const toggleSelectAll = () => {
    const newSelectAll = !selectAll;
    const newSelection = {};
    cart.items.forEach(item => {
      newSelection[item.productId] = newSelectAll;
    });
    setSelectedItems(newSelection);
    setSelectAll(newSelectAll);
  };

  // Obtenir le total des produits sélectionnés
  const getSelectedTotal = () => {
    let total = 0;
    cart.items.forEach(item => {
      if (selectedItems[item.productId]) {
        total += item.price * item.quantity;
      }
    });
    return total;
  };

  // Obtenir les articles sélectionnés
  const getSelectedItems = () => {
    return cart.items.filter(item => selectedItems[item.productId]);
  };

  // Ouvrir le modal de checkout
  const handleCheckout = () => {
    const selected = getSelectedItems();
    if (selected.length === 0) {
      showToast('Veuillez sélectionner au moins un article', 'error');
      return;
    }
    setShowCheckout(true);
  };

  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg animate-fade-in-out`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'https://placehold.co/100x100/eee/ccc?text=No+Image';
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);
  };

  if (loading) {
    return (
      <ClientLayout>
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <p className="text-stone-500 mt-4">Chargement de votre panier...</p>
        </div>
      </ClientLayout>
    );
  }

  if (error) {
    return (
      <ClientLayout>
        <div className="text-center py-20">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl text-red-500">error</span>
          </div>
          <p className="text-red-500 font-medium">{error}</p>
          <button 
            onClick={fetchCart}
            className="mt-4 px-6 py-2 bg-primary text-white rounded-xl text-sm hover:bg-primary/90 transition"
          >
            Réessayer
          </button>
        </div>
      </ClientLayout>
    );
  }

  if (!cart.items || cart.items.length === 0) {
    return (
      <ClientLayout>
        <div className="text-center py-20">
          <div className="w-24 h-24 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="material-symbols-outlined text-4xl text-stone-300">shopping_cart</span>
          </div>
          <h1 className="text-2xl font-headline text-primary mb-3">Votre panier est vide</h1>
          <p className="text-stone-500 mb-8">Découvrez nos pièces d'exception</p>
          <Link to="/client/products" className="inline-block px-8 py-3 bg-primary text-white rounded-full text-sm font-medium hover:bg-primary/90 transition">
            Explorer le catalogue
          </Link>
        </div>
      </ClientLayout>
    );
  }

  return (
    <ClientLayout>
      <div>
        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-headline italic text-primary">Mon panier</h1>
          <div className="flex items-center gap-2 mt-2">
            <div className="w-8 h-px bg-primary/30"></div>
            <p className="text-sm text-stone-400">{cart.items.length} article(s) • {cartCount} produit(s)</p>
            <div className="w-8 h-px bg-primary/30"></div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Liste des articles */}
          <div className="lg:col-span-2 space-y-4">
            {/* Sélection multiple */}
            <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-stone-100">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectAll}
                  onChange={toggleSelectAll}
                  className="w-5 h-5 rounded border-stone-300 text-primary focus:ring-primary"
                />
                <span className="text-sm font-medium text-stone-700">Tout sélectionner</span>
              </label>
              <span className="text-xs text-stone-400">
                {getSelectedItems().length} article(s) sélectionné(s)
              </span>
            </div>

            {cart.items.map((item) => {
              const availableStock = productStocks[item.productId] || 0;
              const isOutOfStock = availableStock === 0;
              
              return (
                <div key={item.productId} className={`bg-white rounded-xl p-4 flex gap-4 shadow-sm border transition ${isOutOfStock ? 'border-red-200 bg-red-50/30 opacity-75' : 'border-stone-100 hover:shadow-md'}`}>
                  {/* Case à cocher - désactivée si rupture */}
                  <div className="flex items-start pt-2">
                    <input
                      type="checkbox"
                      checked={selectedItems[item.productId] || false}
                      onChange={() => toggleSelectItem(item.productId)}
                      disabled={isOutOfStock}
                      className="w-5 h-5 rounded border-stone-300 text-primary focus:ring-primary disabled:opacity-50"
                    />
                  </div>
                  
                  {/* Image */}
                  <div className="w-24 h-24 bg-stone-100 rounded-lg overflow-hidden flex-shrink-0">
                    <img 
                      src={getImageUrl(item.image)} 
                      alt={item.name}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.target.src = 'https://placehold.co/100x100/eee/ccc?text=No+Image'; }}
                    />
                  </div>
                  
                  {/* Infos produit */}
                  <div className="flex-1">
                    <Link to={`/product/${item.productId}`} className="hover:underline">
                      <h3 className="font-headline text-primary text-lg">{item.name}</h3>
                    </Link>
                    <p className="text-xs text-stone-400 mt-0.5">{item.sellerName}</p>
                    <p className="text-xl font-bold text-primary mt-2">{formatPrice(item.price)} DA</p>
                    {isOutOfStock && (
                      <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">block</span>
                        Rupture de stock
                      </p>
                    )}
                  </div>
                  
                  {/* Actions */}
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                        disabled={updatingId === item.productId || isOutOfStock}
                        className="w-8 h-8 rounded-full border border-stone-200 flex items-center justify-center hover:bg-stone-100 transition disabled:opacity-50"
                      >
                        -
                      </button>
                      <span className="w-10 text-center font-medium">{item.quantity}</span>
                      <button 
                        onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                        disabled={updatingId === item.productId || item.quantity >= availableStock || isOutOfStock}
                        className={`w-8 h-8 rounded-full border border-stone-200 flex items-center justify-center transition ${
                          item.quantity >= availableStock || isOutOfStock
                            ? 'opacity-50 cursor-not-allowed bg-stone-100' 
                            : 'hover:bg-stone-100'
                        }`}
                      >
                        +
                      </button>
                    </div>
                    {stockErrors[item.productId] && (
                      <p className="text-red-500 text-[10px]">{stockErrors[item.productId]}</p>
                    )}
                    {!isOutOfStock && item.quantity >= availableStock && availableStock > 0 && (
                      <p className="text-amber-500 text-[10px]">Stock max atteint</p>
                    )}
                    <button 
                      onClick={() => removeItem(item.productId)}
                      disabled={updatingId === item.productId}
                      className="text-red-400 text-xs hover:text-red-600 transition disabled:opacity-50"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              );
            })}
            
            {/* Actions du panier */}
            <div className="flex justify-between items-center pt-4">
              <button 
                onClick={clearCart}
                className="text-stone-400 text-sm hover:text-red-500 transition flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-base">delete_sweep</span>
                Vider le panier
              </button>
              <Link to="/client/products" className="text-primary text-sm hover:underline flex items-center gap-1">
                <span className="material-symbols-outlined text-base">arrow_back</span>
                Continuer mes achats
              </Link>
            </div>
          </div>
          
          {/* Résumé de la commande */}
          <div className="lg:col-span-1">
            <div className="bg-gradient-to-br from-stone-50 to-white rounded-xl p-6 sticky top-28 border border-stone-100 shadow-sm">
              <h2 className="font-headline text-xl text-primary mb-4">Récapitulatif</h2>
              
              <div className="space-y-3 mb-4 max-h-60 overflow-y-auto">
                {cart.items.map((item) => (
                  selectedItems[item.productId] && (
                    <div key={item.productId} className="flex justify-between text-sm">
                      <span className="text-stone-600 truncate max-w-[150px]">{item.name} <span className="text-stone-400">x{item.quantity}</span></span>
                      <span className="font-medium">{formatPrice(item.price * item.quantity)} DA</span>
                    </div>
                  )
                ))}
              </div>
              
              <div className="border-t border-stone-200 pt-4 mt-2 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">Sous-total sélection</span>
                  <span>{formatPrice(getSelectedTotal())} DA</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">Livraison</span>
                  <span className="text-green-600">Offerte</span>
                </div>
                <div className="border-t border-stone-200 pt-3 mt-2">
                  <div className="flex justify-between font-bold text-xl">
                    <span className="text-primary">Total à payer</span>
                    <span className="text-primary">{formatPrice(getSelectedTotal())} DA</span>
                  </div>
                  <p className="text-[10px] text-stone-400 text-right mt-1">TVA incluse</p>
                </div>
              </div>
              
              <button 
                onClick={handleCheckout}
                disabled={getSelectedItems().length === 0}
                className="w-full mt-6 bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-lg">local_mall</span>
                Commander ({getSelectedItems().length} article(s))
              </button>
              
              <p className="text-[10px] text-stone-400 text-center mt-4">
                Livraison gratuite • Paiement sécurisé • Retour 14 jours
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de checkout */}
      {showCheckout && (
        <CheckoutModal
          isOpen={showCheckout}
          onClose={() => setShowCheckout(false)}
          cart={{ ...cart, items: getSelectedItems(), total: getSelectedTotal() }}
          onSuccess={(order) => {
            console.log('Commande créée:', order);
            setShowCheckout(false);
            showToast('Commande créée avec succès !', 'success');
            setTimeout(() => {
              navigate('/client/orders');
            }, 1500);
          }}
        />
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