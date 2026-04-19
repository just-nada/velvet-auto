// routes/cart.js
const mongoose = require('mongoose');
const express = require('express');
const router = express.Router();
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const authMiddleware = require('../middleware/auth');

// GET - Récupérer le panier
router.get('/', authMiddleware, async (req, res) => {
  try {
    let cart = await Cart.findOne({ userId: req.userId });
    
    if (!cart) {
      cart = { userId: req.userId, items: [], total: 0 };
    }
    
    res.json(cart);
  } catch (error) {
    console.error('Erreur GET /cart:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Ajouter au panier
router.post('/add', authMiddleware, async (req, res) => {
  try {
    console.log('🟢 Route /cart/add atteinte');
    console.log('🟢 userId:', req.userId);
    console.log('🟢 Body reçu:', req.body);
    const { productId, quantity, name, price, image, sellerId, sellerName } = req.body;
    
    console.log('📦 [CART] Ajout au panier:', { userId: req.userId, productId, quantity, name, price });
    
    // Validation
    if (!productId) {
      console.log('❌ productId manquant');
      return res.status(400).json({ message: 'ID produit requis' });
    }

    // Vérifier si l'ID est valide
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      console.log('❌ productId invalide:', productId);
      return res.status(400).json({ message: 'ID produit invalide' });
    }
    
    if (!quantity || quantity < 1) {
      return res.status(400).json({ message: 'Quantité invalide' });
    }
    
    // Vérifier que le produit existe (optionnel)
    try {
      const product = await Product.findById(productId);
      if (!product) {
        console.log('⚠️ [CART] Produit non trouvé:', productId);
        // On continue quand même, on utilise les données fournies
      }
    } catch (err) {
      console.log('⚠️ [CART] Erreur vérification produit:', err.message);
    }
    
    let cart = await Cart.findOne({ userId: req.userId });
    
    if (!cart) {
      cart = new Cart({
        userId: req.userId,
        items: [],
        total: 0
      });
    }
    
    const existingItemIndex = cart.items.findIndex(
      item => item.productId && item.productId.toString() === productId.toString()
    );
    
    if (existingItemIndex !== -1) {
      cart.items[existingItemIndex].quantity += quantity;
    } else {
      cart.items.push({
        productId: new mongoose.Types.ObjectId(productId),
        name: name || 'Produit',
        price: price || 0,
        quantity: quantity,
        image: image || '',
        sellerId: sellerId || null,
        sellerName: sellerName || 'Velvet Officiel'
      });
    }
    
    cart.total = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

await cart.save();
    
    console.log('✅ [CART] Ajout réussi:', { items: cart.items.length, total: cart.total });
    
    res.status(200).json({ 
      message: 'Produit ajouté au panier', 
      cart 
    });
  } catch (error) {
    console.error('❌ [CART] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Mettre à jour quantité
router.put('/update/:productId', authMiddleware, async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;
    
    const cart = await Cart.findOne({ userId: req.userId });
    
    if (!cart) {
      return res.status(404).json({ message: 'Panier non trouvé' });
    }
    
    const itemIndex = cart.items.findIndex(
      item => item.productId && item.productId.toString() === productId
    );
    
    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Produit non trouvé dans le panier' });
    }
    
    if (quantity === 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      cart.items[itemIndex].quantity = quantity;
    }
    
    cart.total = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    await cart.save();
    
    res.json({ message: 'Panier mis à jour', cart });
  } catch (error) {
    console.error('Erreur PUT /cart/update:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer un produit
router.delete('/remove/:productId', authMiddleware, async (req, res) => {
  try {
    const { productId } = req.params;
    
    const cart = await Cart.findOne({ userId: req.userId });
    
    if (!cart) {
      return res.status(404).json({ message: 'Panier non trouvé' });
    }
    
    cart.items = cart.items.filter(
      item => item.productId && item.productId.toString() !== productId
    );
    
    cart.total = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    await cart.save();
    
    res.json({ message: 'Produit supprimé du panier', cart });
  } catch (error) {
    console.error('Erreur DELETE /cart/remove:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Vider le panier
router.delete('/clear', authMiddleware, async (req, res) => {
  try {
    await Cart.findOneAndDelete({ userId: req.userId });
    res.json({ message: 'Panier vidé' });
  } catch (error) {
    console.error('Erreur DELETE /cart/clear:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;