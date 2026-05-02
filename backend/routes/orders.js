// backend/routes/orders.js - Version complète

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const User = require('../models/User');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const Transaction = require('../models/Transaction');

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

// backend/routes/orders.js - Modifiez la route POST /create

// backend/routes/orders.js - Modifiez uniquement la route POST /create

router.post('/create', authMiddleware, async (req, res) => {
  try {
    const { shippingAddress, deliveryMethod, paymentMethod, paymentStatus, items, totalAmount, paymentDetails } = req.body;
    
    console.log('📦 Création commande - paymentStatus reçu:', paymentStatus);
    
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Générer un numéro de commande unique
    const orderNumber = 'ORD-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    
    // Créer la commande - Utiliser paymentStatus du payload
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
      paymentStatus: paymentStatus || 'pending', // ← Utiliser paymentStatus du payload
      orderStatus: 'pending'
    });
    
    await order.save();
    console.log('✅ Commande créée, paymentStatus:', order.paymentStatus);
    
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
    const sellerIds = [...new Set(items.map(item => item.sellerId).filter(id => id))];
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
    console.error('❌ Erreur création commande:', error);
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

// backend/routes/orders.js - Ajoutez ces routes

// GET - Récupérer les infos de tracking
router.get('/tracking/:orderId', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    
    const order = await Order.findOne({ _id: orderId, userId: req.userId });
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    // Calculer le temps restant estimé
    let remainingTime = null;
    let progress = 0;
    
    if (order.orderStatus === 'shipped' && order.estimatedDeliveryDate) {
      const now = new Date();
      const estimated = new Date(order.estimatedDeliveryDate);
      const totalDuration = order.deliveryDuration || 5;
      const elapsedDays = Math.max(0, Math.floor((now - new Date(order.shippedAt)) / (1000 * 60 * 60 * 24)));
      progress = Math.min(100, Math.floor((elapsedDays / totalDuration) * 100));
      
      const diffHours = Math.ceil((estimated - now) / (1000 * 60 * 60));
      if (diffHours > 0) {
        remainingTime = diffHours < 24 ? `${diffHours} heures` : `${Math.ceil(diffHours / 24)} jours`;
      } else {
        remainingTime = 'Aujourd\'hui';
      }
    }
    
    // Générer l'URL de localisation
    let locationUrl = null;
    if (order.currentLocation && order.currentLocation.lat && order.currentLocation.lng) {
      locationUrl = `https://www.google.com/maps?q=${order.currentLocation.lat},${order.currentLocation.lng}`;
    } else if (order.shippingAddress) {
      // Fallback: localisation de l'adresse de livraison
      const address = `${order.shippingAddress.street}, ${order.shippingAddress.commune}, ${order.shippingAddress.wilaya}`;
      locationUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    }
    
    res.json({
      orderId: order._id,
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      trackingNumber: order.trackingNumber,
      carrier: order.carrier,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      estimatedDeliveryDate: order.estimatedDeliveryDate,
      remainingTime,
      progress,
      locationUrl,
      currentLocation: order.currentLocation,
      trackingHistory: order.trackingHistory,
      deliveryDuration: order.deliveryDuration,
      deliveryDistance: order.deliveryDistance,
      shippingAddress: order.shippingAddress
    });
  } catch (error) {
    console.error('Erreur tracking:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Mettre à jour la localisation (admin/seller)
router.post('/tracking/:orderId/location', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { lat, lng, address, city } = req.body;
    
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    order.currentLocation = { lat, lng, address, city, updatedAt: new Date() };
    await order.save();
    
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

// PUT - Mettre à jour le statut avec tracking (admin/seller)
router.put('/:orderId/status-with-tracking', authMiddleware, async (req, res) => {
  try {
    const { status, trackingNumber, carrier, estimatedDays } = req.body;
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
    
    const oldStatus = order.orderStatus;
    order.orderStatus = status;
    
    // Ajouter à l'historique
    const statusMessages = {
      processing: 'Votre commande est en cours de traitement',
      shipped: 'Votre commande a été expédiée',
      out_for_delivery: 'Votre colis est en cours de livraison',
      delivered: 'Votre commande a été livrée avec succès',
      cancelled: 'Votre commande a été annulée'
    };
    
    order.trackingHistory.push({
      status: status,
      description: statusMessages[status] || `Statut mis à jour: ${status}`,
      timestamp: new Date()
    });
    
    if (status === 'shipped') {
      order.trackingNumber = trackingNumber || ('TRK-' + Date.now() + '-' + Math.floor(Math.random() * 10000));
      order.carrier = carrier || 'Colissimo';
      order.shippedAt = new Date();
      order.deliveryStartDate = new Date();
      order.deliveryDuration = estimatedDays || 5;
      
      // Calculer date estimée
      const estimatedDate = new Date();
      estimatedDate.setDate(estimatedDate.getDate() + (estimatedDays || 5));
      order.estimatedDeliveryDate = estimatedDate;
    }
    
    if (status === 'delivered') {
      order.deliveredAt = new Date();
      // Calculer la durée réelle de livraison
      if (order.shippedAt) {
        const deliveryTime = Math.ceil((new Date() - new Date(order.shippedAt)) / (1000 * 60 * 60 * 24));
        order.deliveryDuration = deliveryTime;
      }
    }
    
    await order.save();
    
    // Notification au client
    const Notification = require('../models/Notification');
    const notification = new Notification({
      userId: order.userId,
      title: `Commande ${status === 'shipped' ? 'expédiée' : status}`,
      message: statusMessages[status] || `Votre commande ${order.orderNumber} est maintenant ${status}`,
      type: 'order',
      metadata: { orderId: order._id, orderNumber: order.orderNumber, status }
    });
    await notification.save();
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${order.userId}`).emit('order-status-updated', {
        orderId: order._id,
        status,
        trackingNumber: order.trackingNumber,
        estimatedDeliveryDate: order.estimatedDeliveryDate
      });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Statistiques des commandes livrées
router.get('/delivered-stats', authMiddleware, async (req, res) => {
  try {
    const deliveredOrders = await Order.find({ 
      userId: req.userId, 
      orderStatus: 'delivered' 
    }).sort({ deliveredAt: -1 });
    
    const stats = {
      totalDelivered: deliveredOrders.length,
      averageDeliveryDays: 0,
      fastestDelivery: null,
      slowestDelivery: null,
      ordersByMonth: {}
    };
    
    let totalDays = 0;
    let validOrders = 0;
    
    deliveredOrders.forEach(order => {
      if (order.shippedAt && order.deliveredAt) {
        const days = Math.ceil((new Date(order.deliveredAt) - new Date(order.shippedAt)) / (1000 * 60 * 60 * 24));
        totalDays += days;
        validOrders++;
        
        if (!stats.fastestDelivery || days < stats.fastestDelivery.days) {
          stats.fastestDelivery = { orderId: order._id, orderNumber: order.orderNumber, days };
        }
        if (!stats.slowestDelivery || days > stats.slowestDelivery.days) {
          stats.slowestDelivery = { orderId: order._id, orderNumber: order.orderNumber, days };
        }
        
        const month = new Date(order.deliveredAt).toLocaleString('fr-FR', { month: 'long', year: 'numeric' });
        stats.ordersByMonth[month] = (stats.ordersByMonth[month] || 0) + 1;
      }
    });
    
    stats.averageDeliveryDays = validOrders > 0 ? Math.round(totalDays / validOrders) : 0;
    
    res.json(stats);
  } catch (error) {
    console.error('Erreur stats livraisons:', error);
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/orders.js - Ajoutez cette route pour mettre à jour la progression
router.get('/tracking/:orderId/progress', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    let progress = 0;
    let remainingTime = null;
    let statusMessage = '';
    
    const now = new Date();
    
    switch (order.orderStatus) {
      case 'pending':
        progress = 5;
        statusMessage = 'Commande reçue';
        break;
      case 'processing':
        progress = 20;
        statusMessage = 'Commande en traitement';
        break;
      case 'shipped':
        if (order.shippedAt && order.estimatedDeliveryDate) {
          const totalDuration = order.deliveryDuration || 5;
          const elapsedDays = Math.max(0, Math.floor((now - new Date(order.shippedAt)) / (1000 * 60 * 60 * 24)));
          progress = Math.min(95, 20 + Math.floor((elapsedDays / totalDuration) * 75));
          
          const diffHours = Math.ceil((new Date(order.estimatedDeliveryDate) - now) / (1000 * 60 * 60));
          if (diffHours > 0) {
            remainingTime = diffHours < 24 ? `${diffHours} heures` : `${Math.ceil(diffHours / 24)} jours`;
          } else {
            remainingTime = "Aujourd'hui";
            progress = 90;
          }
        }
        statusMessage = 'Colis en transit';
        break;
      case 'out_for_delivery':
        progress = 95;
        statusMessage = 'En cours de livraison';
        remainingTime = 'Aujourd\'hui';
        break;
      case 'delivered':
        progress = 100;
        statusMessage = 'Livré avec succès';
        remainingTime = 'Terminé';
        break;
      default:
        progress = 0;
    }
    
    res.json({ progress, remainingTime, statusMessage });
  } catch (error) {
    console.error('Erreur progression:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;