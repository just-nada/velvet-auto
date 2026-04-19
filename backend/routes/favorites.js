// routes/favorites.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

// GET - Récupérer tous les favoris de l'utilisateur
router.get('/', authMiddleware, async (req, res) => {
  try {
    const User = require('../models/User');
    const user = await User.findById(req.userId).populate('favorites');
    
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    res.json(user.favorites || []);
  } catch (error) {
    console.error('Erreur GET /favorites:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Ajouter un produit aux favoris
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { productId } = req.body;
    
    if (!productId) {
      return res.status(400).json({ message: 'ID produit requis' });
    }
    
    const User = require('../models/User');
    const Product = require('../models/Product');
    
    // Vérifier que le produit existe
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Produit non trouvé' });
    }
    
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Vérifier si déjà dans les favoris
    if (!user.favorites) {
      user.favorites = [];
    }
    
    const alreadyExists = user.favorites.some(id => id.toString() === productId);
    if (alreadyExists) {
      return res.status(400).json({ message: 'Produit déjà dans les favoris' });
    }
    
    // Ajouter aux favoris
    user.favorites.push(productId);
    await user.save();
    
    res.status(201).json({ message: 'Produit ajouté aux favoris', favorites: user.favorites });
  } catch (error) {
    console.error('Erreur POST /favorites/add:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer un produit des favoris
router.delete('/:productId', authMiddleware, async (req, res) => {
  try {
    const { productId } = req.params;
    
    const User = require('../models/User');
    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    user.favorites = user.favorites.filter(id => id.toString() !== productId);
    await user.save();
    
    res.json({ message: 'Produit retiré des favoris', favorites: user.favorites });
  } catch (error) {
    console.error('Erreur DELETE /favorites/:productId:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Vider tous les favoris
router.delete('/clear/all', authMiddleware, async (req, res) => {
  try {
    const User = require('../models/User');
    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    user.favorites = [];
    await user.save();
    
    res.json({ message: 'Favoris vidés', favorites: [] });
  } catch (error) {
    console.error('Erreur DELETE /favorites/clear/all:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;