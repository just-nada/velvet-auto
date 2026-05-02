const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Conversation = require('../models/Conversation');
const User = require('../models/User');

// Middleware admin (vous pouvez l’adapter selon votre code)
const adminMiddleware = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès admin requis' });
    }
    next();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

router.use(authMiddleware, adminMiddleware);

// Récupérer toutes les conversations de l'admin
router.get('/conversations', async (req, res) => {
  try {
    const adminId = req.userId;
    const conversations = await Conversation.find({ 'participants.userId': adminId }).sort('-updatedAt');
    const enriched = [];
    for (const conv of conversations) {
      const other = conv.participants.find(p => p.userId.toString() !== adminId.toString());
      if (!other) continue;
      const user = await User.findById(other.userId).select('name email avatar role');
      if (!user) continue;
      const unreadCount = conv.messages.filter(m =>
        m.senderId && m.senderId.toString() !== adminId.toString() && !m.readBy.includes(adminId)
      ).length;
      enriched.push({
        _id: conv._id,
        userId: user._id,
        userName: user.name,
        userEmail: user.email,
        userAvatar: user.avatar,
        userType: user.role,
        lastMessage: conv.lastMessage || '',
        lastMessageTime: conv.lastMessageTime || conv.updatedAt,
        unreadCount
      });
    }
    res.json(enriched);
  } catch (error) {
    console.error('Erreur conversations admin:', error);
    res.status(500).json({ message: error.message });
  }
});

// Récupérer les messages d'une conversation avec un utilisateur
router.get('/conversations/:userId/messages', async (req, res) => {
  try {
    const adminId = req.userId;
    const { userId } = req.params;
    const conversation = await Conversation.findOne({ 'participants.userId': { $all: [adminId, userId] } });
    if (!conversation) return res.json([]);
    let modified = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() === userId && !msg.readBy.includes(adminId)) {
        msg.readBy.push(adminId);
        modified = true;
      }
    });
    if (modified) await conversation.save();
    const formatted = conversation.messages.map(msg => ({
      _id: msg._id,
      content: msg.content,
      senderId: msg.senderId,
      senderRole: msg.senderRole,
      createdAt: msg.timestamp || msg.createdAt,
      type: msg.type || 'text',
      imageUrl: msg.imageUrl,
      productId: msg.productId,
      productName: msg.productName,
      productPrice: msg.productPrice
    }));
    res.json(formatted);
  } catch (error) {
    console.error('Erreur messages conversation:', error);
    res.status(500).json({ message: error.message });
  }
});

// Envoyer un message (crée la conversation si elle n'existe pas)
router.post('/send/:userId', async (req, res) => {
  try {
    const adminId = req.userId;
    const { userId } = req.params;
    const { message, type, imageUrl, productId, productName, productPrice } = req.body;
    const adminUser = await User.findById(adminId);
    const targetUser = await User.findById(userId);
    if (!adminUser || !targetUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    let conversation = await Conversation.findOne({ 'participants.userId': { $all: [adminId, userId] } });
    if (!conversation) {
      conversation = new Conversation({
        participants: [
          { userId: adminId, role: 'admin', name: adminUser.name, avatar: adminUser.avatar },
          { userId: userId, role: targetUser.role, name: targetUser.name, avatar: targetUser.avatar }
        ],
        messages: [],
        type: 'direct'
      });
    }
    const messageObj = {
      content: message,
      senderId: adminId,
      senderName: adminUser.name,
      senderRole: 'admin',
      timestamp: new Date(),
      readBy: [adminId],
      type: type || 'text'
    };
    if (type === 'image' && imageUrl) messageObj.imageUrl = imageUrl;
    if (type === 'product' && productId) {
      messageObj.productId = productId;
      messageObj.productName = productName;
      messageObj.productPrice = productPrice;
    }
    conversation.messages.push(messageObj);
    conversation.lastMessage = message;
    conversation.lastMessageTime = new Date();
    conversation.updatedAt = new Date();
    await conversation.save();
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${userId}`).emit('new-message', {
        conversationId: conversation._id,
        senderId: adminId,
        message: {
          _id: messageObj._id,
          content: message,
          senderRole: 'admin',
          senderName: adminUser.name,
          timestamp: messageObj.timestamp
        }
      });
    }
    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('Erreur envoi message admin:', error);
    res.status(500).json({ message: error.message });
  }
});

// Marquer une conversation comme lue
router.put('/conversations/:userId/read', async (req, res) => {
  try {
    const adminId = req.userId;
    const { userId } = req.params;
    const conversation = await Conversation.findOne({ 'participants.userId': { $all: [adminId, userId] } });
    if (!conversation) return res.json({ success: true });
    let modified = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() === userId && !msg.readBy.includes(adminId)) {
        msg.readBy.push(adminId);
        modified = true;
      }
    });
    if (modified) await conversation.save();
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur marquage lu:', error);
    res.status(500).json({ message: error.message });
  }
});

// Supprimer une conversation
router.delete('/conversations/:conversationId', async (req, res) => {
  try {
    const { conversationId } = req.params;
    await Conversation.findByIdAndDelete(conversationId);
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression conversation:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;