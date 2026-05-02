const express = require('express');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Category = require('../models/Category');
const authMiddleware = require('../middleware/auth');
const Announcement = require('../models/Announcement');
const Transaction = require('../models/Transaction');
const Conversation = require('../models/Conversation');
const Report = require('../models/Report');
const Review = require('../models/Review');
const Setting = require('../models/Settings');

const router = express.Router();

// Middleware admin
const adminMiddleware = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès admin requis' });
    }
    next();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// Récupérer tous les signalements (avec limite optionnelle)
// ============ SIGNALEMENTS ============
// Récupérer tous les signalements (avec limite optionnelle)
router.get('/reports', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 0;
    let query = Report.find()
      .populate('reporterId', 'name email')
      .populate('sellerId', 'name email')
      .populate('resolvedBy', 'name')
      .sort('-createdAt');
    if (limit > 0) query = query.limit(limit);
    const reports = await query;
    res.json(reports);
  } catch (error) {
    console.error('Erreur récupération signalements:', error);
    res.status(500).json({ message: error.message });
  }
});

// Mettre à jour le statut d'un signalement
router.put('/reports/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { 
        status, 
        resolvedAt: status === 'resolved' ? new Date() : null,
        resolvedBy: status === 'resolved' ? req.userId : null
      },
      { new: true }
    );
    res.json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ============ STATS GÉNÉRAUX ============
router.get('/stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [totalUsers, totalSellers, totalProducts, totalOrders, pendingProducts, reportedUsers] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'seller' }),
      Product.countDocuments(),
      Order.countDocuments(),
      Product.countDocuments({ isApproved: false, isActive: true }),
      User.countDocuments({ reportCount: { $gte: 3 } })
    ]);
    
    const revenue = await Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    res.json({
      totalUsers,
      totalSellers,
      totalProducts,
      totalOrders,
      totalRevenue: revenue[0]?.total || 0,
      pendingProducts,
      pendingPayouts: 0,
      reportedUsers
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ============ PRODUITS ============
// Tous les produits
router.get('/products', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const products = await Product.find()
      .populate('sellerId', 'name email')
      .populate('category', 'name')
      .sort('-createdAt');
    res.json(products.map(p => ({
      _id: p._id,
      name: p.name,
      category: p.category?.name || p.category || 'Non catégorisé',
      price: p.price,
      comparePrice: p.comparePrice,
      images: p.images,
      isApproved: p.isApproved,
      productType: p.productType,
      featured: p.featured,
      sellerName: p.sellerId?.name || 'Officiel',
      sellerEmail: p.sellerId?.email,
      rejectionReason: p.rejectionReason,
      createdAt: p.createdAt,
      brand: p.brand,
      sales: p.sales || 0,
      stock: p.stock || 0
    })));
  } catch (error) {
    console.error('Erreur produits:', error);
    res.status(500).json({ message: error.message });
  }
});

// Produits en attente
router.get('/products/pending', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const products = await Product.find({ isApproved: false, isActive: true })
      .populate('sellerId', 'name email')
      .populate('category', 'name')
      .sort('-createdAt');
    res.json(products.map(p => ({
      _id: p._id,
      name: p.name,
      category: p.category?.name || p.category || 'Non catégorisé',
      price: p.price,
      images: p.images,
      productType: p.productType,
      sellerName: p.sellerId?.name || 'Vendeur',
      sellerEmail: p.sellerId?.email,
      createdAt: p.createdAt
    })));
  } catch (error) {
    console.error('Erreur produits en attente:', error);
    res.status(500).json({ message: error.message });
  }
});

// Approuver un produit
router.put('/products/:id/approve', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { 
        isApproved: true, 
        moderatedBy: req.userId, 
        moderatedAt: Date.now(),
        rejectionReason: ''
      },
      { new: true }
    );
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Refuser un produit avec raison
router.put('/products/:id/reject', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { reason } = req.body;
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { 
        isApproved: false, 
        isActive: false,
        rejectionReason: reason,
        moderatedBy: req.userId,
        moderatedAt: Date.now()
      },
      { new: true }
    );
    res.json(product);
  } catch (error) {
    console.error('Erreur refus produit:', error);
    res.status(500).json({ message: error.message });
  }
});

// Mettre en avant un produit
router.put('/products/:id/feature', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { featured } = req.body;
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { featured },
      { new: true }
    );
    res.json(product);
  } catch (error) {
    console.error('Erreur mise en avant:', error);
    res.status(500).json({ message: error.message });
  }
});

// Suppression simple (désactivation)
router.delete('/products/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    res.json({ message: 'Produit désactivé' });
  } catch (error) {
    console.error('Erreur désactivation:', error);
    res.status(500).json({ message: error.message });
  }
});

// Suppression définitive
router.delete('/products/:id/permanent', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: 'Produit supprimé définitivement' });
  } catch (error) {
    console.error('Erreur suppression définitive:', error);
    res.status(500).json({ message: error.message });
  }
});

// Statistiques du catalogue
router.get('/products/catalog-stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [totalProducts, approvedProducts, pendingProducts, featuredProducts, officialProducts, sellerProducts] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ isApproved: true, isActive: true }),
      Product.countDocuments({ isApproved: false, isActive: true }),
      Product.countDocuments({ featured: true, isApproved: true }),
      Product.countDocuments({ productType: 'official', isApproved: true }),
      Product.countDocuments({ productType: 'seller', isApproved: true })
    ]);

    res.json({
      totalProducts,
      approvedProducts,
      pendingProducts,
      featuredProducts,
      officialProducts,
      sellerProducts,
      approvalRate: totalProducts ? ((approvedProducts / totalProducts) * 100).toFixed(1) : 0
    });
  } catch (error) {
    console.error('Erreur stats catalogue:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ CATÉGORIES ============
// Toutes les catégories
router.get('/categories', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const categories = await Category.find()
      .sort({ displayOrder: 1, name: 1 })
      .populate('parentCategory', 'name');
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Créer une catégorie
router.post('/categories', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, image, parentCategory, displayOrder, featured } = req.body;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const existingCategory = await Category.findOne({ slug });
    if (existingCategory) {
      return res.status(400).json({ message: 'Cette catégorie existe déjà' });
    }

    const category = new Category({
      name,
      slug,
      description,
      image,
      parentCategory: parentCategory || null,
      displayOrder: displayOrder || 0,
      featured: featured || false
    });

    await category.save();
    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Modifier une catégorie
router.put('/categories/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, image, parentCategory, displayOrder, isActive, featured } = req.body;
    const updateData = {
      name,
      description,
      image,
      parentCategory: parentCategory || null,
      displayOrder: displayOrder || 0,
      isActive,
      featured,
      updatedAt: Date.now()
    };

    if (name && name !== req.body.originalName) {
      updateData.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }

    const category = await Category.findByIdAndUpdate(req.params.id, updateData, { new: true });
    res.json(category);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Supprimer une catégorie
router.delete('/categories/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    await Category.findByIdAndDelete(req.params.id);
    res.json({ message: 'Catégorie supprimée' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ============ UTILISATEURS ============
// GET - Récupérer tous les utilisateurs (pour admin)
router.get('/users', authMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const users = await User.find({}).select('-password');
    console.log(`🟢 [ADMIN] ${users.length} utilisateurs récupérés`);
    res.json(users);
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ RÉCUPÉRER UN UTILISATEUR PAR ID ============
router.get('/users/:id', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    res.json(user);
  } catch (error) {
    console.error('Erreur récupération utilisateur:', error);
    res.status(500).json({ message: error.message });
  }
});

router.put('/users/:id/suspend', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    ).select('-password');
    res.json(user);
  } catch (error) {
    console.error('Erreur suspension:', error);
    res.status(500).json({ message: error.message });
  }
});

router.put('/users/:id/activate', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: true },
      { new: true }
    ).select('-password');
    res.json(user);
  } catch (error) {
    console.error('Erreur activation:', error);
    res.status(500).json({ message: error.message });
  }
});

router.put('/users/:id/role', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { role } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select('-password');
    res.json(user);
  } catch (error) {
    console.error('Erreur changement rôle:', error);
    res.status(500).json({ message: error.message });
  }
});

router.delete('/users/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Utilisateur supprimé' });
  } catch (error) {
    console.error('Erreur suppression utilisateur:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ COMMANDES ============
router.get('/orders', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('userId', 'name email')
      .sort('-createdAt');
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/orders/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { orderStatus: status },
      { new: true }
    );
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/orders/:id/cancel', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { orderStatus: 'cancelled' },
      { new: true }
    );
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ============ VENDEURS ============
router.get('/sellers', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const sellers = await User.find({ role: 'seller' }).select('-password');
    res.json(sellers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/sellers/:id/verify', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const seller = await User.findByIdAndUpdate(
      req.params.id,
      { 'sellerInfo.isVerified': true },
      { new: true }
    ).select('-password');
    res.json(seller);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/sellers/:id/payout', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { amount } = req.body;
    res.json({ success: true, message: `Paiement de ${amount}€ effectué` });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ============ RAPPORTS ============
router.get('/reports/sales', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { period } = req.query;
    // Reuse sales-data logic
    const now = new Date();
    let groupFormat = '%Y-%m-%d';
    let dateRange = new Date(now); dateRange.setMonth(now.getMonth() - 1);
    if (period === 'week')    { dateRange = new Date(now); dateRange.setDate(now.getDate() - 7); }
    else if (period === 'year') { groupFormat = '%Y-%m'; dateRange = new Date(now); dateRange.setFullYear(now.getFullYear() - 1); }
    else if (period === 'quarter') { dateRange = new Date(now); dateRange.setMonth(now.getMonth() - 3); }
    const sales = await Order.aggregate([
      { $match: { createdAt: { $gte: dateRange }, orderStatus: { $ne: 'cancelled' } } },
      { $group: { _id: { $dateToString: { format: groupFormat, date: '$createdAt' } }, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);
    res.json(sales.map(s => ({ label: s._id, revenue: s.revenue, orders: s.orders })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/reports/categories', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const categories = await Product.aggregate([
      { $group: { _id: '$category', value: { $sum: 1 } } }
    ]);
    res.json(categories.map(c => ({ name: c._id || 'Non catégorisé', value: c.value })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/reports/top-sellers', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Transaction = require('../models/Transaction');
    const sellerStats = await Transaction.aggregate([
      {$match: { type: 'order_payment', status: 'completed' } },
      {$lookup: { from: 'orders', localField: 'orderId', foreignField: '_id', as: 'order' } },
      {$unwind: { path: '\$order', preserveNullAndEmpty: false } },
      {$unwind: { path: '\$order.items', preserveNullAndEmpty: false } },
      {$group: {
          _id: '\$order.items.sellerId',
          revenue: {$sum: { $multiply: ['\$order.items.price', '\$order.items.quantity'] } },
          orders:  {$addToSet: '\$orderId' }
      }},
      { $project: { revenue: 1, orders: {$size: '\$orders' } } },
      { $sort: { revenue: -1 } },
      { $limit: 10 }
    ]);
    const sellerIds = sellerStats.map(s => s._id).filter(Boolean);
    const users = await User.find({ _id: { $in: sellerIds } }, 'name email storeName');
    const userMap = new Map(users.map(u => [u._id.toString(), u]));
    res.json(sellerStats.map(s => ({
      _id:     s._id,
      name:    userMap.get(s._id?.toString())?.name || userMap.get(s._id?.toString())?.storeName || 'Vendeur',
      revenue: s.revenue,
      orders:  s.orders
    })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/reports/export', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { format, period } = req.query;
    const orders = await Order.find().populate('userId', 'name email');
    
    if (format === 'csv') {
      let csv = "Order Number,Date,Client,Amount,Status\n";
      orders.forEach(order => {
        csv += `${order.orderNumber},${order.createdAt},${order.userId?.name || 'N/A'},${order.totalAmount},${order.orderStatus}\n`;
      });
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=rapport_${period}.csv`);
      return res.send(csv);
    }
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ============ TABLEAU DE BORD ============
router.get('/sales-data', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { period } = req.query;
    let groupFormat;
    let dateRange;
    const now = new Date();
    
    switch(period) {
      case 'week':
        groupFormat = '%Y-%m-%d';
        dateRange = new Date(now.setDate(now.getDate() - 7));
        break;
      case 'year':
        groupFormat = '%Y-%m';
        dateRange = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default:
        groupFormat = '%Y-%m-%d';
        dateRange = new Date(now.setMonth(now.getMonth() - 30));
    }
    
    const sales = await Order.aggregate([
      { $match: { createdAt: { $gte: dateRange }, orderStatus: { $ne: 'cancelled' } } },
      { $group: { 
        _id: { $dateToString: { format: groupFormat, date: "$createdAt" } },
        revenue: { $sum: "$totalAmount" },
        orders: { $sum: 1 }
      }},
      { $sort: { _id: 1 } }
    ]);
    
    res.json(sales.map(s => ({ 
      label: s._id, 
      revenue: s.revenue, 
      orders: s.orders 
    })));
  } catch (error) {
    console.error('Erreur sales-data:', error);
    res.status(500).json({ message: error.message });
  }
});

router.get('/predictions', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const last6Months = await Order.aggregate([
      { $match: { createdAt: { $gte: new Date(new Date().setMonth(new Date().getMonth() - 6)) }, orderStatus: { $ne: 'cancelled' } } },
      { $group: { _id: { $month: "$createdAt" }, total: { $sum: "$totalAmount" } } }
    ]);
    
    const avgGrowth = 1.12;
    const lastMonthTotal = last6Months[last6Months.length - 1]?.total || 0;
    const nextQuarter = Math.round(lastMonthTotal * 3 * avgGrowth);

    const topCategory = await Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 1 }
    ]);
    
    res.json({
      nextQuarter,
      growth: 12.4,
      topCategory: topCategory[0]?._id || 'Pièces moteur',
      categoryGrowth: 22,
      confidence: 94,
      chartData: [
        { month: 'Oct', predicted: Math.round(lastMonthTotal * 0.95) },
        { month: 'Nov', predicted: Math.round(lastMonthTotal * 1.05) },
        { month: 'Dec', predicted: Math.round(lastMonthTotal * 1.12) }
      ]
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/top-products', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const topProducts = await Product.find({ sales: { $gt: 0 } })
      .sort({ sales: -1 })
      .limit(10)
      .populate('sellerId', 'name');
    
    res.json(topProducts.map(p => ({
      _id: p._id,
      name: p.name,
      category: p.category,
      sales: p.sales,
      revenue: p.price * p.sales,
      sellerName: p.sellerId?.name || 'Officiel'
    })));
  } catch (error) {
    console.error('Erreur top-products:', error);
    res.status(500).json({ message: error.message });
  }
});

router.get('/recent-transactions', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const transactions = await Order.find()
      .populate('userId', 'name email')
      .sort('-createdAt')
      .limit(10);
    res.json(transactions.map(t => ({
      _id: t._id,
      orderNumber: t.orderNumber,
      totalAmount: t.totalAmount,
      orderStatus: t.orderStatus,
      createdAt: t.createdAt,
      userName: t.userId?.name,
      userEmail: t.userId?.email
    })));
  } catch (error) {
    console.error('Erreur recent-transactions:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ ANNONCES ============
router.get('/announcements', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const announcements = await Announcement.find().sort('-createdAt');
    res.json(announcements);
  } catch (error) {
    console.error('Erreur GET announcements:', error);
    res.status(500).json({ message: error.message });
  }
});

router.post('/announcements', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { title, content, type, isActive, productId, productName } = req.body;
    
    const announcement = new Announcement({
      title,
      content,
      type: type || 'info',
      isActive: isActive !== undefined ? isActive : true,
      productId: productId || null,
      productName: productName || ''
    });
    
    await announcement.save();
    res.status(201).json(announcement);
  } catch (error) {
    console.error('Erreur POST announcement:', error);
    res.status(500).json({ message: error.message });
  }
});

router.put('/announcements/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { title, content, type, isActive, productId, productName } = req.body;
    
    const announcement = await Announcement.findByIdAndUpdate(
      req.params.id,
      { 
        title, 
        content, 
        type, 
        isActive, 
        productId: productId || null, 
        productName: productName || '',
        updatedAt: Date.now()
      },
      { new: true }
    );
    
    if (!announcement) {
      return res.status(404).json({ message: 'Annonce non trouvée' });
    }
    
    res.json(announcement);
  } catch (error) {
    console.error('Erreur PUT announcement:', error);
    res.status(500).json({ message: error.message });
  }
});

router.put('/announcements/:id/toggle', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { isActive } = req.body;
    
    const announcement = await Announcement.findByIdAndUpdate(
      req.params.id,
      { isActive, updatedAt: Date.now() },
      { new: true }
    );
    
    if (!announcement) {
      return res.status(404).json({ message: 'Annonce non trouvée' });
    }
    
    res.json(announcement);
  } catch (error) {
    console.error('Erreur TOGGLE announcement:', error);
    res.status(500).json({ message: error.message });
  }
});

router.delete('/announcements/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const announcement = await Announcement.findByIdAndDelete(req.params.id);
    
    if (!announcement) {
      return res.status(404).json({ message: 'Annonce non trouvée' });
    }
    
    res.json({ message: 'Annonce supprimée' });
  } catch (error) {
    console.error('Erreur DELETE announcement:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ MES COMMANDES (admin en tant que vendeur) ============
router.get('/my-orders', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Récupérer les commandes où l'admin est le vendeur
    const orders = await Order.find({
      'items.sellerId': req.userId
    }).sort({ createdAt: -1 }).populate('userId', 'name email phone');
    
    const enrichedOrders = orders.map(order => ({
      ...order.toObject(),
      userName: order.userId?.name || 'Client',
      userEmail: order.userId?.email,
      userPhone: order.userId?.phone
    }));
    
    res.json(enrichedOrders);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

router.put('/my-orders/:orderId/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const { orderId } = req.params;
    
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    // ✅ Vérifier que la commande contient un produit de l'admin
    const isAdminSeller = order.items.some(item => item.sellerId && item.sellerId.toString() === req.userId);
    if (!isAdminSeller) {
      return res.status(403).json({ message: 'Vous ne pouvez pas modifier cette commande' });
    }
    
    order.orderStatus = status;
    await order.save();
    
    // Notification au client
    const Notification = require('../models/Notification');
    const notification = new Notification({
      userId: order.userId,
      title: `Commande ${status === 'shipped' ? 'expédiée' : status}`,
      message: `Votre commande ${order.orderNumber} est maintenant ${status}`,
      type: 'order',
      metadata: { orderId: order._id, orderNumber: order.orderNumber, status }
    });
    await notification.save();
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('order-status-updated', { orderId: order._id, status });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

router.put('/my-orders/:orderId/cancel', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    // ✅ Vérifier que la commande contient un produit de l'admin
    const isAdminSeller = order.items.some(item => item.sellerId && item.sellerId.toString() === req.userId);
    if (!isAdminSeller) {
      return res.status(403).json({ message: 'Vous ne pouvez pas annuler cette commande' });
    }
    
    if (order.orderStatus === 'delivered') {
      return res.status(400).json({ message: 'Une commande livrée ne peut pas être annulée' });
    }
    
    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    await order.save();
    
    // Restaurer les stocks
    const Product = require('../models/Product');
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: item.quantity }
      });
    }
    
    // Notification au client
    const Notification = require('../models/Notification');
    const notification = new Notification({
      userId: order.userId,
      title: 'Commande annulée',
      message: `Votre commande ${order.orderNumber} a été annulée`,
      type: 'order',
      metadata: { orderId: order._id, orderNumber: order.orderNumber }
    });
    await notification.save();
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('order-cancelled', { orderId: order._id });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ DEMANDES VENDEUR ============
router.get('/seller-requests', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const requests = await User.find({ 
      'sellerRequest.status': 'pending',
      role: 'user'  // Seulement les clients (pas les admins)
    }).select('-password').sort('-sellerRequest.requestedAt');
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Dans admin.js, modifiez la route d'approbation
router.put('/seller-requests/:id/approve', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Changer le rôle en vendeur
    user.role = 'seller';
    user.sellerRequest.status = 'approved';
    user.sellerRequest.reviewedAt = Date.now();
    
    // Transférer les infos de la boutique
    user.sellerInfo = {
      storeName: user.sellerRequest.storeName,
      storeDescription: user.sellerRequest.storeDescription,
      isVerified: true,
      totalEarnings: 0,
      pendingPayout: 0
    };
    
    await user.save();
    
    // ✅ CRÉER UNE NOTIFICATION POUR LE CLIENT
    const Notification = require('../models/Notification');
    const notification = new Notification({
      userId: user._id,
      title: '✅ Demande approuvée !',
      message: `Félicitations ! Vous êtes maintenant vendeur sur Velvet. Vous pouvez commencer à vendre vos produits.`,
      type: 'seller_approval',
      isRead: false,
      metadata: { 
        sellerStatus: 'approved',
        storeName: user.sellerRequest.storeName
      }
    });
    await notification.save();
    
    // Émettre via socket pour notification en temps réel
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${user._id}`).emit('new-notification', {
        title: '✅ Demande approuvée !',
        message: 'Vous êtes maintenant vendeur sur Velvet'
      });
    }
    
    res.json({ message: 'Demande approuvée, l\'utilisateur est maintenant vendeur' });
  } catch (error) {
    console.error('Erreur approbation:', error);
    res.status(500).json({ message: error.message });
  }
});

// Modifiez la route de refus
// backend/routes/admin.js - Modifiez la route de refus
router.put('/seller-requests/:id/reject', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { reason } = req.body;
    console.log('🔵 [ADMIN] Refus demande pour userId:', req.params.id);
    console.log('🔵 [ADMIN] Raison:', reason);
    
    const user = await User.findById(req.params.id);
    if (!user) {
      console.log('🔴 [ADMIN] Utilisateur non trouvé');
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    console.log('🔵 [ADMIN] Utilisateur trouvé:', user.email);
    
    user.sellerRequest.status = 'rejected';
    user.sellerRequest.reviewedAt = Date.now();
    user.sellerRequest.rejectionReason = reason || '';
    await user.save();
    
    console.log('✅ [ADMIN] Statut mis à jour dans User');
    
    // ✅ CRÉER UNE NOTIFICATION POUR LE CLIENT
    const Notification = require('../models/Notification');
    
    const notification = new Notification({
      userId: user._id,
      title: '❌ Demande refusée',
      message: reason 
        ? `Votre demande pour devenir vendeur a été refusée. Raison : ${reason}`
        : `Votre demande pour devenir vendeur a été refusée. Contactez l'administrateur pour plus d'informations.`,
      type: 'seller_rejection',
      isRead: false,
      metadata: { 
        sellerStatus: 'rejected',
        rejectionReason: reason || ''
      }
    });
    
    await notification.save();
    console.log('✅ [ADMIN] Notification créée avec ID:', notification._id);
    
    // Émettre via socket pour notification en temps réel
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${user._id}`).emit('new-notification', {
        id: notification._id,
        title: '❌ Demande refusée',
        message: reason || 'Votre demande a été refusée'
      });
      console.log('✅ [ADMIN] Notification émise via socket');
    }
    
    res.json({ message: 'Demande refusée' });
  } catch (error) {
    console.error('🔴 [ADMIN] Erreur refus:', error);
    res.status(500).json({ message: error.message });
  }
});

router.get('/seller-requests/count', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const count = await User.countDocuments({ 
      'sellerRequest.status': 'pending',
      role: 'user'
    });
    res.json({ count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Compter les demandes en attente
router.get('/seller-requests/count', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const count = await User.countDocuments({ 
      'sellerRequest.status': 'pending',
      role: 'user'
    });
    res.json({ count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Récupérer les produits de l'admin (ses propres produits)
router.get('/my-products-list', authMiddleware, adminMiddleware, async (req, res) => {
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

// ============ MESSAGERIE ============
router.get('/conversations', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Message = require('../models/Message');
    
    // Récupérer tous les utilisateurs qui ont au moins un message
    const conversations = await Message.aggregate([
      { $group: { 
        _id: '$userId', 
        lastMessage: { $last: '$content' }, 
        lastMessageTime: { $last: '$createdAt' },
        unreadCount: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } }
      }},
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $project: {
        userId: '$_id',
        userName: { $arrayElemAt: ['$user.name', 0] },
        userEmail: { $arrayElemAt: ['$user.email', 0] },
        userType: { $arrayElemAt: ['$user.role', 0] },
        userAvatar: { $arrayElemAt: ['$user.avatar', 0] }, // Ajout de l'avatar
        lastMessage: 1,
        lastMessageTime: 1,
        unreadCount: 1
      }},
      { $sort: { lastMessageTime: -1 } }
    ]);
    
    res.json(conversations);
  } catch (error) {
    console.error('Erreur GET conversations:', error);
    res.status(500).json({ message: error.message });
  }
});

router.get('/conversations/:id/messages', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Message = require('../models/Message');
    const messages = await Message.find({ userId: req.params.id }).sort('createdAt');
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/conversations/:id/messages', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Message = require('../models/Message');
    const message = new Message({
      userId: req.params.id,
      content: req.body.message,
      isAdmin: true,
      sender: 'admin',
      isRead: false,
      createdAt: new Date()
    });
    await message.save();
    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/conversations/:id/read', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Message = require('../models/Message');
    await Message.updateMany(
      { userId: req.params.id, isAdmin: false, isRead: false },
      { isRead: true }
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/conversations/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Message = require('../models/Message');
    await Message.deleteMany({ userId: req.params.id });
    res.json({ message: 'Conversation supprimée' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Démarrer une nouvelle conversation
router.post('/conversations/start', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { userId, message } = req.body;
    const Message = require('../models/Message');
    
    const newMessage = new Message({
      userId: userId,
      content: message,
      isAdmin: true,
      sender: 'admin',
      isRead: false,
      createdAt: new Date()
    });
    
    await newMessage.save();
    res.status(201).json(newMessage);
  } catch (error) {
    console.error('Erreur création conversation:', error);
    res.status(500).json({ message: error.message });
  }
});

// Statistiques clients
router.get('/customer-stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const now = new Date();
    const lastMonth = new Date(now.setMonth(now.getMonth() - 1));
    
    const newCustomers = await User.aggregate([
      { $match: { createdAt: { $gte: lastMonth }, role: 'user' } },
      { $group: { _id: { $dayOfMonth: "$createdAt" }, count: { $sum: 1 } } }
    ]);
    
    const newCount = await User.countDocuments({ role: 'user', createdAt: { $gte: lastMonth } });
    const returningCount = await User.countDocuments({ role: 'user', createdAt: { $lt: lastMonth } });
    
    res.json({ newCustomers, newCount, returningCount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Statistiques quotidiennes
router.get('/daily-stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const stats = await Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      { $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        revenue: { $sum: "$totalAmount" },
        orders: { $sum: 1 }
      }},
      { $sort: { _id: 1 } },
      { $limit: 30 }
    ]);
    
    res.json(stats.map(s => ({ date: s._id, revenue: s.revenue, orders: s.orders })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ============ GESTION DES PAIEMENTS VENDEURS ============

// Récupérer les transactions d'un vendeur
router.get('/sellers/:id/transactions', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Transaction = require('../models/Transaction');
    const transactions = await Transaction.find({ sellerId: req.params.id }).sort('-createdAt');
    console.log(`🔍 Transactions pour seller ${req.params.id} : ${transactions.length}`);
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Récupérer toutes les transactions
router.get('/transactions', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Transaction = require('../models/Transaction');
    const { status, type, startDate, endDate } = req.query;
    let query = {};
    if (status) query.status = status;
    if (type) query.type = type;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }
    const transactions = await Transaction.find(query)
      .populate('sellerId', 'name email')
      .populate('processedBy', 'name')
      .sort('-createdAt');
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/sellers/:id/process-payout', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { amount, paymentMethod, paymentDetails, description } = req.body;
    const Transaction = require('../models/Transaction');
    const seller = await User.findById(req.params.id);
    
    if (!seller) return res.status(404).json({ message: 'Vendeur non trouvé' });
    
    const availableEarnings = seller.sellerInfo?.totalEarnings || 0;
    if (amount > availableEarnings) {
      return res.status(400).json({ message: 'Montant supérieur aux gains disponibles' });
    }
    
    // Gains déjà nets → commission = 0
    const transaction = new Transaction({
      sellerId: seller._id,
      sellerName: seller.name,
      sellerEmail: seller.email,
      amount: amount,
      commission: 0,
      netAmount: amount,
      type: 'seller_payout',   // ✅
      status: 'processing',
      paymentMethod: paymentMethod || 'simulation',
      paymentDetails: paymentDetails || {},
      description: description || `Paiement vendeur ${seller.name}`,
      processedBy: req.userId,
      processedAt: new Date()
    });
    
    await transaction.save();
    await User.findByIdAndUpdate(seller._id, {
      $inc: { 'sellerInfo.totalEarnings': -amount, 'sellerInfo.totalPayouts': amount }
    });
    
    const io = req.app.get('io');
    if (io) io.to(`user_${seller._id}`).emit('seller-payout-created', transaction);
    
    res.json({ success: true, transaction });
  } catch (error) {
    console.error('Erreur paiement:', error);
    res.status(500).json({ message: error.message });
  }
});

// Confirmer un paiement (simulation)
router.put('/transactions/:id/confirm', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Transaction = require('../models/Transaction');
    const transaction = await Transaction.findByIdAndUpdate(
      req.params.id,
      { 
        status: 'completed',
        notes: req.body.notes || 'Paiement confirmé'
      },
      { new: true }
    );
    res.json({ success: true, transaction });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Annuler un paiement
router.put('/transactions/:id/cancel', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Transaction = require('../models/Transaction');
    const transaction = await Transaction.findById(req.params.id);
    
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction non trouvée' });
    }
    
    // Rembourser les gains au vendeur
    const seller = await User.findById(transaction.sellerId);
    if (seller) {
      seller.sellerInfo.totalEarnings = (seller.sellerInfo.totalEarnings || 0) + transaction.amount;
      await seller.save();
    }
    
    transaction.status = 'cancelled';
    transaction.notes = req.body.notes || 'Paiement annulé';
    await transaction.save();
    
    res.json({ success: true, transaction });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Statistiques des paiements
router.get('/payout-stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const Transaction = require('../models/Transaction');
    
    const [totalPaid, pendingPayouts, monthlyStats, sellerStats] = await Promise.all([
      Transaction.aggregate([
        { $match: { status: 'completed', type: 'payout' } },
        { $group: { _id: null, total: { $sum: '$amount' }, totalCommission: { $sum: '$commission' } } }
      ]),
      Transaction.aggregate([
        { $match: { status: { $in: ['pending', 'processing'] }, type: 'payout' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Transaction.aggregate([
        { $match: { status: 'completed', type: 'payout' } },
        { $group: { 
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }},
        { $sort: { _id: 1 } },
        { $limit: 12 }
      ]),
      Transaction.aggregate([
        { $match: { status: 'completed', type: 'payout' } },
        { $group: { 
          _id: '$sellerId',
          sellerName: { $first: '$sellerName' },
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }},
        { $sort: { total: -1 } },
        { $limit: 10 }
      ])
    ]);
    
    res.json({
      totalPaid: totalPaid[0]?.total || 0,
      totalCommission: totalPaid[0]?.totalCommission || 0,
      pendingPayouts: pendingPayouts[0]?.total || 0,
      monthlyStats,
      topSellers: sellerStats
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Statut des sauvegardes
router.get('/backup/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Logique pour récupérer le statut des sauvegardes
    res.json({ lastBackup: new Date(), size: '125 MB' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Créer une sauvegarde manuelle
router.post('/backup/create', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Logique pour créer une sauvegarde
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Vider le cache
router.post('/cache/clear', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Logique pour vider le cache
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/admin.js - Ajoutez cette route
router.get('/all-users', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const users = await User.find({ 
      _id: { $ne: req.userId },
      isActive: true 
    }).select('-password');
    console.log(`🔍 [all-users] ${users.length} utilisateurs trouvés (hors admin)`);
    res.json(users);
  } catch (error) {
    console.error('❌ Erreur all-users:', error);
    res.status(500).json({ message: error.message });
  }
});

// Dans backend/routes/admin.js - Ajoutez ces routes

// PUT - Ajouter un numéro de suivi
router.put('/my-orders/:orderId/tracking', authMiddleware, async (req, res) => {
  try {
    const { trackingNumber, carrier } = req.body;
    const { orderId } = req.params;
    
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    // ✅ Vérifier que la commande contient un produit de l'admin
    const isAdminSeller = order.items.some(item => item.sellerId && item.sellerId.toString() === req.userId);
    if (!isAdminSeller) {
      return res.status(403).json({ message: 'Vous ne pouvez pas modifier cette commande' });
    }
    
    order.trackingNumber = trackingNumber;
    order.carrier = carrier || 'Colissimo';
    order.orderStatus = 'shipped';
    order.shippedAt = new Date();
    
    await order.save();
    
    // Notification au client
    const Notification = require('../models/Notification');
    const notification = new Notification({
      userId: order.userId,
      title: 'Commande expédiée',
      message: `Votre commande ${order.orderNumber} a été expédiée. Numéro de suivi: ${trackingNumber}`,
      type: 'order',
      metadata: { orderId: order._id, trackingNumber }
    });
    await notification.save();
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('order-shipped', { orderId: order._id, trackingNumber, carrier });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Marquer comme livrée
router.put('/my-orders/:orderId/deliver', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    order.orderStatus = 'delivered';
    order.deliveredAt = new Date();
    await order.save();
    
    // Notification au client
    const Notification = require('../models/Notification');
    const notification = new Notification({
      userId: order.userId,
      title: 'Commande livrée',
      message: `Votre commande ${order.orderNumber} a été livrée avec succès`,
      type: 'order',
      metadata: { orderId: order._id }
    });
    await notification.save();
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('order-delivered', {
        orderId: order._id
      });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/admin.js - Ajoutez ces routes

// PUT - Mettre à jour la localisation du colis
router.put('/my-orders/:orderId/location', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { lat, lng, address, city } = req.body;
    
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    order.currentLocation = { lat, lng, address, city, updatedAt: new Date() };
    
    // Ajouter à l'historique
    order.trackingHistory.push({
      status: 'out_for_delivery',
      location: address || city,
      description: `Le colis est en cours de livraison à ${city || address}`,
      timestamp: new Date()
    });
    
    await order.save();
    
    // Notifier le client
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('location-updated', {
        orderId: order._id,
        location: { lat, lng, address, city }
      });
    }
    
    res.json({ success: true, currentLocation: order.currentLocation });
  } catch (error) {
    console.error('Erreur mise à jour localisation:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Toutes les localisations actives
router.get('/active-tracking', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const activeOrders = await Order.find({
      orderStatus: { $in: ['shipped', 'out_for_delivery'] }
    }).select('orderNumber orderStatus currentLocation trackingNumber shippingAddress');
    
    res.json(activeOrders);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/admin.js - Ajoutez cette route
router.get('/ml-predictions', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const SalesPredictor = require('../services/mlPredictions');
    const predictions = await SalesPredictor.predictSales(90);
    res.json(predictions);
  } catch (error) {
    console.error('Erreur ML:', error);
    res.status(500).json({ message: error.message });
  }
});

router.delete('/my-orders/:orderId/permanent', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    // Vérifier que la commande appartient bien à l'admin (en tant que vendeur)
    const isAdminSeller = order.items.some(item => item.sellerId && item.sellerId.toString() === req.userId);
    if (!isAdminSeller) {
      return res.status(403).json({ message: 'Vous ne pouvez pas supprimer cette commande' });
    }
    
    // Vérifier que la commande est annulée
    if (order.orderStatus !== 'cancelled') {
      return res.status(400).json({ message: 'Seules les commandes annulées peuvent être supprimées' });
    }
    
    await Order.findByIdAndDelete(orderId);
    res.json({ message: 'Commande supprimée définitivement' });
  } catch (error) {
    console.error('Erreur suppression commande:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ CHAT ADMIN (pour les vendeurs) ============

// GET - Récupérer toutes les conversations du vendeur (CORRIGÉ)
router.get('/chat/admin/conversations', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const Message = require('../models/Message');
    
    // Récupérer tous les utilisateurs avec qui le vendeur a échangé des messages
    // En tenant compte du format existant (userId pour le client, isAdmin pour identifier les messages admin)
    const conversations = await Message.aggregate([
      { 
        $match: { 
          $or: [
            { isAdmin: true, userId: { $exists: true } }, // Messages envoyés par admin
            { isAdmin: false, userId: req.userId } // Messages reçus par admin (quand le client a écrit à l'admin)
          ]
        }
      },
      { 
        $group: { 
          _id: { 
            $cond: [
              { $eq: ['$isAdmin', true] },
              '$userId',  // Si c'est un message admin, l'autre participant est le client (userId)
              { $cond: [
                  { $eq: ['$userId', req.userId] },
                  '$recipientId',  // Si le userId est l'admin, l'autre est recipientId
                  '$senderId'  // Sinon, l'autre est senderId
                ]
              }
            ]
          },
          lastMessage: { $last: '$content' },
          lastMessageTime: { $last: '$createdAt' },
          unreadCount: { 
            $sum: { 
              $cond: [
                { 
                  $and: [
                    { $eq: ['$isAdmin', false] },
                    { $eq: ['$isRead', false] }
                  ]
                }, 
                1, 
                0
              ]
            }
          }
        }
      },
      { 
        $lookup: { 
          from: 'users', 
          localField: '_id', 
          foreignField: '_id', 
          as: 'user' 
        } 
      },
      { 
        $project: {
          userId: '$_id',
          userName: { $arrayElemAt: ['$user.name', 0] },
          userEmail: { $arrayElemAt: ['$user.email', 0] },
          userAvatar: { $arrayElemAt: ['$user.avatar', 0] },
          userRole: { $arrayElemAt: ['$user.role', 0] },
          lastMessage: 1,
          lastMessageTime: 1,
          unreadCount: 1
        }
      },
      { $sort: { lastMessageTime: -1 } }
    ]);
    
    // Ajouter les clients qui ont commandé mais n'ont pas encore de conversation
    const orders = await Order.find({
      'items.sellerId': req.userId
    }).populate('userId', 'name email avatar role');
    
    const existingUserIds = new Set(conversations.map(c => c.userId?.toString()));
    
    orders.forEach(order => {
      if (order.userId && !existingUserIds.has(order.userId._id.toString())) {
        conversations.push({
          userId: order.userId._id,
          userName: order.userId.name,
          userEmail: order.userId.email,
          userAvatar: order.userId.avatar,
          userRole: order.userId.role,
          lastMessage: null,
          lastMessageTime: order.createdAt,
          unreadCount: 0
        });
      }
    });
    
    res.json(conversations);
  } catch (error) {
    console.error('Erreur GET conversations:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les messages d'une conversation
router.get('/chat/admin/conversations/:conversationId/messages', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const Message = require('../models/Message');
    const { conversationId } = req.params;
    
    const messages = await Message.find({
      $or: [
        { senderId: req.userId, recipientId: conversationId },
        { senderId: conversationId, recipientId: req.userId }
      ]
    }).sort('createdAt');
    
    // Marquer les messages comme lus
    await Message.updateMany(
      { 
        senderId: conversationId, 
        recipientId: req.userId, 
        isRead: false 
      },
      { isRead: true }
    );
    
    // Formater les messages pour le frontend
    const formattedMessages = messages.map(msg => ({
      _id: msg._id,
      content: msg.content,
      senderRole: msg.senderId === req.userId ? 'admin' : 'user',
      sender: msg.senderId === req.userId ? 'admin' : 'user',
      createdAt: msg.createdAt,
      isRead: msg.isRead
    }));
    
    res.json(formattedMessages);
  } catch (error) {
    console.error('Erreur GET messages:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les messages d'une conversation spécifique (CORRIGÉ)
router.get('/chat/admin/conversations/:userId/messages', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const Message = require('../models/Message');
    const { userId } = req.params;
    
    // Récupérer tous les messages échangés entre l'admin et ce client
    const messages = await Message.find({
      $or: [
        { isAdmin: true, userId: userId },  // Messages envoyés par admin à ce client
        { isAdmin: false, userId: req.userId }  // Messages reçus de ce client (quand isAdmin=false, userId est l'expéditeur)
      ]
    }).sort('createdAt');
    
    // Formater les messages
    const formattedMessages = messages.map(msg => ({
      _id: msg._id,
      content: msg.content,
      senderRole: msg.isAdmin ? 'admin' : 'user',
      sender: msg.isAdmin ? 'admin' : 'user',
      createdAt: msg.createdAt,
      isRead: msg.isRead
    }));
    
    // Marquer les messages non lus comme lus
    await Message.updateMany(
      { 
        isAdmin: false, 
        userId: req.userId,
        isRead: false 
      },
      { isRead: true }
    );
    
    res.json(formattedMessages);
  } catch (error) {
    console.error('Erreur GET messages:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Marquer les messages comme lus (CORRIGÉ)
router.put('/chat/admin/conversations/:userId/read', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const Message = require('../models/Message');
    const { userId } = req.params;
    
    // Marquer les messages reçus de ce client comme lus
    await Message.updateMany(
      { 
        isAdmin: false, 
        userId: req.userId,
        isRead: false 
      },
      { isRead: true }
    );
    
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur marquage lu:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Envoyer un message (CORRIGÉ)
router.post('/chat/admin/send/:userId', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const { userId } = req.params;
    const { message } = req.body;
    
    const Message = require('../models/Message');
    
    const newMessage = new Message({
      userId: userId,  // Le destinataire (client)
      content: message,
      isAdmin: true,
      sender: 'admin',
      isRead: false,
      createdAt: new Date()
    });
    
    await newMessage.save();
    
    // Notification en temps réel
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${userId}`).emit('new-message', {
        conversationId: req.userId,
        message: {
          _id: newMessage._id,
          content: message,
          senderRole: 'admin',
          createdAt: newMessage.createdAt
        }
      });
    }
    
    res.status(201).json(newMessage);
  } catch (error) {
    console.error('Erreur envoi message:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Démarrer une nouvelle conversation (CORRIGÉ)
router.post('/chat/admin/start', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const { userId, initialMessage } = req.body;
    
    const Message = require('../models/Message');
    
    if (initialMessage) {
      const newMessage = new Message({
        userId: userId,
        content: initialMessage,
        isAdmin: true,
        sender: 'admin',
        isRead: false,
        createdAt: new Date()
      });
      await newMessage.save();
    }
    
    res.status(201).json({ success: true, userId });
  } catch (error) {
    console.error('Erreur création conversation:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer tous les clients qui ont commandé chez le vendeur
router.get('/chat/admin/customers', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Récupérer les commandes où le vendeur a vendu des produits
    const orders = await Order.find({
      'items.sellerId': req.userId
    }).populate('userId', 'name email avatar role');
    
    const uniqueCustomers = new Map();
    
    orders.forEach(order => {
      if (order.userId && !uniqueCustomers.has(order.userId._id.toString())) {
        uniqueCustomers.set(order.userId._id.toString(), {
          userId: order.userId._id,
          userName: order.userId.name,
          userEmail: order.userId.email,
          userAvatar: order.userId.avatar,
          userRole: order.userId.role,
          lastOrderDate: order.createdAt
        });
      }
    });
    
    res.json(Array.from(uniqueCustomers.values()));
  } catch (error) {
    console.error('Erreur récupération clients:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET /admin/transactions
router.get('/admin/transactions', authMiddleware, adminMiddleware, async (req, res) => {
  let filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.type && req.query.type !== 'all') filter.type = req.query.type;
  if (req.query.startDate) filter.createdAt = { $gte: new Date(req.query.startDate) };
  if (req.query.endDate) filter.createdAt = { ...filter.createdAt, $lte: new Date(req.query.endDate) };

  const transactions = await Transaction.find(filter)
    .populate('sellerId', 'name email')
    .populate('buyerId', 'name email')
    .sort('-createdAt');
  res.json(transactions);
});

// GET /admin/payout-stats – version corrigée
router.get('/admin/payout-stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Total net versé aux vendeurs (seller_payout completes)
    const totalPaidAgg = await Transaction.aggregate([
      { $match: { type: 'seller_payout', status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$netAmount' } } }
    ]);
    const totalPaid = totalPaidAgg[0]?.total || 0;

    // Total des commissions perçues par la plateforme (order_payment completes)
    const totalCommissionAgg = await Transaction.aggregate([
      { $match: { type: 'order_payment', status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$commission' } } }
    ]);
    const totalCommission = totalCommissionAgg[0]?.total || 0;

    // Paiements en attente (seller_payout en cours)
    const pendingPayoutsAgg = await Transaction.aggregate([
      { $match: { type: 'seller_payout', status: { $in: ['pending', 'processing'] } } },
      { $group: { _id: null, total: { $sum: '$netAmount' } } }
    ]);
    const pendingPayouts = pendingPayoutsAgg[0]?.total || 0;

    // Évolution mensuelle des paiements versés
    const monthlyStats = await Transaction.aggregate([
      { $match: { type: 'seller_payout', status: 'completed' } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        total: { $sum: '$netAmount' }
      }},
      { $sort: { _id: 1 } }
    ]);

    // Top vendeurs payés (basé sur les seller_payout completes)
    const topSellers = await Transaction.aggregate([
      { $match: { type: 'seller_payout', status: 'completed' } },
      { $group: {
        _id: '$sellerId',
        total: { $sum: '$netAmount' },
        count: { $sum: 1 }
      }},
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'seller' } },
      { $unwind: { path: '$seller', preserveNullAndEmptyArrays: true } },
      { $project: { sellerName: { $ifNull: ['$seller.name', 'Inconnu'] }, total: 1, count: 1 } },
      { $sort: { total: -1 } },
      { $limit: 5 }
    ]);

    res.json({
      totalPaid,
      totalCommission,
      pendingPayouts,
      monthlyStats,
      topSellers
    });
  } catch (error) {
    console.error('Erreur payout-stats:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET /admin/sellers
router.get('/admin/sellers', authMiddleware, adminMiddleware, async (req, res) => {
  const sellers = await User.find({ role: 'seller' }).select('-password');
  res.json(sellers);
});

router.post('/admin/sellers/:sellerId/process-payout', authMiddleware, adminMiddleware, async (req, res) => {
  const { sellerId } = req.params;
  const { amount, paymentMethod, paymentDetails, description } = req.body;

  const seller = await User.findById(sellerId);
  if (!seller) return res.status(404).json({ message: 'Vendeur non trouvé' });

  // Vérifier s'il existe déjà un paiement en attente
  const existingPending = await Transaction.findOne({
    sellerId,
    type: 'seller_payout',
    status: { $in: ['pending', 'processing'] }
  });
  if (existingPending) {
    return res.status(400).json({ message: 'Un paiement est déjà en cours de traitement pour ce vendeur.' });
  }

  const currentEarnings = seller.sellerInfo?.totalEarnings || 0;
  if (amount > currentEarnings) {
    return res.status(400).json({ message: 'Montant supérieur aux gains disponibles' });
  }

  // ✅ Commission = 0 car totalEarnings est déjà net
  const commission = 0;
  const netAmount = amount;

  const transaction = new Transaction({
    sellerId: seller._id,
    sellerName: seller.name,
    sellerEmail: seller.email,
    amount: amount,
    commission: commission,
    netAmount: netAmount,
    type: 'seller_payout',
    status: 'processing',
    paymentMethod: paymentMethod || 'simulation',
    paymentDetails: paymentDetails || {},
    description: description || `Paiement des ventes du vendeur ${seller.name}`,
    processedBy: req.userId,
    processedAt: new Date()
  });
  await transaction.save();

  // ✅ Décrémenter les gains du vendeur (déjà nets)
  await User.findByIdAndUpdate(sellerId, {
    $inc: { 'sellerInfo.totalEarnings': -amount, 'sellerInfo.totalPayouts': amount }
  });

  const io = req.app.get('io');
  if (io) io.emit('new-transaction', transaction);

  res.json({ success: true, transaction });
});

// PUT /admin/transactions/:transactionId/confirm
// PUT /admin/transactions/:transactionId/confirm
router.put('/admin/transactions/:transactionId/confirm', authMiddleware, adminMiddleware, async (req, res) => {
  const tx = await Transaction.findById(req.params.transactionId);
  if (!tx) return res.status(404).json({ message: 'Transaction non trouvée' });
  if (tx.type !== 'seller_payout') {
    return res.status(400).json({ message: 'Seules les transactions de type seller_payout peuvent être confirmées' });
  }
  tx.status = 'completed';
  tx.completedAt = new Date();
  tx.metadata = { ...tx.metadata, notes: req.body.notes || '' };
  await tx.save();

  // ✅ Émettre un événement socket pour informer le vendeur
  const io = req.app.get('io');
  if (io) {
    // Récupérer les gains mis à jour du vendeur (facultatif)
    const seller = await User.findById(tx.sellerId);
    const updatedEarnings = seller?.sellerInfo?.totalEarnings || 0;
    io.to(`user_${tx.sellerId}`).emit('payout-updated', { 
      transaction: tx, 
      newEarnings: updatedEarnings 
    });
  }

  res.json({ success: true });
});

// PUT /admin/transactions/:transactionId/cancel
router.put('/admin/transactions/:transactionId/cancel', authMiddleware, adminMiddleware, async (req, res) => {
  const tx = await Transaction.findById(req.params.transactionId);
  if (!tx) return res.status(404).json({ message: 'Transaction non trouvée' });
  if (tx.status !== 'processing') {
    return res.status(400).json({ message: 'Seules les transactions en traitement peuvent être annulées' });
  }
  tx.status = 'cancelled';
  await tx.save();
  // Recréditer le vendeur
  await User.findByIdAndUpdate(tx.sellerId, {
    $inc: { 'sellerInfo.totalEarnings': tx.netAmount, 'sellerInfo.totalPayouts': -tx.netAmount }
  });
  res.json({ success: true });
});

// GET /admin/sellers/:sellerId/transactions
router.get('/admin/sellers/:sellerId/transactions', authMiddleware, adminMiddleware, async (req, res) => {
  const transactions = await Transaction.find({
    sellerId: req.params.sellerId
  }).sort('-createdAt');
  res.json(transactions);
});

router.get('/debug/all-transactions', authMiddleware, adminMiddleware, async (req, res) => {
  const all = await Transaction.find({});
  res.json(all);
});

router.get('/debug/order/:orderId', authMiddleware, adminMiddleware, async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  res.json({
    orderId: order._id,
    items: order.items.map(i => ({ name: i.name, sellerId: i.sellerId, price: i.price, quantity: i.quantity }))
  });
});


// ============ MESSAGERIE ADMIN ============

// Récupérer toutes les conversations où l'admin participe
router.get('/admin/messaging/conversations', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const adminId = req.userId;
    const conversations = await Conversation.find({
      'participants.userId': adminId
    }).sort('-updatedAt');

    const enriched = await Promise.all(conversations.map(async (conv) => {
      const other = conv.participants.find(p => p.userId.toString() !== adminId.toString());
      if (!other) return null;
      const user = await User.findById(other.userId).select('name email avatar role');
      if (!user) return null;

      const unreadCount = conv.messages.filter(m =>
        m.senderId && m.senderId.toString() !== adminId.toString() &&
        !m.readBy.includes(adminId)
      ).length;

      return {
        _id: conv._id,
        userId: user._id,
        userName: user.name,
        userEmail: user.email,
        userAvatar: user.avatar,
        userType: user.role,
        lastMessage: conv.lastMessage || '',
        lastMessageTime: conv.lastMessageTime || conv.updatedAt,
        unreadCount
      };
    }));

    res.json(enriched.filter(c => c !== null));
  } catch (error) {
    console.error('Erreur conversations admin:', error);
    res.status(500).json({ message: error.message });
  }
});

// Récupérer les messages d'une conversation avec un utilisateur
router.get('/admin/messaging/conversations/:userId/messages', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const adminId = req.userId;
    const { userId } = req.params;

    const conversation = await Conversation.findOne({
      'participants.userId': { $all: [adminId, userId] }
    });

    if (!conversation) return res.json([]);

    // Marquer comme lus
    let modified = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() === userId && !msg.readBy.includes(adminId)) {
        msg.readBy.push(adminId);
        modified = true;
      }
    });
    if (modified) await conversation.save();

    const formatted = conversation.messages.map(msg => ({
      _id: msg._id,
      content: msg.content,
      senderId: msg.senderId,
      senderRole: msg.senderRole,
      createdAt: msg.timestamp || msg.createdAt,
      type: msg.type || 'text',
      imageUrl: msg.imageUrl,
      productId: msg.productId,
      productName: msg.productName,
      productPrice: msg.productPrice
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Erreur messages conversation:', error);
    res.status(500).json({ message: error.message });
  }
});

// Envoyer un message de l'admin à un utilisateur
router.post('/admin/messaging/send/:userId', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const adminId = req.userId;
    const { userId } = req.params;
    const { message, type, imageUrl, productId, productName, productPrice } = req.body;

    const adminUser = await User.findById(adminId);
    const targetUser = await User.findById(userId);
    if (!adminUser || !targetUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }

    let conversation = await Conversation.findOne({
      'participants.userId': { $all: [adminId, userId] }
    });

    if (!conversation) {
      conversation = new Conversation({
        participants: [
          { userId: adminId, role: 'admin', name: adminUser.name, avatar: adminUser.avatar },
          { userId: userId, role: targetUser.role, name: targetUser.name, avatar: targetUser.avatar }
        ],
        messages: [],
        type: 'direct'
      });
    }

    const messageObj = {
      content: message,
      senderId: adminId,
      senderName: adminUser.name,
      senderRole: 'admin',
      timestamp: new Date(),
      readBy: [adminId],
      type: type || 'text'
    };
    if (type === 'image' && imageUrl) messageObj.imageUrl = imageUrl;
    if (type === 'product' && productId) {
      messageObj.productId = productId;
      messageObj.productName = productName;
      messageObj.productPrice = productPrice;
    }

    conversation.messages.push(messageObj);
    conversation.lastMessage = message;
    conversation.lastMessageTime = new Date();
    conversation.updatedAt = new Date();
    await conversation.save();

    // Notifier l'autre utilisateur via socket
    const io = req.app.get('io');
    if (io) {
  io.to(`user_${userId}`).emit('new-message', {
    conversationId: conversation._id,
    senderId: adminId,           // 👈 AJOUTER cette ligne
    message: {
      _id: messageObj._id,
      content: message,
      senderRole: 'admin',
      senderName: adminUser.name,
      timestamp: messageObj.timestamp
    }
  });
}

    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('Erreur envoi message admin:', error);
    res.status(500).json({ message: error.message });
  }
});

// Marquer une conversation comme lue (admin)
router.put('/admin/messaging/conversations/:userId/read', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const adminId = req.userId;
    const { userId } = req.params;

    const conversation = await Conversation.findOne({
      'participants.userId': { $all: [adminId, userId] }
    });

    if (!conversation) return res.json({ success: true });

    let modified = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() === userId && !msg.readBy.includes(adminId)) {
        msg.readBy.push(adminId);
        modified = true;
      }
    });
    if (modified) await conversation.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur marquage lu:', error);
    res.status(500).json({ message: error.message });
  }
});

// Supprimer une conversation (admin)
router.delete('/admin/messaging/conversations/:conversationId', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    await Conversation.findByIdAndDelete(conversationId);
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression conversation:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ PARAMÈTRES GÉNÉRAUX ============

// Récupérer les paramètres actuels
router.get('/settings', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    let settings = await Setting.findOne();
    if (!settings) {
      settings = await Setting.create({});
    }
    res.json(settings);
  } catch (error) {
    console.error('Erreur chargement paramètres:', error);
    res.status(500).json({ message: error.message });
  }
});

// Sauvegarder les paramètres
router.put('/settings', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    let settings = await Setting.findOne();
    if (!settings) {
      settings = new Setting();
    }
    Object.assign(settings, req.body);
    await settings.save();
    res.json(settings);
  } catch (error) {
    console.error('Erreur sauvegarde paramètres:', error);
    res.status(500).json({ message: error.message });
  }
});

// Réinitialiser les paramètres aux valeurs par défaut
router.post('/settings/reset', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    await Setting.deleteMany();
    const defaultSettings = new Setting();
    await defaultSettings.save();
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur réinitialisation:', error);
    res.status(500).json({ message: error.message });
  }
});

// Upload d'image (logo / favicon)
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/settings');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `setting-${unique}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 2 * 1024 * 1024 } });

router.post('/upload-image', authMiddleware, adminMiddleware, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Aucun fichier uploadé' });
  const url = `${req.protocol}://${req.get('host')}/uploads/settings/${req.file.filename}`;
  res.json({ url });
});

// ============ GESTION DES AVIS (REVIEWS) ============

// Récupérer tous les avis (avec pagination et filtres optionnels)
router.get('/reviews', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20, productId, minRating, status } = req.query;
    const filter = {};
    if (productId) filter.productId = productId;
    if (minRating) filter.rating = { $gte: parseInt(minRating) };
    if (status === 'pending') filter.isApproved = false;
    else if (status === 'approved') filter.isApproved = true;

    const reviews = await Review.find(filter)
      .populate('userId', 'name email')
      .populate('productId', 'name price images')
      .sort('-createdAt')
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    const total = await Review.countDocuments(filter);

    res.json({
      reviews,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    console.error('Erreur récupération avis:', error);
    res.status(500).json({ message: error.message });
  }
});

// Récupérer un avis spécifique
router.get('/reviews/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const review = await Review.findById(req.params.id)
      .populate('userId', 'name email')
      .populate('productId', 'name price images');
    if (!review) return res.status(404).json({ message: 'Avis non trouvé' });
    res.json(review);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Approuver un avis (le rendre visible)
router.put('/reviews/:id/approve', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { isApproved: true, approvedAt: new Date(), approvedBy: req.userId },
      { new: true }
    );
    if (!review) return res.status(404).json({ message: 'Avis non trouvé' });
    res.json(review);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Masquer / désapprouver un avis
router.put('/reviews/:id/hide', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { isApproved: false, hiddenAt: new Date(), hiddenBy: req.userId },
      { new: true }
    );
    if (!review) return res.status(404).json({ message: 'Avis non trouvé' });
    res.json(review);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Supprimer un avis (définitif)
router.delete('/reviews/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) return res.status(404).json({ message: 'Avis non trouvé' });
    res.json({ message: 'Avis supprimé avec succès' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Statistiques globales des avis
router.get('/reviews/stats/summary', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const total = await Review.countDocuments();
    const average = await Review.aggregate([
      { $group: { _id: null, avgRating: { $avg: '$rating' } } }
    ]);
    const byRating = await Review.aggregate([
      { $group: { _id: '$rating', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);
    const pending = await Review.countDocuments({ isApproved: false });
    res.json({
      total,
      averageRating: average[0]?.avgRating || 0,
      byRating,
      pending
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});



module.exports = router;