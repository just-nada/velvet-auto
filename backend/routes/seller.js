// routes/seller.js — version corrigée
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Transaction = require('../models/Transaction');

// ─────────────────────────────────────────────────────────────────
// HELPER : convertir req.userId en ObjectId (résout le bug principal)
// req.userId est une string JWT → les agrégations Mongoose comparent
// string vs ObjectId → aucun match → tout à 0
// ─────────────────────────────────────────────────────────────────
const toObjectId = (id) => new mongoose.Types.ObjectId(id);

// Middleware vendeur
const sellerMiddleware = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) {
      return res.status(403).json({ message: 'Accès vendeur requis' });
    }
    next();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────
// ML UTILITIES — Weighted Linear Regression (WLR)
// Même modèle que le dashboard client, adapté aux ventes vendeur
// ─────────────────────────────────────────────────────────────────

function weightedLinearRegression(data, decay = 0.20) {
  const n = data.length;
  if (n === 0) return { slope: 0, intercept: 0 };
  if (n === 1) return { slope: 0, intercept: data[0].y };
  const weights = data.map((_, i) => Math.exp(decay * i));
  const sumW = weights.reduce((a, b) => a + b, 0);
  const xMean = data.reduce((s, d, i) => s + weights[i] * d.x, 0) / sumW;
  const yMean = data.reduce((s, d, i) => s + weights[i] * d.y, 0) / sumW;
  let num = 0, den = 0;
  data.forEach((d, i) => {
    num += weights[i] * (d.x - xMean) * (d.y - yMean);
    den += weights[i] * (d.x - xMean) ** 2;
  });
  const slope = den !== 0 ? num / den : 0;
  return { slope, intercept: yMean - slope * xMean };
}

function predictNext(slope, intercept, lastX, n = 3) {
  const seasonality = [0.85, 0.80, 0.90, 0.95, 1.00, 1.05, 0.90, 0.95, 1.10, 1.05, 1.30, 1.45];
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const x = lastX + i + 1;
    const raw = Math.max(0, slope * x + intercept);
    const futureDate = new Date(now.getFullYear(), now.getMonth() + i + 1, 1);
    return { x, amount: Math.round(raw * seasonality[futureDate.getMonth()]), predicted: true };
  });
}

// Agrégation par mois sur N mois glissants
function buildMonthBuckets(numMonths = 12) {
  const now = new Date();
  return Array.from({ length: numMonths }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (numMonths - 1 - i), 1);
    return { year: d.getFullYear(), month: d.getMonth(), label: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }), amount: 0, index: i };
  });
}

// ============ PRODUITS ============
router.get('/products', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.userId, productType: 'seller' })
      .populate('category', 'name image')
      .sort('-createdAt');
    res.json(products);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.post('/products', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const product = new Product({ ...req.body, sellerId: req.userId, productType: 'seller', isApproved: false, isActive: true });
    await product.save();
    res.status(201).json(product);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.put('/products/:id', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const product = await Product.findOneAndUpdate({ _id: req.params.id, sellerId: req.userId }, { ...req.body }, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ message: 'Produit non trouvé' });
    res.json(product);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.put('/products/:id/stock', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const product = await Product.findOneAndUpdate({ _id: req.params.id, sellerId: req.userId }, { stock: req.body.stock }, { new: true });
    if (!product) return res.status(404).json({ message: 'Produit non trouvé' });
    res.json(product);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.put('/products/:id/status', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const product = await Product.findOneAndUpdate({ _id: req.params.id, sellerId: req.userId }, { isActive: req.body.status === 'active' }, { new: true });
    if (!product) return res.status(404).json({ message: 'Produit non trouvé' });
    res.json(product);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.delete('/products/:id', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const product = await Product.findOneAndDelete({ _id: req.params.id, sellerId: req.userId });
    if (!product) return res.status(404).json({ message: 'Produit non trouvé' });
    res.json({ message: 'Produit supprimé avec succès' });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ============ COMMANDES ============
router.get('/orders', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const orders = await Order.find({ 'items.sellerId': toObjectId(req.userId) })
      .populate('userId', 'name email phone _id')
      .sort('-createdAt');
    const enrichedOrders = orders.map(order => ({
      ...order.toObject(),
      userId: order.userId?._id || order.userId,
      userName: order.userId?.name || 'Client',
      userEmail: order.userId?.email,
      userPhone: order.userId?.phone
    }));
    res.json(enrichedOrders);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.get('/recent-orders', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const orders = await Order.find({ 'items.sellerId': toObjectId(req.userId) })
      .populate('userId', 'name email')
      .sort('-createdAt')
      .limit(5);
    const enriched = orders.map(order => ({
      ...order.toObject(),
      userName: order.userId?.name || 'Client',
      userEmail: order.userId?.email
    }));
    res.json(enriched);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// Mise à jour du statut d'une commande (avec transaction à la livraison)
router.put('/orders/:orderId/status', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const { orderId } = req.params;
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Commande non trouvée' });

    const hasSellerProduct = order.items.some(item => item.sellerId && item.sellerId.toString() === req.userId);
    if (!hasSellerProduct) return res.status(403).json({ message: 'Vous ne pouvez pas modifier cette commande' });
    if (order.orderStatus === 'delivered') return res.status(400).json({ message: 'Déjà livrée' });
    if (order.orderStatus === 'cancelled') return res.status(400).json({ message: 'Déjà annulée' });

    order.orderStatus = status;
    if (status === 'shipped' && !order.trackingNumber) {
      order.trackingNumber = 'TRK-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
      order.shippedAt = new Date();
    }

    if (status === 'delivered') {
      order.deliveredAt = new Date();
      if (order.shippedAt) {
        order.deliveryDuration = Math.round((new Date() - new Date(order.shippedAt)) / (1000 * 60 * 60 * 24));
      }

      // Création transaction order_payment
      let sellerAmount = 0;
      for (const item of order.items) {
        if (item.sellerId && item.sellerId.toString() === req.userId) {
          sellerAmount += item.price * item.quantity;
        }
      }
      if (sellerAmount > 0) {
        const existingTx = await Transaction.findOne({ orderId: order._id, sellerId: req.userId, type: 'order_payment' });
        if (!existingTx) {
          const commission = sellerAmount * 0.15;
          const netAmount = sellerAmount - commission;
          const transaction = new Transaction({
            type: 'order_payment', amount: sellerAmount, commission, netAmount,
            commissionRate: 15, orderId: order._id, sellerId: req.userId,
            buyerId: order.userId, status: 'completed',
            reference: `PAY-${order.orderNumber}-${Date.now()}`,
            description: `Paiement commande ${order.orderNumber}`,
            metadata: { orderNumber: order.orderNumber }
          });
          await transaction.save();
          await User.findByIdAndUpdate(req.userId, { $inc: { 'sellerInfo.totalEarnings': netAmount } });

          const io = req.app.get('io');
          if (io) {
            const updatedUser = await User.findById(req.userId);
            io.to(`user_${req.userId}`).emit('seller-earnings-updated', { newEarnings: updatedUser.sellerInfo.totalEarnings, transaction });
            io.emit('new-transaction', transaction);
          }
        }
      }
    }

    await order.save();

    const notification = new Notification({
      userId: order.userId,
      title: status === 'shipped' ? 'Commande expédiée !' : 'Statut mis à jour',
      message: `Votre commande ${order.orderNumber} est maintenant ${status === 'shipped' ? 'expédiée' : status}`,
      type: 'order',
      metadata: { orderId: order._id, orderNumber: order.orderNumber, status }
    });
    await notification.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('order-status-updated', { orderId: order._id, status, trackingNumber: order.trackingNumber });
    }

    res.json({ success: true, message: `Statut mis à jour vers ${status}`, order });
  } catch (error) {
    console.error('❌ Erreur mise à jour statut:', error);
    res.status(500).json({ message: error.message });
  }
});

// Annulation commande
router.put('/orders/:orderId/cancel', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Commande non trouvée' });
    const hasSellerProduct = order.items.some(item => item.sellerId && item.sellerId.toString() === req.userId);
    if (!hasSellerProduct) return res.status(403).json({ message: 'Non autorisé' });
    if (order.orderStatus === 'delivered') return res.status(400).json({ message: 'Une commande livrée ne peut être annulée' });
    if (order.orderStatus === 'cancelled') return res.status(400).json({ message: 'Déjà annulée' });

    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    await order.save();

    for (const item of order.items) {
      if (item.sellerId && item.sellerId.toString() === req.userId && item.productId) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { stock: item.quantity } });
      }
    }

    const notification = new Notification({
      userId: order.userId, title: 'Commande annulée',
      message: `Votre commande ${order.orderNumber} a été annulée par le vendeur`,
      type: 'order', metadata: { orderId: order._id, orderNumber: order.orderNumber }
    });
    await notification.save();

    const io = req.app.get('io');
    if (io) io.to(`user_${order.userId}`).emit('order-cancelled', { orderId: order._id, orderNumber: order.orderNumber });

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur annulation:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ STATISTIQUES GÉNÉRALES ============
// FIX : toObjectId() dans tous les $match d'agrégation
router.get('/stats', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const sellerObjId = toObjectId(req.userId);

    const [
      totalProducts,
      totalRevenueAgg,
      pendingOrders,
      shippedOrders,
      deliveredOrders,
      cancelledOrders,
      allOrders
    ] = await Promise.all([
      Product.countDocuments({ sellerId: req.userId, productType: 'seller' }),
      Order.aggregate([
        { $match: { 'items.sellerId': sellerObjId, orderStatus: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        { $match: { 'items.sellerId': sellerObjId } },
        { $group: { _id: null, total: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } }
      ]),
      Order.countDocuments({ 'items.sellerId': sellerObjId, orderStatus: 'pending' }),
      Order.countDocuments({ 'items.sellerId': sellerObjId, orderStatus: 'shipped' }),
      Order.countDocuments({ 'items.sellerId': sellerObjId, orderStatus: 'delivered' }),
      Order.countDocuments({ 'items.sellerId': sellerObjId, orderStatus: 'cancelled' }),
      Order.countDocuments({ 'items.sellerId': sellerObjId })
    ]);

    res.json({
      totalProducts,
      totalOrders: allOrders,
      totalRevenue: totalRevenueAgg[0]?.total || 0,
      pendingOrders,
      shippedOrders,
      deliveredOrders,
      cancelledOrders
    });
  } catch (error) {
    console.error('Erreur stats:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ DONNÉES GRAPHIQUE VENTES ============
router.get('/sales-data', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const sellerObjId = toObjectId(req.userId);
    const { period } = req.query;
    const now = new Date();
    let groupFormat, dateRange;

    switch (period) {
      case 'week':
        groupFormat = '%Y-%m-%d';
        dateRange = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
        break;
      case 'year':
        groupFormat = '%Y-%m';
        dateRange = new Date(now.getFullYear() - 1, now.getMonth(), 1);
        break;
      default: // month
        groupFormat = '%Y-%m-%d';
        dateRange = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
    }

    const sales = await Order.aggregate([
      { $match: { createdAt: { $gte: dateRange }, 'items.sellerId': sellerObjId, orderStatus: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      { $match: { 'items.sellerId': sellerObjId } },
      { $group: {
        _id: { $dateToString: { format: groupFormat, date: '$createdAt' } },
        revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        orders: { $addToSet: '$_id' }
      }},
      { $project: { label: '$_id', revenue: 1, orders: { $size: '$orders' } } },
      { $sort: { label: 1 } }
    ]);

    res.json(sales);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ============ STATISTIQUES GLOBALES VENTES ============
router.get('/sales-stats', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const sellerObjId = toObjectId(req.userId);
    const orders = await Order.find({ 'items.sellerId': sellerObjId, orderStatus: 'delivered' });

    let totalRevenue = 0, totalCommission = 0, totalNet = 0, totalProductsSold = 0;
    for (const order of orders) {
      let orderRev = 0;
      for (const item of order.items) {
        if (item.sellerId?.toString() === req.userId) {
          orderRev += item.price * item.quantity;
          totalProductsSold += item.quantity;
        }
      }
      totalRevenue += orderRev;
      const comm = orderRev * 0.15;
      totalCommission += comm;
      totalNet += orderRev - comm;
    }

    const totalOrders = orders.length;
    const avgOrderValue = totalOrders ? totalRevenue / totalOrders : 0;

    const lastMonth = new Date(); lastMonth.setMonth(lastMonth.getMonth() - 1);
    let prevRevenue = 0;
    for (const o of orders.filter(o => new Date(o.createdAt) < lastMonth)) {
      for (const i of o.items) {
        if (i.sellerId?.toString() === req.userId) prevRevenue += i.price * i.quantity;
      }
    }
    const monthlyGrowth = prevRevenue ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 : 0;

    res.json({ totalRevenue, totalOrders, totalProductsSold, avgOrderValue, monthlyGrowth: parseFloat(monthlyGrowth.toFixed(1)), totalCommission, totalNet });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ============ TOP PRODUITS ============
// FIX : toObjectId() dans le $match de l'agrégation
router.get('/top-products', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const sellerObjId = toObjectId(req.userId);
    const top = await Order.aggregate([
      { $match: { 'items.sellerId': sellerObjId, orderStatus: 'delivered' } },
      { $unwind: '$items' },
      { $match: { 'items.sellerId': sellerObjId } },
      { $group: {
        _id: '$items.productId',
        name: { $first: '$items.name' },
        quantity: { $sum: '$items.quantity' },
        revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        category: { $first: '$items.category' }
      }},
      { $sort: { quantity: -1 } },
      { $limit: 10 }
    ]);
    res.json(top);
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ============ GAINS & PAIEMENTS ============
router.get('/payouts', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    let filter = { sellerId: toObjectId(req.userId) };
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;

    const transactions = await Transaction.find(filter).sort('-createdAt');
    let totalEarned = 0, totalCommission = 0, totalPaid = 0;
    for (const tx of transactions) {
      if (tx.type === 'order_payment') { totalEarned += tx.netAmount; totalCommission += tx.commission; }
      if (tx.type === 'seller_payout' && tx.status === 'completed') totalPaid += tx.netAmount;
    }
    res.json({ transactions, stats: { totalEarned, pendingPayout: totalEarned - totalPaid, totalCommission, totalPaid } });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ============ NOMBRE DE COMMANDES EN ATTENTE ============
router.get('/orders/pending-count', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const count = await Order.countDocuments({ 'items.sellerId': toObjectId(req.userId), orderStatus: 'pending' });
    res.json({ count });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ─────────────────────────────────────────────────────────────────
// PRÉDICTIONS SIMPLES (utilisées en fallback par SellerDashboard)
// ─────────────────────────────────────────────────────────────────
router.get('/predictions', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const sellerObjId = toObjectId(req.userId);
    const salesHistory = await Order.aggregate([
      { $match: { 'items.sellerId': sellerObjId, orderStatus: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      { $match: { 'items.sellerId': sellerObjId } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        total: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }
      }},
      { $sort: { _id: 1 } }
    ]);

    if (salesHistory.length === 0) {
      return res.json({ nextPeriodRevenue: 0, growthRate: 0, confidence: 0, topCategory: null, categoryGrowth: 0 });
    }

    const data = salesHistory.map((d, i) => ({ x: i, y: d.total }));
    const { slope, intercept } = weightedLinearRegression(data);
    const nextRaw = Math.max(0, slope * data.length + intercept);
    const lastVal = data[data.length - 1].y;
    const growthRate = lastVal > 0 ? parseFloat(((nextRaw - lastVal) / lastVal * 100).toFixed(1)) : 0;

    // Confiance basée sur la quantité de données (max 95%)
    const confidence = Math.min(95, 40 + salesHistory.length * 4);

    // Top catégorie
    const topCatAgg = await Order.aggregate([
      { $match: { 'items.sellerId': sellerObjId, orderStatus: 'delivered' } },
      { $unwind: '$items' },
      { $match: { 'items.sellerId': sellerObjId } },
      { $group: { _id: '$items.category', revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { revenue: -1 } },
      { $limit: 1 }
    ]);

    res.json({
      nextPeriodRevenue: Math.round(nextRaw),
      growthRate,
      confidence,
      topCategory: topCatAgg[0]?._id || null,
      categoryGrowth: Math.abs(growthRate)
    });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ─────────────────────────────────────────────────────────────────
// ML PREDICTIONS AVANCÉES — WLR sur 12 mois avec saisonnalité
// Route utilisée par SellerDashboard pour le graphique prédictif
// ─────────────────────────────────────────────────────────────────
router.get('/ml-predictions', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const sellerObjId = toObjectId(req.userId);
    const twentyFourMonthsAgo = new Date();
    twentyFourMonthsAgo.setMonth(twentyFourMonthsAgo.getMonth() - 24);

    // Récupérer toutes les commandes non-annulées des 24 derniers mois
    const orders = await Order.find({
      'items.sellerId': sellerObjId,
      orderStatus: { $ne: 'cancelled' },
      createdAt: { $gte: twentyFourMonthsAgo }
    });

    if (orders.length === 0) {
      return res.json({
        chartData: [],
        summary: { totalPredicted: 0, growthRate: 0, confidence: 0, monthlyAvg: 0 },
        insights: { bestDay: null, bestCategory: null },
        modelInfo: 'Données insuffisantes'
      });
    }

    // Agréger par mois (12 derniers mois)
    const buckets = buildMonthBuckets(12);
    orders.forEach(order => {
      const d = new Date(order.createdAt);
      const bucket = buckets.find(b => b.year === d.getFullYear() && b.month === d.getMonth());
      if (bucket) {
        for (const item of order.items) {
          if (item.sellerId?.toString() === req.userId) {
            bucket.amount += item.price * item.quantity;
          }
        }
      }
    });

    // Entraînement WLR
    const trainingData = buckets.filter(b => b.amount > 0).map(b => ({ x: b.index, y: b.amount }));
    const { slope, intercept } = weightedLinearRegression(trainingData, 0.20);
    const lastIndex = buckets[buckets.length - 1].index;
    const futurePredictions = predictNext(slope, intercept, lastIndex, 3);

    // Résumé
    const nextQuarter = futurePredictions.reduce((s, p) => s + p.amount, 0);
    const activeBuckets = buckets.filter(b => b.amount > 0);
    const monthlyAvg = activeBuckets.length > 0
      ? Math.round(activeBuckets.reduce((s, b) => s + b.amount, 0) / activeBuckets.length)
      : 0;
    const confidence = Math.min(95, 40 + trainingData.length * 4);

    let growthRate = 0;
    if (activeBuckets.length >= 2) {
      const first = activeBuckets[0].y || activeBuckets[0].amount;
      const last = activeBuckets[activeBuckets.length - 1].y || activeBuckets[activeBuckets.length - 1].amount;
      growthRate = first > 0 ? parseFloat(((last - first) / first * 100).toFixed(1)) : 0;
    }

    // Meilleur jour de la semaine
    const dayTotals = [0, 0, 0, 0, 0, 0, 0];
    orders.forEach(o => { dayTotals[new Date(o.createdAt).getDay()] += o.totalAmount || 0; });
    const bestDayIdx = dayTotals.indexOf(Math.max(...dayTotals));
    const dayNames = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

    // Meilleure catégorie
    const catMap = {};
    orders.forEach(o => {
      o.items.forEach(item => {
        if (item.sellerId?.toString() === req.userId && item.category) {
          catMap[item.category] = (catMap[item.category] || 0) + item.price * item.quantity;
        }
      });
    });
    const bestCategory = Object.keys(catMap).sort((a, b) => catMap[b] - catMap[a])[0] || null;

    // ChartData = historique + prédictions
    const now = new Date();
    const chartData = [
      ...buckets.map(b => ({ month: b.label, amount: Math.round(b.amount), predicted: false })),
      ...futurePredictions.map((p, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() + i + 1, 1);
        return { month: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }), amount: p.amount, predicted: true };
      })
    ];

    res.json({
      chartData,
      summary: { totalPredicted: nextQuarter, growthRate, confidence, monthlyAvg },
      insights: { bestDay: dayNames[bestDayIdx], bestCategory },
      modelInfo: `WLR sur ${trainingData.length} mois de données`
    });
  } catch (error) {
    console.error('Erreur ML predictions:', error);
    res.status(500).json({ message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────
// RECOMMANDATIONS PERSONNALISÉES (basées sur les données réelles)
// ─────────────────────────────────────────────────────────────────
router.get('/recommendations', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const sellerObjId = toObjectId(req.userId);
    const recommendations = [];

    // Récupérer contexte vendeur
    const [products, pendingOrders, lowStockProducts, recentOrders] = await Promise.all([
      Product.find({ sellerId: req.userId, productType: 'seller', isActive: true }),
      Order.countDocuments({ 'items.sellerId': sellerObjId, orderStatus: 'pending' }),
      Product.find({ sellerId: req.userId, productType: 'seller', stock: { $lt: 5, $gt: 0 } }),
      Order.find({ 'items.sellerId': sellerObjId, orderStatus: { $ne: 'cancelled' } })
        .sort('-createdAt').limit(50)
    ]);

    // Recommandation 1 : commandes en attente urgentes
    if (pendingOrders > 0) {
      recommendations.push({
        title: `${pendingOrders} commande${pendingOrders > 1 ? 's' : ''} en attente`,
        description: `Traitez vos commandes en attente pour améliorer votre note vendeur.`,
        priority: 'high', type: 'orders'
      });
    }

    // Recommandation 2 : stock faible
    if (lowStockProducts.length > 0) {
      recommendations.push({
        title: `Stock faible sur ${lowStockProducts.length} produit${lowStockProducts.length > 1 ? 's' : ''}`,
        description: `${lowStockProducts.map(p => p.name).slice(0, 2).join(', ')} ont moins de 5 unités restantes.`,
        priority: 'medium', type: 'stock'
      });
    }

    // Recommandation 3 : produits inactifs
    const inactiveProducts = await Product.countDocuments({ sellerId: req.userId, productType: 'seller', isActive: false });
    if (inactiveProducts > 0) {
      recommendations.push({
        title: `${inactiveProducts} produit${inactiveProducts > 1 ? 's' : ''} désactivé${inactiveProducts > 1 ? 's' : ''}`,
        description: 'Réactivez vos produits pour augmenter votre visibilité et vos ventes.',
        priority: 'low', type: 'products'
      });
    }

    // Recommandation 4 : tendance haussière
    if (recentOrders.length >= 5) {
      const thisMonth = recentOrders.filter(o => {
        const d = new Date(o.createdAt);
        const now = new Date();
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }).length;
      const lastMonth = recentOrders.filter(o => {
        const d = new Date(o.createdAt);
        const now = new Date();
        const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return d.getMonth() === lm.getMonth() && d.getFullYear() === lm.getFullYear();
      }).length;
      if (thisMonth > lastMonth && lastMonth > 0) {
        recommendations.push({
          title: 'Tendance haussière ce mois-ci',
          description: `+${thisMonth - lastMonth} commandes vs le mois dernier. Pensez à augmenter votre stock.`,
          priority: 'info', type: 'trend'
        });
      }
    }

    // Recommandation 5 : pas de produits
    if (products.length === 0) {
      recommendations.push({
        title: 'Ajoutez votre premier produit',
        description: 'Commencez à vendre en ajoutant vos produits à votre boutique.',
        priority: 'high', type: 'products'
      });
    }

    res.json(recommendations);
  } catch (error) {
    console.error('Erreur recommendations:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ INFORMATIONS BOUTIQUE ============
router.get('/store-info', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) return res.status(403).json({ message: 'Accès non autorisé' });
    const sellerInfo = user.sellerInfo || {};
    res.json({ storeName: sellerInfo.storeName || '', storeDescription: sellerInfo.storeDescription || '', isVerified: sellerInfo.isVerified || false, totalEarnings: sellerInfo.totalEarnings || 0, totalSales: sellerInfo.totalSales || 0, totalPayouts: sellerInfo.totalPayouts || 0 });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.put('/store-info', authMiddleware, async (req, res) => {
  try {
    const { storeName, storeDescription } = req.body;
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) return res.status(403).json({ message: 'Accès non autorisé' });
    if (!user.sellerInfo) user.sellerInfo = {};
    user.sellerInfo.storeName = storeName || '';
    user.sellerInfo.storeDescription = storeDescription || '';
    await user.save();
    res.json({ success: true });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

// ============ PRÉFÉRENCES DE NOTIFICATION ============
router.get('/notifications/preferences', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) return res.status(403).json({ message: 'Accès non autorisé' });
    res.json(user.sellerInfo?.notificationPrefs || { newOrderEmail: true, orderStatusEmail: true, payoutNotification: true, lowStockAlert: true, marketingEmails: false });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

router.put('/notifications/preferences', authMiddleware, async (req, res) => {
  try {
    const { newOrderEmail, orderStatusEmail, payoutNotification, lowStockAlert, marketingEmails } = req.body;
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) return res.status(403).json({ message: 'Accès non autorisé' });
    if (!user.sellerInfo) user.sellerInfo = {};
    user.sellerInfo.notificationPrefs = {
      newOrderEmail: newOrderEmail !== undefined ? newOrderEmail : true,
      orderStatusEmail: orderStatusEmail !== undefined ? orderStatusEmail : true,
      payoutNotification: payoutNotification !== undefined ? payoutNotification : true,
      lowStockAlert: lowStockAlert !== undefined ? lowStockAlert : true,
      marketingEmails: marketingEmails !== undefined ? marketingEmails : false
    };
    await user.save();
    res.json({ success: true });
  } catch (error) { res.status(500).json({ message: error.message }); }
});

module.exports = router;