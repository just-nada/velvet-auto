// backend/routes/user.js - Au tout début du fichier
console.log('🟢 [user.js] Fichier chargé avec succès');

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

// Demander à devenir vendeur
router.post('/request-seller', authMiddleware, async (req, res) => {
  console.log('🔵 [user.js] Route /request-seller appelée');
  console.log('🔵 [user.js] userId:', req.userId);
  
  try {
    console.log('🔵 [user.js] Recherche utilisateur...');
    const user = await User.findById(req.userId);
    
    if (!user) {
      console.log('🔴 [user.js] Utilisateur non trouvé');
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    console.log('🔵 [user.js] Utilisateur trouvé:', { 
      id: user._id, 
      email: user.email, 
      role: user.role,
      hasSellerRequest: !!user.sellerRequest,
      sellerRequestStatus: user.sellerRequest?.status
    });
    
    // Déjà vendeur ?
    if (user.role === 'seller') {
      console.log('🔴 [user.js] Utilisateur déjà vendeur');
      return res.status(400).json({ message: 'Vous êtes déjà vendeur' });
    }
    
    if (user.role === 'admin') {
      console.log('🔴 [user.js] Utilisateur est admin');
      return res.status(400).json({ message: 'L\'administrateur a déjà tous les droits' });
    }
    
    // Vérifier si une demande est déjà en attente
    if (user.sellerRequest && user.sellerRequest.status === 'pending') {
      console.log('🔴 [user.js] Demande déjà en attente');
      return res.status(400).json({ message: 'Vous avez déjà une demande en attente' });
    }
    
    console.log('🔵 [user.js] Création de la demande...');
    const { storeName, storeDescription } = req.body;
    
    user.sellerRequest = {
      status: 'pending',
      requestedAt: new Date(),
      storeName: storeName || `${user.name}'s Shop`,
      storeDescription: storeDescription || ''
    };
    
    console.log('🔵 [user.js] Sauvegarde...');
    await user.save();
    
    console.log('✅ [user.js] Demande enregistrée avec succès');
    res.json({ success: true, message: 'Votre demande a été envoyée à l\'administrateur' });
    
  } catch (error) {
    console.error('🔴 [user.js] ERREUR CATCH:', error);
    console.error('🔴 [user.js] Message:', error.message);
    console.error('🔴 [user.js] Stack:', error.stack);
    res.status(500).json({ 
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Vérifier le statut de la demande
router.get('/seller-request-status', authMiddleware, async (req, res) => {
  console.log('🔵 [user.js] Route /seller-request-status appelée');
  
  try {
    const user = await User.findById(req.userId);
    
    if (!user) {
      console.log('🔴 [user.js] Utilisateur non trouvé');
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    console.log('🔵 [user.js] Statut:', {
      status: user.sellerRequest?.status,
      isSeller: user.role === 'seller'
    });
    
    res.json({
      status: user.sellerRequest?.status || null,
      rejectionReason: user.sellerRequest?.rejectionReason || null,
      requestedAt: user.sellerRequest?.requestedAt || null,
      isSeller: user.role === 'seller'
    });
  } catch (error) {
    console.error('🔴 [user.js] ERREUR:', error);
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/users.js - Ajoutez cette route
router.get('/:id/info', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('name email avatar role');
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Formater l'URL de l'avatar
    let avatarUrl = user.avatar;
    if (avatarUrl && !avatarUrl.startsWith('http') && !avatarUrl.startsWith('data:')) {
      if (avatarUrl.startsWith('/uploads/')) {
        avatarUrl = `http://localhost:5000${avatarUrl}`;
      } else {
        avatarUrl = `http://localhost:5000/uploads/avatars/${avatarUrl}`;
      }
    }
    
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: avatarUrl,
      role: user.role
    });
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;