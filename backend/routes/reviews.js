const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Review = require('../models/Review');
const Order = require('../models/Order');
const User = require('../models/User');

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { productId, orderId, rating, comment } = req.body;
    if (!productId || !orderId || !rating || !comment) {
      return res.status(400).json({ message: 'Tous les champs sont requis' });
    }
    const order = await Order.findOne({ _id: orderId, userId: req.userId });
    if (!order) {
      return res.status(403).json({ message: 'Commande non trouvée ou non autorisée' });
    }
    // Comparaison robuste des IDs
    const productIdStr = productId.toString();
    const productInOrder = order.items.some(item => {
      const itemProductId = item.productId?._id ? item.productId._id.toString() : item.productId?.toString();
      return itemProductId === productIdStr;
    });
    if (!productInOrder) {
      return res.status(403).json({ message: 'Ce produit ne fait pas partie de votre commande' });
    }
    const existing = await Review.findOne({ productId, userId: req.userId, orderId });
    if (existing) {
      return res.status(400).json({ message: 'Vous avez déjà laissé un avis pour ce produit' });
    }
    const user = await User.findById(req.userId);
    const review = new Review({
      productId,
      userId: req.userId,
      userName: user.name,
      orderId,
      rating,
      comment
    });
    await review.save();
    res.status(201).json(review);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

router.get('/product/:productId', async (req, res) => {
  try {
    const reviews = await Review.find({ productId: req.params.productId })
      .populate('userId', 'name avatar')
      .sort('-createdAt');
    // Formater la réponse pour inclure avatar
    const formatted = reviews.map(rev => ({
      _id: rev._id,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      userName: rev.userId?.name || rev.userName || 'Anonyme',
      userAvatar: rev.userId?.avatar || null,
      userId: rev.userId?._id || rev.userId
    }));
    res.json(formatted);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

router.get('/my/product/:productId', authMiddleware, async (req, res) => {
  try {
    const review = await Review.findOne({ productId: req.params.productId, userId: req.userId });
    res.json({ hasReviewed: !!review });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ message: 'Avis non trouvé' });
    }
    if (review.userId.toString() !== req.userId) {
      return res.status(403).json({ message: 'Vous ne pouvez supprimer que vos propres avis' });
    }
    await review.deleteOne();
    res.json({ message: 'Avis supprimé avec succès' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/product-ratings', async (req, res) => {
  try {
    const ratings = await Review.aggregate([
      { $group: { _id: '$productId', avgRating: { $avg: '$rating' }, total: { $sum: 1 } } }
    ]);
    res.json(ratings.map(r => ({ productId: r._id, avgRating: r.avgRating, total: r.total })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;