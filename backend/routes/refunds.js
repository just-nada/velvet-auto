// backend/routes/refunds.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin'); // ✅ Import du middleware admin
const Order = require('../models/Order');
const RefundRequest = require('../models/RefundRequest');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const User = require('../models/User');

// POST - Client demande un remboursement
router.post('/request', authMiddleware, async (req, res) => {
  try {
    const { orderId, reason, reasonDescription, proofImage, additionalInfo } = req.body;
    console.log('🔵 [REFUND] Demande de remboursement pour commande:', orderId);

    const order = await Order.findOne({ _id: orderId, userId: req.userId });
    if (!order) return res.status(404).json({ message: 'Commande non trouvée' });
    if (order.orderStatus !== 'delivered') return res.status(400).json({ message: 'Seules les commandes livrées peuvent être remboursées' });
    if (order.paymentStatus !== 'paid') return res.status(400).json({ message: 'Cette commande n\'a pas été payée' });

    const existingRequest = await RefundRequest.findOne({ orderId: order._id, status: { $in: ['pending', 'approved'] } });
    if (existingRequest) return res.status(400).json({ message: 'Une demande de remboursement est déjà en cours', existingRequest });

    const sellerId = order.items[0]?.sellerId;
    if (!sellerId) return res.status(400).json({ message: 'Vendeur non identifié' });

    const refundRequest = new RefundRequest({
      orderId: order._id,
      userId: req.userId,
      sellerId: sellerId,
      amount: order.totalAmount,
      reason,
      reasonDescription,
      proofImage,
      additionalInfo,
      status: 'pending'
    });
    await refundRequest.save();
    console.log('✅ [REFUND] Demande créée:', refundRequest._id);

    // Notification au vendeur
    const notification = new Notification({
      userId: sellerId,
      title: '💰 Demande de remboursement',
      message: `Le client demande un remboursement pour la commande ${order.orderNumber}. Raison: ${reasonDescription.substring(0, 50)}...`,
      type: 'refund_request',
      isRead: false,
      metadata: { refundRequestId: refundRequest._id, orderId: order._id }
    });
    await notification.save();

    // Notification à l'admin
    const admin = await User.findOne({ role: 'admin' });
    if (admin) {
      const adminNotification = new Notification({
        userId: admin._id,
        title: '💰 Nouvelle demande de remboursement',
        message: `Demande de remboursement pour la commande ${order.orderNumber} par ${order.userName}`,
        type: 'refund_request',
        isRead: false,
        metadata: { refundRequestId: refundRequest._id, orderId: order._id }
      });
      await adminNotification.save();
    }

    res.json({ success: true, refundRequest });
  } catch (error) {
    console.error('❌ Erreur demande remboursement:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Vérifier si une demande existe déjà pour une commande
router.get('/check/:orderId', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const existingRequest = await RefundRequest.findOne({ orderId, userId: req.userId });
    res.json({ hasRequest: !!existingRequest, request: existingRequest, status: existingRequest?.status || null });
  } catch (error) {
    console.error('❌ Erreur vérification:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les demandes de remboursement (vendeur/admin)
router.get('/requests', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const isAdmin = user.role === 'admin';
    const isSeller = user.role === 'seller';
    let query = {};
    if (isSeller) query = { sellerId: req.userId };
    const requests = await RefundRequest.find(query)
      .populate('orderId', 'orderNumber totalAmount createdAt')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    console.error('❌ Erreur récupération demandes:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Détails d'une demande
router.get('/request/:id', authMiddleware, async (req, res) => {
  try {
    const request = await RefundRequest.findById(req.params.id)
      .populate('orderId')
      .populate('userId', 'name email phone')
      .populate('sellerId', 'name email');
    if (!request) return res.status(404).json({ message: 'Demande non trouvée' });
    res.json(request);
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Approuver une demande de remboursement (vendeur/admin)
router.put('/request/:id/approve', authMiddleware, async (req, res) => {
  try {
    const { sellerResponse, refundAmount } = req.body;
    const request = await RefundRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: 'Demande non trouvée' });

    const user = await User.findById(req.userId);
    const isAdmin = user.role === 'admin';
    const isSeller = request.sellerId.toString() === req.userId;
    if (!isAdmin && !isSeller) return res.status(403).json({ message: 'Accès non autorisé' });

    request.status = 'approved';
    request.sellerResponse = sellerResponse;
    request.sellerResponseAt = new Date();
    request.refundAmount = refundAmount || request.amount;
    request.updatedAt = new Date();
    await request.save();

    const order = await Order.findById(request.orderId);
    order.paymentStatus = 'refunded';
    order.refundedAt = new Date();
    order.refundReason = request.reasonDescription;
    await order.save();

    // Créer une transaction de remboursement
    const refundTransaction = new Transaction({
      type: 'refund',
      amount: request.refundAmount,
      orderId: order._id,
      buyerId: request.userId,
      sellerId: request.sellerId,
      status: 'completed',
      description: `Remboursement approuvé pour la commande ${order.orderNumber}`,
      metadata: { refundRequestId: request._id, reason: request.reasonDescription }
    });
    await refundTransaction.save();

    // ✅ DÉDUIRE LE MONTANT NET DES GAINS DU VENDEUR
    const seller = await User.findById(request.sellerId);
    if (seller) {
      const netRefund = request.refundAmount * 0.85; // Commission de 15% déjà déduite à l'origine
      seller.sellerInfo.totalEarnings -= netRefund;
      await seller.save();
      console.log(`💰 Gains du vendeur ${seller.name} diminués de ${netRefund}€ suite au remboursement`);

      // Émettre un événement Socket.IO pour mise à jour temps réel
      const io = req.app.get('io');
      if (io) {
        io.to(`user_${seller._id}`).emit('seller-earnings-updated', {
          newEarnings: seller.sellerInfo.totalEarnings,
          transaction: refundTransaction
        });
      }
    }

    // Notification au client
    const notification = new Notification({
      userId: request.userId,
      title: '✅ Remboursement approuvé',
      message: `Votre demande de remboursement pour la commande ${order.orderNumber} a été approuvée. Le montant de ${request.refundAmount} DA vous sera remboursé sous 48h.`,
      type: 'refund_approved',
      isRead: false,
      metadata: { refundRequestId: request._id, orderId: order._id }
    });
    await notification.save();

    console.log('✅ [REFUND] Demande approuvée:', request._id);
    res.json({ success: true, request });
  } catch (error) {
    console.error('❌ Erreur approbation:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Refuser une demande de remboursement
router.put('/request/:id/reject', authMiddleware, async (req, res) => {
  try {
    const { sellerResponse } = req.body;
    const request = await RefundRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: 'Demande non trouvée' });

    const user = await User.findById(req.userId);
    const isAdmin = user.role === 'admin';
    const isSeller = request.sellerId.toString() === req.userId;
    if (!isAdmin && !isSeller) return res.status(403).json({ message: 'Accès non autorisé' });

    request.status = 'rejected';
    request.sellerResponse = sellerResponse;
    request.sellerResponseAt = new Date();
    request.updatedAt = new Date();
    await request.save();

    const order = await Order.findById(request.orderId);
    const notification = new Notification({
      userId: request.userId,
      title: '❌ Remboursement refusé',
      message: `Votre demande de remboursement pour la commande ${order?.orderNumber || 'inconnue'} a été refusée. Raison: ${sellerResponse || 'Non conforme aux conditions'}`,
      type: 'refund_rejected',
      isRead: false,
      metadata: { refundRequestId: request._id, orderId: request.orderId }
    });
    await notification.save();

    console.log('✅ [REFUND] Demande refusée:', request._id);
    res.json({ success: true, request });
  } catch (error) {
    console.error('❌ Erreur refus:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Statistiques des demandes de remboursement
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const isAdmin = user.role === 'admin';
    const isSeller = user.role === 'seller';
    let query = {};
    if (isSeller) query = { sellerId: req.userId };

    const stats = {
      total: await RefundRequest.countDocuments(query),
      pending: await RefundRequest.countDocuments({ ...query, status: 'pending' }),
      approved: await RefundRequest.countDocuments({ ...query, status: 'approved' }),
      rejected: await RefundRequest.countDocuments({ ...query, status: 'rejected' }),
      totalAmount: await RefundRequest.aggregate([
        { $match: { ...query, status: 'approved' } },
        { $group: { _id: null, total: { $sum: '$refundAmount' } } }
      ])
    };
    res.json(stats);
  } catch (error) {
    console.error('❌ Erreur stats:', error);
    res.status(500).json({ message: error.message });
  }
});

// ✅ Route administrateur pour approuver un remboursement (avec déduction des gains vendeur)
// Cette route est redondante avec la précédente, mais elle utilise adminMiddleware.
// On la garde pour compatibilité, mais le cœur de la logique est déjà dans /request/:id/approve.
// Si vous voulez éviter la duplication, supprimez cette route.
router.put('/refunds/:refundId/approve', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const refund = await RefundRequest.findById(req.params.refundId).populate('orderId');
    if (!refund) return res.status(404).json({ message: 'Demande non trouvée' });

    refund.status = 'approved';
    refund.adminNotes = req.body.notes;
    refund.processedAt = new Date();
    await refund.save();

    const order = refund.orderId;
    const refundAmount = refund.amount;
    const sellerId = order.items[0].sellerId;

    const refundTx = new Transaction({
      type: 'refund',
      amount: -refundAmount,
      commission: -(refundAmount * 0.15),
      netAmount: -(refundAmount * 0.85),
      orderId: order._id,
      sellerId: sellerId,
      buyerId: order.userId,
      status: 'completed',
      description: `Remboursement commande ${order.orderNumber}`,
      metadata: { refundId: refund._id }
    });
    await refundTx.save();

    // ✅ DÉDUIRE LE NET DES GAINS DU VENDEUR
    const seller = await User.findById(sellerId);
    if (seller) {
      const netRefund = refundAmount * 0.85;
      seller.sellerInfo.totalEarnings -= netRefund;
      await seller.save();

      const io = req.app.get('io');
      if (io) io.to(`user_${sellerId}`).emit('seller-earnings-updated', { newEarnings: seller.sellerInfo.totalEarnings, transaction: refundTx });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur approbation remboursement:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;