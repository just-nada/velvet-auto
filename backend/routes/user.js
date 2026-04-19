const express = require('express');
const router = express.Router();
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

// Demander à devenir vendeur
router.post('/request-seller', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Déjà vendeur ? On peut quand même acheter (pas de problème)
    if (user.role === 'seller') {
      return res.status(400).json({ message: 'Vous êtes déjà vendeur' });
    }
    
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'L\'administrateur a déjà tous les droits' });
    }
    
    if (user.sellerRequest.status === 'pending') {
      return res.status(400).json({ message: 'Vous avez déjà une demande en attente' });
    }
    
    const { storeName, storeDescription } = req.body;
    
    user.sellerRequest = {
      status: 'pending',
      requestedAt: Date.now(),
      storeName: storeName || user.name,
      storeDescription: storeDescription || ''
    };
    
    await user.save();
    
    res.json({ message: 'Votre demande a été envoyée à l\'administrateur' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Vérifier le statut de la demande
router.get('/seller-request-status', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    res.json({
      status: user.sellerRequest.status,
      rejectionReason: user.sellerRequest.rejectionReason,
      requestedAt: user.sellerRequest.requestedAt,
      isSeller: user.role === 'seller'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});



module.exports = router;