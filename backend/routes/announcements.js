const express = require('express');
const router = express.Router();
const Announcement = require('../models/Announcement');

// GET - Annonces actives (publique)
router.get('/active', async (req, res) => {
  try {
    const announcements = await Announcement.find({ isActive: true }).sort('-createdAt');
    res.json(announcements);
  } catch (error) {
    console.error('Erreur GET active announcements:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;