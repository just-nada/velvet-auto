const express = require('express');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Category = require('../models/Category');
const authMiddleware = require('../middleware/auth');
const Announcement = require('../models/Announcement');
const router = express.Router();

// Middleware admin
const adminMiddleware = (req, res, next) => {
  if (req.userRole !== 'admin') {
    return res.status(403).json({ message: 'Accès admin requis' });
  }
  next();
};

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
    res.json([]);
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
    const sellers = await User.find({ role: 'seller' })
      .sort('-sellerInfo.totalEarnings')
      .limit(10);
    res.json(sellers);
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
    
    order.orderStatus = status;
    
    if (status === 'shipped' && !order.trackingNumber) {
      order.trackingNumber = 'TRK-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
      order.shippedAt = new Date();
    }
    
    if (status === 'delivered') {
      order.deliveredAt = new Date();
    }
    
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
      io.to(`user_${order.userId}`).emit('order-status-updated', {
        orderId: order._id,
        status,
        trackingNumber: order.trackingNumber
      });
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
      io.to(`user_${order.userId}`).emit('order-cancelled', {
        orderId: order._id,
        orderNumber: order.orderNumber
      });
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
    
    res.json({ message: 'Demande approuvée, l\'utilisateur est maintenant vendeur' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/seller-requests/:id/reject', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { reason } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    user.sellerRequest.status = 'rejected';
    user.sellerRequest.reviewedAt = Date.now();
    user.sellerRequest.rejectionReason = reason || '';
    await user.save();
    
    res.json({ message: 'Demande refusée' });
  } catch (error) {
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

// Traitement d'un paiement (simulation)
router.post('/sellers/:id/process-payout', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { amount, paymentMethod, paymentDetails, description } = req.body;
    const Transaction = require('../models/Transaction');
    const seller = await User.findById(req.params.id);
    
    if (!seller) {
      return res.status(404).json({ message: 'Vendeur non trouvé' });
    }
    
    // Vérifier que le montant ne dépasse pas les gains disponibles
    const availableEarnings = seller.sellerInfo?.totalEarnings || 0;
    if (amount > availableEarnings) {
      return res.status(400).json({ message: 'Montant supérieur aux gains disponibles' });
    }
    
    // Commission du site (exemple: 15%)
    const commissionRate = 0.15;
    const commission = amount * commissionRate;
    const netAmount = amount - commission;
    
    // Créer la transaction
    const transaction = new Transaction({
      sellerId: seller._id,
      sellerName: seller.name,
      sellerEmail: seller.email,
      amount: amount,
      commission: commission,
      netAmount: netAmount,
      type: 'payout',
      status: 'processing',
      paymentMethod: paymentMethod || 'simulation',
      paymentDetails: paymentDetails || {},
      description: description || `Paiement des ventes du vendeur ${seller.name}`,
      processedBy: req.userId,
      processedAt: new Date()
    });
    
    await transaction.save();
    
    // Mettre à jour les gains du vendeur
    seller.sellerInfo.totalEarnings = availableEarnings - amount;
    seller.sellerInfo.pendingPayout = (seller.sellerInfo.pendingPayout || 0) - amount;
    await seller.save();
    
    res.json({ 
      success: true, 
      transaction,
      message: 'Paiement initié avec succès'
    });
  } catch (error) {
    console.error('Erreur traitement paiement:', error);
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
router.get('/all-users', authMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Récupérer TOUS les utilisateurs sauf l'admin
    const users = await User.find({ 
      _id: { $ne: req.userId },
      isActive: true 
    }).select('-password');
    
    console.log(`🟢 [ADMIN] ${users.length} utilisateurs récupérés`);
    res.json(users);
  } catch (error) {
    console.error('❌ Erreur:', error);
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
      io.to(`user_${order.userId}`).emit('order-shipped', {
        orderId: order._id,
        trackingNumber,
        carrier
      });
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

module.exports = router;