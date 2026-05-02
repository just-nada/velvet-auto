// backend/routes/payments.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Order = require('../models/Order');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Notification = require('../models/Notification');

// Commission par défaut
const DEFAULT_COMMISSION_RATE = 0.15; // 15%

// POST - Traiter le paiement d'une commande (client)
router.post('/process-order/:orderId', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { paymentMethod, paymentDetails } = req.body;
    
    const order = await Order.findOne({ _id: orderId, userId: req.userId });
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ message: 'Commande déjà payée' });
    }
    
    // Calculer la commission
    const commission = order.totalAmount * DEFAULT_COMMISSION_RATE;
    const netForSellers = order.totalAmount - commission;
    
    // Créer la transaction principale
    const transaction = new Transaction({
      type: 'order_payment',
      amount: order.totalAmount,
      commission: commission,
      netAmount: netForSellers,
      commissionRate: DEFAULT_COMMISSION_RATE * 100,
      orderId: order._id,
      buyerId: req.userId,
      status: 'completed',
      paymentMethod: paymentMethod,
      paymentDetails: {
        ...paymentDetails,
        processedAt: new Date()
      },
      description: `Paiement de la commande ${order.orderNumber}`
    });
    
    await transaction.save();
    
    // Mettre à jour la commande
    order.paymentStatus = 'paid';
    order.paidAt = new Date();
    await order.save();
    
    // Créer les transactions pour chaque vendeur
    const sellerGroups = {};
    order.items.forEach(item => {
      if (item.sellerId) {
        const sellerId = item.sellerId.toString();
        if (!sellerGroups[sellerId]) {
          sellerGroups[sellerId] = {
            sellerId: item.sellerId,
            sellerName: item.sellerName,
            amount: 0,
            items: []
          };
        }
        sellerGroups[sellerId].amount += item.price * item.quantity;
        sellerGroups[sellerId].items.push(item);
      }
    });
    
    // Calculer la répartition
    const totalItemsAmount = Object.values(sellerGroups).reduce((sum, g) => sum + g.amount, 0);
    
    for (const sellerGroup of Object.values(sellerGroups)) {
      const sellerPortion = (sellerGroup.amount / totalItemsAmount) * netForSellers;
      const sellerCommission = sellerGroup.amount - sellerPortion;
      
      const sellerTransaction = new Transaction({
        type: 'seller_payout',
        amount: sellerGroup.amount,
        commission: sellerCommission,
        netAmount: sellerPortion,
        commissionRate: (sellerCommission / sellerGroup.amount) * 100,
        orderId: order._id,
        sellerId: sellerGroup.sellerId,
        buyerId: req.userId,
        status: 'pending',
        description: `Commission sur vente - Commande ${order.orderNumber}`,
        metadata: { items: sellerGroup.items }
      });
      
      await sellerTransaction.save();
      
      // Notification au vendeur
      const notification = new Notification({
        userId: sellerGroup.sellerId,
        title: '💰 Nouvelle vente !',
        message: `Vous avez vendu des produits pour un montant de ${sellerGroup.amount}€. La commission de ${sellerCommission.toFixed(2)}€ sera déduite.`,
        type: 'order',
        isRead: false,
        metadata: { orderId: order._id, transactionId: sellerTransaction._id }
      });
      await notification.save();
    }
    
    res.json({ 
      success: true, 
      transaction,
      message: 'Paiement effectué avec succès'
    });
  } catch (error) {
    console.error('Erreur traitement paiement:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Remboursement d'une commande
router.post('/refund/:orderId', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { reason } = req.body;
    
    const user = await User.findById(req.userId);
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    const isAdmin = user.role === 'admin';
    const isBuyer = order.userId.toString() === req.userId;
    
    if (!isAdmin && !isBuyer) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    if (order.orderStatus !== 'cancelled') {
      return res.status(400).json({ message: 'Seules les commandes annulées peuvent être remboursées' });
    }
    
    if (order.paymentStatus !== 'paid') {
      return res.status(400).json({ message: 'Cette commande n\'a pas été payée' });
    }
    
    // Créer la transaction de remboursement
    const refundTransaction = new Transaction({
      type: 'refund',
      amount: order.totalAmount,
      orderId: order._id,
      buyerId: order.userId,
      status: 'completed',
      description: `Remboursement de la commande ${order.orderNumber} - Raison: ${reason || 'Annulation client'}`,
      metadata: { refundReason: reason }
    });
    
    await refundTransaction.save();
    
    // Mettre à jour la commande
    order.paymentStatus = 'refunded';
    order.refundedAt = new Date();
    order.refundReason = reason;
    await order.save();
    
    // Annuler les transactions vendeurs
    await Transaction.updateMany(
      { orderId: order._id, type: 'seller_payout', status: 'pending' },
      { status: 'cancelled', description: `Annulé suite au remboursement de la commande ${order.orderNumber}` }
    );
    
    // Notification au client
    const notification = new Notification({
      userId: order.userId,
      title: '💰 Remboursement effectué',
      message: `Votre commande ${order.orderNumber} a été remboursée. Le montant de ${order.totalAmount}€ vous sera reversé sous 48h.`,
      type: 'order',
      isRead: false,
      metadata: { orderId: order._id }
    });
    await notification.save();
    
    res.json({ success: true, message: 'Remboursement effectué' });
  } catch (error) {
    console.error('Erreur remboursement:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Transactions d'un vendeur
router.get('/seller-transactions', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const isSeller = user.role === 'seller';
    const isAdmin = user.role === 'admin';
    
    if (!isSeller && !isAdmin) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    let query = {};
    if (isSeller) {
      query = { sellerId: req.userId };
    }
    
    const transactions = await Transaction.find(query)
      .sort({ createdAt: -1 })
      .populate('orderId', 'orderNumber');
    
    const stats = {
      totalEarned: transactions
        .filter(t => t.status === 'completed')
        .reduce((sum, t) => sum + t.netAmount, 0),
      pendingPayout: transactions
        .filter(t => t.status === 'pending')
        .reduce((sum, t) => sum + t.netAmount, 0),
      totalCommission: transactions
        .reduce((sum, t) => sum + t.commission, 0),
      transactionCount: transactions.length
    };
    
    res.json({ transactions, stats });
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Paiement à un vendeur (admin)
router.post('/payout-seller/:sellerId', authMiddleware, async (req, res) => {
  try {
    const { amount, paymentMethod, paymentDetails } = req.body;
    const { sellerId } = req.params;
    
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const seller = await User.findById(sellerId);
    if (!seller) {
      return res.status(404).json({ message: 'Vendeur non trouvé' });
    }
    
    // Récupérer les transactions en attente
    const pendingTransactions = await Transaction.find({
      sellerId: sellerId,
      status: 'pending',
      type: 'seller_payout'
    });
    
    const totalPending = pendingTransactions.reduce((sum, t) => sum + t.netAmount, 0);
    
    if (amount > totalPending) {
      return res.status(400).json({ message: 'Montant supérieur aux gains disponibles' });
    }
    
    // Créer la transaction de paiement
    const payoutTransaction = new Transaction({
      type: 'seller_payout',
      amount: amount,
      sellerId: sellerId,
      status: 'processing',
      paymentMethod: paymentMethod,
      paymentDetails: paymentDetails,
      description: `Paiement des ventes du vendeur ${seller.name}`,
      processedBy: req.userId,
      processedAt: new Date()
    });
    
    await payoutTransaction.save();
    
    // Marquer les transactions correspondantes comme traitées
    let remainingAmount = amount;
    for (const trans of pendingTransactions) {
      if (remainingAmount <= 0) break;
      
      const amountToMark = Math.min(trans.netAmount, remainingAmount);
      trans.status = 'processing';
      trans.paymentDetails = {
        ...trans.paymentDetails,
        payoutTransactionId: payoutTransaction._id,
        paidAmount: amountToMark
      };
      await trans.save();
      remainingAmount -= amountToMark;
    }
    
    // Notification au vendeur
    const notification = new Notification({
      userId: sellerId,
      title: '💰 Paiement en cours',
      message: `Un paiement de ${amount}€ a été initié. Il sera traité sous 48h.`,
      type: 'seller_payout',
      isRead: false,
      metadata: { transactionId: payoutTransaction._id }
    });
    await notification.save();
    
    res.json({ success: true, transaction: payoutTransaction });
  } catch (error) {
    console.error('Erreur paiement vendeur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Statistiques financières globales (admin)
router.get('/financial-stats', authMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const [totalRevenue, totalCommission, pendingPayouts, monthlyStats, sellerStats] = await Promise.all([
      Transaction.aggregate([
        { $match: { type: 'order_payment', status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Transaction.aggregate([
        { $match: { type: 'order_payment', status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$commission' } } }
      ]),
      Transaction.aggregate([
        { $match: { type: 'seller_payout', status: 'pending' } },
        { $group: { _id: null, total: { $sum: '$netAmount' } } }
      ]),
      Transaction.aggregate([
        { $match: { type: 'order_payment', status: 'completed' } },
        { $group: { 
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          revenue: { $sum: '$amount' },
          commission: { $sum: '$commission' }
        }},
        { $sort: { _id: 1 } },
        { $limit: 12 }
      ]),
      Transaction.aggregate([
        { $match: { type: 'seller_payout', status: { $in: ['completed', 'processing'] } } },
        { $group: { 
          _id: '$sellerId',
          sellerName: { $first: '$sellerName' },
          total: { $sum: '$netAmount' }
        }},
        { $sort: { total: -1 } },
        { $limit: 10 }
      ])
    ]);
    
    res.json({
      totalRevenue: totalRevenue[0]?.total || 0,
      totalCommission: totalCommission[0]?.total || 0,
      pendingPayouts: pendingPayouts[0]?.total || 0,
      monthlyStats,
      topSellers: sellerStats
    });
  } catch (error) {
    console.error('Erreur stats financières:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;