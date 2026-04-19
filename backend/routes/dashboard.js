const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Notification = require('../models/Notification');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Statistiques générales du dashboard
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    // Récupérer les commandes de l'utilisateur
    const orders = await Order.find({ userId: req.userId }).sort('-createdAt');
    
    // Calculer les stats
    const totalOrders = orders.length;
    const totalSpent = orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
    const recentOrders = orders.slice(0, 3);
    
    // Récupérer la wishlist (produits où l'utilisateur est dans wishlistedBy)
    const wishlist = await Product.find({ 
      wishlistedBy: req.userId,
      isActive: true 
    });
    const wishlistCount = wishlist.length;
    
    // Récupérer les notifications non lues
    const unreadNotifications = await Notification.countDocuments({ 
      userId: req.userId, 
      isRead: false 
    });
    
    // Récupérer les véhicules
    const user = await User.findById(req.userId).select('vehicles');
    const vehiclesCount = user?.vehicles?.length || 0;
    
    // Récupérer les notifications récentes
    const recentNotifications = await Notification.find({ userId: req.userId })
      .sort('-createdAt')
      .limit(5);
    
    res.json({
      totalOrders,
      totalSpent,
      wishlistCount,
      unreadNotifications,
      vehiclesCount,
      recentOrders,
      recentNotifications
    });
  } catch (error) {
    console.error('Erreur stats dashboard:', error);
    res.status(500).json({ message: error.message });
  }
});

// Prédiction de budget (basée sur l'historique des 6 derniers mois)
router.get('/budget-prediction', authMiddleware, async (req, res) => {
  try {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const orders = await Order.find({ 
      userId: req.userId,
      createdAt: { $gte: sixMonthsAgo }
    });
    
    if (orders.length === 0) {
      return res.json({
        monthlyAvg: 0,
        nextQuarter: 0,
        recommendation: 'Commencez vos achats pour voir vos prédictions',
        chartData: [
          { month: 'Jan', amount: 0 },
          { month: 'Fév', amount: 0 },
          { month: 'Mar', amount: 0 },
          { month: 'Avr', amount: 0 },
          { month: 'Mai', amount: 0 },
          { month: 'Juin', amount: 0 }
        ]
      });
    }
    
    // Calculer la moyenne mensuelle
    const monthlyAvg = orders.reduce((sum, order) => sum + order.totalAmount, 0) / 6;
    const nextQuarter = Math.round(monthlyAvg * 3);
    
    // Générer les données pour le graphique (6 derniers mois)
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin'];
    const monthlyTotals = new Array(6).fill(0);
    
    orders.forEach(order => {
      const orderMonth = new Date(order.createdAt).getMonth();
      if (orderMonth < 6) {
        monthlyTotals[orderMonth] += order.totalAmount;
      }
    });
    
    const chartData = months.map((month, idx) => ({
      month,
      amount: monthlyTotals[idx]
    }));
    
    let recommendation = '';
    if (nextQuarter > 5000) {
      recommendation = 'Budget élevé prévu pour le prochain trimestre';
    } else if (nextQuarter > 2000) {
      recommendation = 'Budget modéré, quelques belles pièces à prévoir';
    } else {
      recommendation = 'Budget limité, explorez nos offres spéciales';
    }
    
    res.json({
      monthlyAvg: Math.round(monthlyAvg),
      nextQuarter,
      recommendation,
      chartData
    });
  } catch (error) {
    console.error('Erreur prédiction budget:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les préférences de notification
router.get('/notifications/preferences', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('notificationPreferences');
    res.json(user?.notificationPreferences || {
      emailDigest: true,
      pushNotifications: true,
      smsMarketing: false
    });
  } catch (error) {
    console.error('Erreur chargement préférences:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Mettre à jour les préférences de notification
router.put('/notifications/preferences', authMiddleware, async (req, res) => {
  try {
    const { emailDigest, pushNotifications, smsMarketing } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.userId,
      {
        notificationPreferences: {
          emailDigest: emailDigest ?? true,
          pushNotifications: pushNotifications ?? true,
          smsMarketing: smsMarketing ?? false
        }
      },
      { new: true }
    );
    
    res.json({ success: true, preferences: user.notificationPreferences });
  } catch (error) {
    console.error('Erreur mise à jour préférences:', error);
    res.status(500).json({ message: error.message });
  }
});



module.exports = router;