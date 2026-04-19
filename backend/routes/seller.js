const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Transaction = require('../models/Transaction');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Vérifier que l'utilisateur est vendeur
const sellerMiddleware = (req, res, next) => {
  if (req.userRole !== 'seller' && req.userRole !== 'admin') {
    return res.status(403).json({ message: 'Accès vendeur requis' });
  }
  next();
};

// Statistiques vendeur
router.get('/stats', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.userId });
    const orders = await Order.find({ 'sellerEarnings.sellerId': req.userId });
    
    const totalSales = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const totalEarnings = totalSales * 0.85;
    const pendingPayout = await Transaction.aggregate([
      { $match: { sellerId: req.userId, status: 'pending' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    res.json({
      totalProducts: products.length,
      totalOrders: orders.length,
      totalSales,
      totalEarnings,
      pendingPayout: pendingPayout[0]?.total || 0,
      rating: 4.8
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Produits du vendeur
router.get('/products', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.userId });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Ajouter un produit
router.post('/products', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const product = new Product({
      ...req.body,
      sellerId: req.userId,
      productType: 'seller',
      isApproved: false
    });
    await product.save();
    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Modifier un produit
router.put('/products/:id', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, sellerId: req.userId });
    if (!product) {
      return res.status(404).json({ message: 'Produit non trouvé' });
    }
    Object.assign(product, req.body);
    await product.save();
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Supprimer un produit
router.delete('/products/:id', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    await Product.findOneAndDelete({ _id: req.params.id, sellerId: req.userId });
    res.json({ message: 'Produit supprimé' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Commandes du vendeur
router.get('/orders', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const orders = await Order.find({ 'sellerEarnings.sellerId': req.userId })
      .populate('userId', 'name email')
      .sort('-createdAt');
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Gains du vendeur
router.get('/earnings', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const transactions = await Transaction.find({ sellerId: req.userId }).sort('-createdAt');
    const totalEarnings = transactions.reduce((sum, t) => sum + t.amount, 0);
    res.json({ transactions, totalEarnings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;