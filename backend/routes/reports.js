const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Report = require('../models/Report');
const Order = require('../models/Order');
const User = require('../models/User');

// POST /api/reports/seller - Signaler un vendeur
router.post('/seller', authMiddleware, async (req, res) => {
  try {
    const { sellerId, sellerName, orderId, reason, description } = req.body;
    if (!sellerId || !orderId || !reason || !description) {
      return res.status(400).json({ message: 'Tous les champs sont requis' });
    }
    // Vérifier que la commande appartient à l'utilisateur
    const order = await Order.findOne({ _id: orderId, userId: req.userId });
    if (!order) {
      return res.status(403).json({ message: 'Commande non trouvée ou non autorisée' });
    }
    // Vérifier qu'il n'y a pas déjà un signalement pour cette commande
    const existing = await Report.findOne({ orderId, reporterId: req.userId });
    if (existing) {
      return res.status(400).json({ message: 'Vous avez déjà signalé ce vendeur pour cette commande' });
    }
    const report = new Report({
      reporterId: req.userId,
      sellerId,
      sellerName,
      orderId,
      reason,
      description
    });
    await report.save();
    await User.findByIdAndUpdate(sellerId, { $inc: { reportCount: 1 } });
    res.status(201).json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

// GET /api/reports/my - Liste des signalements de l'utilisateur
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const reports = await Report.find({ reporterId: req.userId }).sort('-createdAt');
    res.json(reports);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;