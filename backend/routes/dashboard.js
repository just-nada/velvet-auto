const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Notification = require('../models/Notification');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// ─────────────────────────────────────────────────────────────────
// UTILITAIRES ML — Weighted Linear Regression + saisonnalité
// Modèle choisi : Régression linéaire pondérée (WLR) avec decay exponentiel
// Pourquoi ce modèle ?
//   - Fonctionne avec peu de données (dès 1 commande)
//   - Les données récentes ont plus de poids que les anciennes
//   - Capture la tendance haussière/baissière réelle du client
//   - Pas de dépendance externe (tout en JS natif)
// ─────────────────────────────────────────────────────────────────

/**
 * Agrège les commandes par mois sur les N derniers mois.
 * Retourne un tableau de { month, label, amount, index }
 */
function aggregateByMonth(orders, numMonths = 12) {
  const now = new Date();
  const buckets = [];

  for (let i = numMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      year: d.getFullYear(),
      month: d.getMonth(),       // 0-11
      label: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
      amount: 0,
      index: numMonths - 1 - i   // 0 = le plus ancien
    });
  }

  orders.forEach(order => {
    const d = new Date(order.createdAt);
    const bucket = buckets.find(b => b.year === d.getFullYear() && b.month === d.getMonth());
    if (bucket) bucket.amount += order.totalAmount || 0;
  });

  return buckets;
}

/**
 * Régression linéaire pondérée (Weighted Least Squares).
 * Les mois récents ont un poids exp(decay * index).
 * Retourne { slope, intercept }
 */
function weightedLinearRegression(data, decay = 0.15) {
  const n = data.length;
  if (n === 0) return { slope: 0, intercept: 0 };
  if (n === 1) return { slope: 0, intercept: data[0].amount };

  // Poids exponentiels : le mois le plus récent a le poids le plus élevé
  const weights = data.map(d => Math.exp(decay * d.index));
  const sumW = weights.reduce((a, b) => a + b, 0);

  const xMean = data.reduce((s, d, i) => s + weights[i] * d.index, 0) / sumW;
  const yMean = data.reduce((s, d, i) => s + weights[i] * d.amount, 0) / sumW;

  let num = 0, den = 0;
  data.forEach((d, i) => {
    num += weights[i] * (d.index - xMean) * (d.amount - yMean);
    den += weights[i] * (d.index - xMean) ** 2;
  });

  const slope = den !== 0 ? num / den : 0;
  const intercept = yMean - slope * xMean;
  return { slope, intercept };
}

/**
 * Prédit le montant pour les N prochains mois.
 * Applique un coefficient saisonnier basé sur le mois calendaire.
 */
function predictNextMonths(slope, intercept, lastIndex, numMonths = 3) {
  // Coefficients saisonniers moyens (industrie e-commerce mode/luxe)
  // Index 0 = Janvier, 11 = Décembre
  const seasonality = [0.85, 0.80, 0.90, 0.95, 1.00, 1.05, 0.90, 0.95, 1.10, 1.05, 1.30, 1.45];

  const now = new Date();
  const predictions = [];

  for (let i = 1; i <= numMonths; i++) {
    const futureIndex = lastIndex + i;
    const rawPrediction = slope * futureIndex + intercept;
    const futureDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const coeff = seasonality[futureDate.getMonth()];
    const amount = Math.max(0, Math.round(rawPrediction * coeff));
    predictions.push({
      month: futureDate.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
      amount,
      predicted: true
    });
  }

  return predictions;
}

// ─────────────────────────────────────────────────────────────────
// ROUTE : Statistiques du dashboard
// GET /api/dashboard/stats
// ─────────────────────────────────────────────────────────────────
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const [orders, wishlistCount, unreadNotifications, user] = await Promise.all([
      Order.find({ userId: req.userId }).sort('-createdAt'),
      Product.countDocuments({ wishlistedBy: req.userId, isActive: true }).catch(() => 0),
      Notification.countDocuments({ userId: req.userId, isRead: false }).catch(() => 0),
      User.findById(req.userId).select('vehicles favorites')
    ]);

    // Compter les favoris via User.favorites si Product.wishlistedBy n'existe pas
    const favCount = wishlistCount || (user?.favorites?.length || 0);

    const totalOrders = orders.length;
    const totalSpent = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    res.json({
      totalOrders,
      totalSpent: Math.round(totalSpent * 100) / 100,
      wishlistCount: favCount,
      unreadNotifications,
      vehiclesCount: user?.vehicles?.length || 0
    });
  } catch (error) {
    console.error('Erreur stats dashboard:', error);
    res.status(500).json({ message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────
// ROUTE : Prédiction de budget (ML)
// GET /api/dashboard/budget-prediction
// Modèle : Weighted Linear Regression + saisonnalité calendaire
// ─────────────────────────────────────────────────────────────────
router.get('/budget-prediction', authMiddleware, async (req, res) => {
  try {
    // Récupérer toutes les commandes du client (max 24 mois)
    const twentyFourMonthsAgo = new Date();
    twentyFourMonthsAgo.setMonth(twentyFourMonthsAgo.getMonth() - 24);

    const orders = await Order.find({
      userId: req.userId,
      createdAt: { $gte: twentyFourMonthsAgo },
      orderStatus: { $ne: 'cancelled' }
    }).sort('createdAt');

    // Pas de données → retour vide avec message
    if (orders.length === 0) {
      const emptyMonths = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        emptyMonths.push({
          month: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
          amount: 0
        });
      }
      return res.json({
        monthlyAvg: 0,
        nextQuarter: 0,
        trend: 'neutral',
        trendPercent: 0,
        recommendation: 'Passez votre première commande pour activer les prédictions personnalisées.',
        chartData: emptyMonths,
        predictions: [],
        modelInfo: 'Données insuffisantes'
      });
    }

    // Agréger sur 12 mois
    const buckets = aggregateByMonth(orders, 12);

    // Entraînement du modèle WLR
    const trainingData = buckets.filter(b => b.amount > 0);
    const { slope, intercept } = weightedLinearRegression(trainingData, 0.20);

    // Prédictions 3 prochains mois
    const lastIndex = buckets[buckets.length - 1].index;
    const predictions = predictNextMonths(slope, intercept, lastIndex, 3);
    const nextQuarter = predictions.reduce((s, p) => s + p.amount, 0);

    // Moyenne mensuelle réelle (6 derniers mois non nuls)
    const lastSixNonZero = buckets.slice(-6).filter(b => b.amount > 0);
    const monthlyAvg = lastSixNonZero.length > 0
      ? Math.round(lastSixNonZero.reduce((s, b) => s + b.amount, 0) / lastSixNonZero.length)
      : 0;

    // Tendance : comparaison 3 premiers vs 3 derniers mois actifs
    const activeBuckets = buckets.filter(b => b.amount > 0);
    let trend = 'neutral';
    let trendPercent = 0;
    if (activeBuckets.length >= 2) {
      const first = activeBuckets[0].amount;
      const last = activeBuckets[activeBuckets.length - 1].amount;
      trendPercent = first > 0 ? Math.round(((last - first) / first) * 100) : 0;
      trend = trendPercent > 5 ? 'up' : trendPercent < -5 ? 'down' : 'neutral';
    }

    // Recommandation personnalisée
    let recommendation = '';
    if (trend === 'up') {
      recommendation = `Votre budget est en hausse de ${trendPercent}% — le prochain trimestre s'annonce actif.`;
    } else if (trend === 'down') {
      recommendation = `Votre activité a ralenti de ${Math.abs(trendPercent)}% — consultez nos offres exclusives.`;
    } else if (nextQuarter > 5000) {
      recommendation = 'Budget élevé prévu — pensez à nos offres VIP pour ce trimestre.';
    } else if (nextQuarter > 1000) {
      recommendation = 'Budget modéré prévu — quelques belles pièces vous attendent.';
    } else {
      recommendation = 'Explorez nos nouvelles collections et offres spéciales.';
    }

    // ChartData = historique réel + prédictions futures (style différent)
    const historicalData = buckets.map(b => ({
      month: b.label,
      amount: Math.round(b.amount),
      predicted: false
    }));

    const chartData = [...historicalData, ...predictions];

    res.json({
      monthlyAvg,
      nextQuarter,
      trend,
      trendPercent,
      recommendation,
      chartData,
      predictions,
      modelInfo: `WLR sur ${trainingData.length} mois de données`
    });
  } catch (error) {
    console.error('Erreur prédiction budget:', error);
    res.status(500).json({ message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────
// ROUTES : Préférences de notification (inchangées)
// ─────────────────────────────────────────────────────────────────
router.get('/notifications/preferences', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('notificationPreferences');
    res.json(user?.notificationPreferences || {
      emailDigest: true,
      pushNotifications: true,
      smsMarketing: false
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/notifications/preferences', authMiddleware, async (req, res) => {
  try {
    const { emailDigest, pushNotifications, smsMarketing } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { notificationPreferences: { emailDigest: emailDigest ?? true, pushNotifications: pushNotifications ?? true, smsMarketing: smsMarketing ?? false } },
      { new: true }
    );
    res.json({ success: true, preferences: user.notificationPreferences });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;