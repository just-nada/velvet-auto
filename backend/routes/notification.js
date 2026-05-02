// backend/routes/notification.js
const express = require('express');
const router = express.Router();  // ← AJOUTEZ CETTE LIGNE
const authMiddleware = require('../middleware/auth');
const Notification = require('../models/Notification');

// GET - Récupérer toutes les notifications de l'utilisateur
// backend/routes/notification.js
router.get('/', authMiddleware, async (req, res) => {
  try {
    console.log('🔵 [NOTIF] Récupération notifications pour userId:', req.userId);
    
    const notifications = await Notification.find({ userId: req.userId })
      .sort({ createdAt: -1 });
    
    console.log(`🔵 [NOTIF] ${notifications.length} notifications trouvées`);
    notifications.forEach(n => {
      console.log(`  - ${n.title} (${n.type}) - Lu: ${n.isRead}`);
    });
    
    res.json(notifications);
  } catch (error) {
    console.error('🔴 [NOTIF] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Compter les notifications non lues
router.get('/unread-count', authMiddleware, async (req, res) => {
  try {
    const count = await Notification.countDocuments({ 
      userId: req.userId, 
      isRead: false 
    });
    res.json({ count });
  } catch (error) {
    console.error('Erreur compteur notifications:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Marquer une notification comme lue
router.put('/:id/read', authMiddleware, async (req, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { isRead: true }
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur marquage lu:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Marquer toutes les notifications comme lues
router.put('/read-all', authMiddleware, async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.userId, isRead: false },
      { isRead: true }
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur marquage tout lu:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer une notification
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await Notification.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;