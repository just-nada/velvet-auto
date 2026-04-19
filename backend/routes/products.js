const express = require('express');
const Product = require('../models/Product');
const Review = require('../models/Review');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Get all products (with filters)
// routes/products.js - MODIFIER la route GET '/'

// Get all products (with filters) - CORRIGÉE
router.get('/', async (req, res) => {
  try {
    const { category, search, minPrice, maxPrice, sort, page = 1, limit = 12 } = req.query;
    
    // ⚠️ MODIFICATION ICI : Ne filtrer que isActive, pas isApproved
    let query = { isActive: true };
    
    // Pour les produits admin/officiels, isApproved n'est pas nécessaire
    // Si tu veux afficher aussi les produits vendeurs approuvés:
    // query = { isActive: true, $or: [{ isApproved: true }, { productType: 'official' }] }
    
    if (category) query.category = category;
    if (search) query.name = { $regex: search, $options: 'i' };
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }
    
    let sortOption = {};
    if (sort === 'price_asc') sortOption.price = 1;
    else if (sort === 'price_desc') sortOption.price = -1;
    else if (sort === 'newest') sortOption.createdAt = -1;
    else if (sort === 'popular') sortOption.salesCount = -1;
    else sortOption.createdAt = -1;
    
    const products = await Product.find(query)
      .sort(sortOption)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('sellerId', 'name email sellerInfo')
      .populate('category', 'name slug');
    
    const total = await Product.countDocuments(query);
    
    res.json({
      products,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('❌ Erreur GET /products:', error);
    res.status(500).json({ message: error.message });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('sellerId', 'name email sellerInfo');
    
    if (!product) return res.status(404).json({ message: 'Produit non trouvé' });
    
    // Increment views
    product.views += 1;
    await product.save();
    
    const reviews = await Review.find({ productId: product._id })
      .populate('userId', 'name avatar')
      .sort('-createdAt');
    
    res.json({ product, reviews });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get seller's products
router.get('/my-products', authMiddleware, async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.userId });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create product (for sellers)
router.post('/', authMiddleware, async (req, res) => {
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

// Update product
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Produit non trouvé' });
    
    // Check if user is owner or admin
    if (product.sellerId.toString() !== req.userId && req.userRole !== 'admin') {
      return res.status(403).json({ message: 'Non autorisé' });
    }
    
    Object.assign(product, req.body);
    await product.save();
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete product
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Produit non trouvé' });
    
    if (product.sellerId.toString() !== req.userId && req.userRole !== 'admin') {
      return res.status(403).json({ message: 'Non autorisé' });
    }
    
    product.isActive = false;
    await product.save();
    res.json({ message: 'Produit supprimé' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add review
router.post('/:id/review', authMiddleware, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const review = new Review({
      productId: req.params.id,
      userId: req.userId,
      userName: req.userName,
      rating,
      comment
    });
    await review.save();
    
    // Update product rating
    const reviews = await Review.find({ productId: req.params.id });
    const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
    await Product.findByIdAndUpdate(req.params.id, { rating: avgRating });
    
    res.status(201).json(review);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET - Mes produits (admin ou vendeur)
router.get('/my-products', authMiddleware, async (req, res) => {
  try {
    const products = await Product.find({ 
      sellerId: req.userId,
      productType: 'seller'
    }).sort('-createdAt');
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET - Mes ventes (admin ou vendeur)
router.get('/my-sales', authMiddleware, async (req, res) => {
  try {
    const sales = await Order.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.productSellerId': req.userId } },
      { $group: {
        _id: '$_id',
        orderNumber: { $first: '$orderNumber' },
        totalAmount: { $first: '$totalAmount' },
        items: { $push: '$items' },
        createdAt: { $first: '$createdAt' }
      }},
      { $sort: { createdAt: -1 } }
    ]);
    res.json(sales);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// routes/products.js - Ajouter cette route

// GET - Produits approuvés pour le catalogue client
router.get('/catalog', async (req, res) => {
  try {
    const { category, search, minPrice, maxPrice, sort, page = 1, limit = 12 } = req.query;
    
    // Afficher les produits actifs ET approuvés (pour les vendeurs)
    // ou tous les produits officiels
    let query = { 
      isActive: true,
      $or: [
        { isApproved: true },
        { productType: 'official' }
      ]
    };
    
    if (category) query.category = category;
    if (search) query.name = { $regex: search, $options: 'i' };
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }
    
    let sortOption = {};
    if (sort === 'price_asc') sortOption.price = 1;
    else if (sort === 'price_desc') sortOption.price = -1;
    else if (sort === 'newest') sortOption.createdAt = -1;
    else if (sort === 'popular') sortOption.salesCount = -1;
    
    const products = await Product.find(query)
      .sort(sortOption)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('sellerId', 'name email sellerInfo')
      .populate('category', 'name slug');
    
    const total = await Product.countDocuments(query);
    
    res.json({
      products,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('❌ Erreur GET /products/catalog:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;