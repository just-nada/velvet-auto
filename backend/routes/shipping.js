// backend/routes/shipping.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const ShippingAddress = require('../models/ShippingAddress');

// GET - Toutes les adresses de l'utilisateur
router.get('/addresses', authMiddleware, async (req, res) => {
  try {
    const addresses = await ShippingAddress.find({ userId: req.userId }).sort({ isDefault: -1, createdAt: -1 });
    res.json(addresses);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Ajouter une adresse
router.post('/addresses', authMiddleware, async (req, res) => {
  try {
    const { name, firstName, lastName, phone, street, wilaya, commune, postalCode, isDefault } = req.body;
    
    if (isDefault) {
      await ShippingAddress.updateMany({ userId: req.userId }, { isDefault: false });
    }
    
    const address = new ShippingAddress({
      userId: req.userId,
      name,
      firstName,
      lastName,
      phone,
      street,
      wilaya,
      commune,
      postalCode,
      isDefault: isDefault || false
    });
    
    await address.save();
    res.status(201).json(address);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Définir adresse par défaut
router.put('/addresses/:id/default', authMiddleware, async (req, res) => {
  try {
    await ShippingAddress.updateMany({ userId: req.userId }, { isDefault: false });
    await ShippingAddress.updateOne({ _id: req.params.id, userId: req.userId }, { isDefault: true });
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer une adresse
router.delete('/addresses/:id', authMiddleware, async (req, res) => {
  try {
    await ShippingAddress.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Calculer les frais de livraison
router.post('/calculate', authMiddleware, async (req, res) => {
  try {
    const { wilaya, deliveryMethod } = req.body;
    
    const shippingFees = {
      standard: 0,
      express: 450,
      concierge: 1200
    };
    
    const remoteWilayas = ['ADRAR', 'TAMANRASSET', 'ILLIZI', 'TIMIMOUN', 'BORDJ BADJI MOKHTAR'];
    const isRemote = remoteWilayas.includes(wilaya);
    
    let totalFees = shippingFees[deliveryMethod] || 0;
    if (isRemote && deliveryMethod === 'standard') totalFees += 200;
    
    res.json({
      method: deliveryMethod,
      basePrice: shippingFees[deliveryMethod] || 0,
      surcharge: isRemote ? 200 : 0,
      total: totalFees,
      estimatedDays: deliveryMethod === 'express' ? '24-48h' : (deliveryMethod === 'concierge' ? '24h' : '5-7 jours')
    });
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;