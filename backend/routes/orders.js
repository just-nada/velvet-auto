// backend/routes/orders.js - Version complète

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const User = require('../models/User');
const Product = require('../models/Product');
const Notification = require('../models/Notification');

// GET - Mes commandes (client)
router.get('/my-orders', authMiddleware, async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .populate('items.productId', 'name price images');
    
    res.json(orders);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Commandes d'un vendeur (admin/seller)
router.get('/seller-orders', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Récupérer les commandes contenant des produits du vendeur
    const orders = await Order.find({
      'items.sellerId': req.userId
    }).sort({ createdAt: -1 }).populate('userId', 'name email');
    
    // Enrichir avec les informations client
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

// GET - Toutes les commandes (admin)
router.get('/all-orders', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const orders = await Order.find({})
      .sort({ createdAt: -1 })
      .populate('userId', 'name email phone');
    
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

// POST - Créer une commande
router.post('/create', authMiddleware, async (req, res) => {
  try {
    const { shippingAddress, deliveryMethod, paymentMethod, items, totalAmount } = req.body;
    
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Générer un numéro de commande unique
    const orderNumber = 'ORD-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    
    // Créer la commande
    const order = new Order({
      orderNumber,
      userId: req.userId,
      userName: user.name,
      userEmail: user.email,
      items: items.map(item => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
        sellerId: item.sellerId,
        sellerName: item.sellerName
      })),
      totalAmount,
      shippingAddress,
      deliveryMethod,
      paymentMethod,
      orderStatus: 'pending',
      paymentStatus: 'pending'
    });
    
    await order.save();
    
    // Vider le panier
    await Cart.findOneAndDelete({ userId: req.userId });
    
    // Mettre à jour les stocks des produits
    for (const item of items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: -item.quantity }
      });
    }
    
    // Créer une notification pour le client
    const clientNotification = new Notification({
      userId: req.userId,
      title: 'Commande confirmée',
      message: `Votre commande ${orderNumber} a été confirmée`,
      type: 'order',
      metadata: { orderId: order._id, orderNumber }
    });
    await clientNotification.save();
    
    // Notifier les vendeurs
    const sellerIds = [...new Set(items.map(item => item.sellerId))];
    for (const sellerId of sellerIds) {
      if (sellerId) {
        const sellerNotification = new Notification({
          userId: sellerId,
          title: 'Nouvelle commande',
          message: `Vous avez reçu une nouvelle commande pour vos produits`,
          type: 'order',
          metadata: { orderId: order._id, orderNumber }
        });
        await sellerNotification.save();
        
        // Émettre via socket
        const io = req.app.get('io');
        if (io) {
          io.to(`user_${sellerId}`).emit('new-order', {
            orderId: order._id,
            orderNumber,
            message: `Nouvelle commande reçue`
          });
        }
      }
    }
    
    res.status(201).json(order);
  } catch (error) {
    console.error('Erreur création commande:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Mettre à jour le statut (vendeur/admin)
router.put('/:orderId/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const { orderId } = req.params;
    
    const user = await User.findById(req.userId);
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    // Vérifier les droits
    const isAdmin = user.role === 'admin';
    const isSeller = order.items.some(item => item.sellerId?.toString() === req.userId);
    
    if (!isAdmin && !isSeller) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const oldStatus = order.orderStatus;
    order.orderStatus = status;
    
    if (status === 'shipped' && !order.trackingNumber) {
      order.trackingNumber = 'TRK-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
      order.shippedAt = new Date();
    }
    
    if (status === 'delivered') {
      order.deliveredAt = new Date();
    }
    
    if (status === 'cancelled') {
      order.cancelledAt = new Date();
      // Restaurer les stocks
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.productId, {
          $inc: { stock: item.quantity }
        });
      }
    }
    
    await order.save();
    
    // Créer une notification pour le client
    const statusMessages = {
      processing: 'en cours de traitement',
      shipped: 'expédiée avec le numéro de suivi',
      delivered: 'livrée',
      cancelled: 'annulée'
    };
    
    const notification = new Notification({
      userId: order.userId,
      title: `Commande ${status === 'shipped' ? 'expédiée' : status}`,
      message: `Votre commande ${order.orderNumber} est ${statusMessages[status] || status}`,
      type: 'order',
      metadata: { orderId: order._id, orderNumber: order.orderNumber, status }
    });
    await notification.save();
    
    // Émettre via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('order-status-updated', {
        orderId: order._id,
        status,
        trackingNumber: order.trackingNumber,
        message: `Votre commande a été ${statusMessages[status] || status}`
      });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Erreur mise à jour statut:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Annuler une commande (client)
router.put('/:orderId/cancel', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findOne({ _id: orderId, userId: req.userId });
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    if (order.orderStatus !== 'pending') {
      return res.status(400).json({ message: 'Seules les commandes en attente peuvent être annulées' });
    }
    
    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    await order.save();
    
    // Restaurer les stocks
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: item.quantity }
      });
    }
    
    // Notifier les vendeurs
    const sellerIds = [...new Set(order.items.map(item => item.sellerId))];
    for (const sellerId of sellerIds) {
      if (sellerId) {
        const notification = new Notification({
          userId: sellerId,
          title: 'Commande annulée',
          message: `La commande ${order.orderNumber} a été annulée par le client`,
          type: 'order',
          metadata: { orderId: order._id, orderNumber: order.orderNumber }
        });
        await notification.save();
        
        const io = req.app.get('io');
        if (io) {
          io.to(`user_${sellerId}`).emit('order-cancelled', {
            orderId: order._id,
            orderNumber: order.orderNumber
          });
        }
      }
    }
    
    res.json({ success: true, message: 'Commande annulée' });
  } catch (error) {
    console.error('Erreur annulation:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Ajouter un numéro de suivi (vendeur/admin)
router.put('/:orderId/tracking', authMiddleware, async (req, res) => {
  try {
    const { trackingNumber, carrier } = req.body;
    const { orderId } = req.params;
    
    const user = await User.findById(req.userId);
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    const isAdmin = user.role === 'admin';
    const isSeller = order.items.some(item => item.sellerId?.toString() === req.userId);
    
    if (!isAdmin && !isSeller) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    order.trackingNumber = trackingNumber;
    order.carrier = carrier || 'Colissimo';
    order.orderStatus = 'shipped';
    order.shippedAt = new Date();
    
    await order.save();
    
    // Notification au client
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
    console.error('Erreur ajout suivi:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer une commande annulée (client)
router.delete('/:orderId/permanent', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findOne({ _id: orderId, userId: req.userId });
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    if (order.orderStatus !== 'cancelled') {
      return res.status(400).json({ message: 'Seules les commandes annulées peuvent être supprimées' });
    }
    
    await Order.findByIdAndDelete(orderId);
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Statistiques des commandes (admin/seller)
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const isAdmin = user.role === 'admin';
    const isSeller = user.role === 'seller';
    
    let query = {};
    if (isSeller) {
      query = { 'items.sellerId': req.userId };
    }
    
    const orders = await Order.find(query);
    
    const stats = {
      total: orders.length,
      pending: orders.filter(o => o.orderStatus === 'pending').length,
      processing: orders.filter(o => o.orderStatus === 'processing').length,
      shipped: orders.filter(o => o.orderStatus === 'shipped').length,
      delivered: orders.filter(o => o.orderStatus === 'delivered').length,
      cancelled: orders.filter(o => o.orderStatus === 'cancelled').length,
      totalRevenue: orders
        .filter(o => o.orderStatus === 'delivered')
        .reduce((sum, o) => sum + o.totalAmount, 0)
    };
    
    res.json(stats);
  } catch (error) {
    console.error('Erreur stats:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Détails d'une commande pour confirmation
router.get('/confirmation/:orderId', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    
    const order = await Order.findOne({ 
      _id: orderId, 
      userId: req.userId 
    }).populate('items.productId', 'name price images');
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Erreur récupération commande:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;