// src/context/CartProvider.jsx
import { useState, useEffect } from 'react';
import { CartContext } from './CartContext';
import api from '../services/api';

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchCart = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    
    try {
      const response = await api.get('/cart');
      const cartData = response.data;
      setCart(cartData);
      const count = cartData.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
      setCartCount(count);
    } catch (error) {
      console.error('Erreur chargement panier:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  const addItem = async (product, quantity = 1) => {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = '/auth';
      return;
    }

    try {
      const response = await api.post('/cart/add', {
        productId: product._id,
        quantity,
        name: product.name,
        price: product.price,
        image: product.images?.[0] || '',
        sellerId: product.sellerId,
        sellerName: product.sellerName || 'Velvet Officiel'
      });
      
      const cartData = response.data.cart;
      setCart(cartData);
      const count = cartData.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
      setCartCount(count);
      
      showToast(`${product.name} ajouté au panier`);
    } catch (error) {
      console.error('Erreur ajout panier:', error);
      showToast('Erreur lors de l\'ajout', 'error');
    }
  };

  const updateQuantity = async (productId, quantity) => {
    try {
      const response = await api.put(`/cart/update/${productId}`, { quantity });
      const cartData = response.data.cart;
      setCart(cartData);
      const count = cartData.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
      setCartCount(count);
    } catch (error) {
      console.error('Erreur mise à jour:', error);
    }
  };

  const removeItem = async (productId) => {
    try {
      const response = await api.delete(`/cart/remove/${productId}`);
      const cartData = response.data.cart;
      setCart(cartData);
      const count = cartData.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
      setCartCount(count);
    } catch (error) {
      console.error('Erreur suppression:', error);
    }
  };

  const clearCart = async () => {
    try {
      await api.delete('/cart/clear');
      setCart({ items: [], total: 0 });
      setCartCount(0);
    } catch (error) {
      console.error('Erreur vidage panier:', error);
    }
  };

  const showToast = (message, type = 'success') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg animate-fade-in-out`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  };

  const value = {
    cart,
    cartCount,
    loading,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    fetchCart
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};