// backend/routes/messages.js
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Conversation = require('../models/Conversation');
const User = require('../models/User');

// backend/routes/messages.js - Route corrigée
router.get('/admin/conversations', authMiddleware, async (req, res) => {
  try {
    console.log('🟢 [ADMIN] Récupération conversations pour userId:', req.userId);
    
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Récupérer TOUTES les conversations où l'admin participe OU qui ont des messages
    const conversations = await Conversation.find({
      type: 'direct',
      $or: [
        { 'participants.userId': req.userId },  // Admin participe
        { messages: { $exists: true, $not: { $size: 0 } } }  // Ou a des messages
      ]
    }).sort('-updatedAt');
    
    console.log(`🟢 [ADMIN] ${conversations.length} conversations brutes trouvées`);
    
    const enrichedConversations = [];
    
    for (const conv of conversations) {
      // Trouver l'autre participant (non-admin)
      let otherParticipant = conv.participants.find(p => p.userId.toString() !== req.userId);
      
      // Si pas d'autre participant, créer un participant virtuel à partir du premier message
      if (!otherParticipant && conv.messages.length > 0) {
        const firstMessage = conv.messages[0];
        if (firstMessage.senderId && firstMessage.senderId.toString() !== req.userId) {
          const sender = await User.findById(firstMessage.senderId);
          if (sender) {
            otherParticipant = { userId: sender._id, role: sender.role };
          }
        }
      }
      
      if (!otherParticipant) continue;
      
      const otherUser = await User.findById(otherParticipant.userId).select('name email avatar role');
      if (!otherUser) continue;
      
      // Calculer les messages non lus par l'admin
      const unreadCount = conv.messages.filter(m => 
        m.senderId && 
        m.senderId.toString() !== req.userId && 
        !m.readBy.includes(req.userId)
      ).length;
      
      enrichedConversations.push({
        _id: conv._id,
        userId: otherParticipant.userId,
        userName: otherUser.name || 'Utilisateur',
        userEmail: otherUser.email,
        userAvatar: otherUser.avatar,
        userType: otherUser.role || 'user',
        lastMessage: conv.lastMessage || (conv.messages[conv.messages.length - 1]?.content || 'Nouvelle conversation'),
        lastMessageTime: conv.lastMessageTime || conv.updatedAt,
        unreadCount: unreadCount
      });
    }
    
    console.log(`🟢 [ADMIN] ${enrichedConversations.length} conversations enrichies`);
    res.json(enrichedConversations);
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Messages d'une conversation (admin)
router.get('/admin/conversations/:conversationId/messages', authMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const conversation = await Conversation.findById(req.params.conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    // Marquer les messages comme lus par l'admin
    let updated = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() !== req.userId && !msg.readBy.includes(req.userId)) {
        msg.readBy.push(req.userId);
        updated = true;
      }
    });
    
    if (updated) {
      await conversation.save();
    }
    
    // Formater les messages pour l'affichage
    const formattedMessages = conversation.messages.map(msg => ({
      _id: msg._id,
      content: msg.content,
      senderId: msg.senderId,
      senderName: msg.senderName,
      senderRole: msg.senderRole,
      createdAt: msg.timestamp,
      type: msg.type || 'text',
      imageUrl: msg.imageUrl,
      productId: msg.productId,
      productName: msg.productName,
      productPrice: msg.productPrice,
      productImage: msg.productImage
    }));
    
    res.json(formattedMessages);
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Envoyer un message (admin vers utilisateur)
router.post('/admin/send/:userId', authMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;
    const { message, type, imageUrl, productId, productName, productPrice } = req.body;
    
    console.log(`🟢 [ADMIN] Envoi à ${userId}: ${message?.substring(0, 50)}`);
    
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Trouver ou créer la conversation
    let conversation = await Conversation.findOne({
      type: 'direct',
      'participants.userId': { $all: [req.userId, userId] }
    });
    
    if (!conversation) {
      conversation = new Conversation({
        participants: [
          { userId: req.userId, role: 'admin', name: admin.name, avatar: admin.avatar },
          { userId: userId, role: targetUser.role, name: targetUser.name, avatar: targetUser.avatar }
        ],
        messages: [],
        type: 'direct'
      });
    }
    
    // Créer le message
    const messageObj = {
      content: message,
      senderId: req.userId,
      senderName: admin.name,
      senderRole: 'admin',
      timestamp: new Date(),
      readBy: [req.userId],
      type: type || 'text'
    };
    
    if (type === 'image' && imageUrl) messageObj.imageUrl = imageUrl;
    if (type === 'product' && productId) {
      messageObj.productId = productId;
      messageObj.productName = productName;
      messageObj.productPrice = productPrice;
      if (productData?.images?.[0]) messageObj.productImage = productData.images[0];
    }
    
    conversation.messages.push(messageObj);
    conversation.lastMessage = message;
    conversation.lastMessageTime = new Date();
    conversation.updatedAt = new Date();
    await conversation.save();
    
    // Émettre via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${userId}`).emit('new-message', {
        conversationId: conversation._id,
        message: {
          ...messageObj,
          _id: messageObj._id || Date.now()
        }
      });
      console.log(`📤 Message émis à user_${userId}`);
    }
    
    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer une conversation (admin)
router.delete('/admin/conversations/:conversationId', authMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    await Conversation.findByIdAndDelete(req.params.conversationId);
    res.json({ success: true });
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Marquer une conversation comme lue
router.put('/admin/conversations/:conversationId/read', authMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const conversation = await Conversation.findById(req.params.conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() !== req.userId && !msg.readBy.includes(req.userId)) {
        msg.readBy.push(req.userId);
      }
    });
    
    await conversation.save();
    res.json({ success: true });
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Marquer une conversation comme lue (admin)
router.put('/admin/conversations/:conversationId/read', authMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    const conversation = await Conversation.findById(req.params.conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    // Marquer tous les messages de l'autre participant comme lus
    let modified = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() !== req.userId && !msg.readBy.includes(req.userId)) {
        msg.readBy.push(req.userId);
        modified = true;
      }
    });
    
    if (modified) {
      await conversation.save();
      console.log(`🟢 [ADMIN] Conversation ${req.params.conversationId} marquée comme lue`);
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;