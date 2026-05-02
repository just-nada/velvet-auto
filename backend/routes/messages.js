// backend/routes/messages.js - Version unifiée complète

const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Conversation = require('../models/Conversation');
const User = require('../models/User');
const Order = require('../models/Order');

// ============ ROUTES UNIFIÉES (Fonctionnent pour TOUS les rôles) ============

// GET - Récupérer toutes les conversations de l'utilisateur connecté
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    console.log('🟢 [CONVERSATIONS] Récupération pour userId:', req.userId);
    
    const currentUser = await User.findById(req.userId);
    if (!currentUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Récupérer toutes les conversations où l'utilisateur participe
    const conversations = await Conversation.find({
      'participants.userId': req.userId
    }).sort('-updatedAt');
    
    console.log(`🟢 [CONVERSATIONS] ${conversations.length} conversations trouvées`);
    
    const enrichedConversations = [];
    
    for (const conv of conversations) {
      // Trouver l'autre participant
      const otherParticipant = conv.participants.find(p => p.userId.toString() !== req.userId);
      if (!otherParticipant) {
        console.log('⚠️ Pas d\'autre participant pour conversation:', conv._id);
        continue;
      }
      
      const otherUser = await User.findById(otherParticipant.userId).select('name email avatar role');
      if (!otherUser) {
        console.log('⚠️ Utilisateur non trouvé pour ID:', otherParticipant.userId);
        continue;
      }
      
      // Compter les messages non lus
      const unreadCount = conv.messages.filter(m => 
        m.senderId && 
        m.senderId.toString() !== req.userId && 
        !m.readBy.includes(req.userId)
      ).length;
      
      enrichedConversations.push({
        _id: conv._id,
        name: otherUser.name,
        userAvatar: otherUser.avatar,
        userRole: otherUser.role,
        otherUserId: otherUser._id,
        userId: otherUser._id,
        isAI: false,
        type: conv.type,
        lastMessage: conv.lastMessage || (conv.messages[conv.messages.length - 1]?.content || 'Nouvelle conversation'),
        lastMessageTime: conv.lastMessageTime || conv.updatedAt,
        updatedAt: conv.updatedAt,
        unreadCount: unreadCount
      });
    }
    
    // Ajouter la conversation IA uniquement pour les clients
    if (currentUser.role === 'user') {
      enrichedConversations.unshift({
        _id: 'ai-concierge',
        name: 'Concierge IA',
        userAvatar: null,
        userRole: 'ai',
        isAI: true,
        lastMessage: 'Bonjour ! Comment puis-je vous aider ?',
        lastMessageTime: new Date(),
        unreadCount: 0
      });
    }
    
    console.log(`🟢 [CONVERSATIONS] ${enrichedConversations.length} conversations envoyées`);
    res.json(enrichedConversations);
  } catch (error) {
    console.error('❌ Erreur GET conversations:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les messages d'une conversation
router.get('/conversations/:conversationId/messages', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    console.log('🟢 [MESSAGES] Récupération pour conversation:', conversationId);
    
    // Conversation IA
    if (conversationId === 'ai-concierge') {
      return res.json([]);
    }
    
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: 'ID de conversation invalide' });
    }
    
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    // Vérifier que l'utilisateur est participant
    const isParticipant = conversation.participants.some(p => p.userId.toString() === req.userId);
    if (!isParticipant) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Marquer les messages non lus comme lus
    let modified = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() !== req.userId && !msg.readBy.includes(req.userId)) {
        msg.readBy.push(req.userId);
        modified = true;
      }
    });
    
    if (modified) {
      await conversation.save();
      console.log('🟢 [MESSAGES] Messages marqués comme lus');
    }
    
    // Formater les messages
    const formattedMessages = conversation.messages.map((msg, index) => ({
      _id: msg._id,
      content: msg.content,
      senderId: msg.senderId,
      senderName: msg.senderName,
      senderRole: msg.senderRole,
      timestamp: msg.timestamp || msg.createdAt,
      type: msg.type || 'text',
      imageUrl: msg.imageUrl,
      productId: msg.productId,
      productName: msg.productName,
      productPrice: msg.productPrice,
      productImage: msg.productImage
    }));
    
    console.log(`🟢 [MESSAGES] ${formattedMessages.length} messages envoyés`);
    res.json(formattedMessages);
  } catch (error) {
    console.error('❌ Erreur GET messages:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Envoyer un message
router.post('/conversations/:conversationId/send', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content, type, imageUrl, productId, productName, productPrice } = req.body;
    
    console.log(`🟢 [SEND] Envoi message dans conversation: ${conversationId}`);
    
    const currentUser = await User.findById(req.userId);
    if (!currentUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    let conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    // Déterminer le rôle de l'expéditeur
    let senderRole = 'user';
    if (currentUser.role === 'admin') senderRole = 'admin';
    else if (currentUser.role === 'seller') senderRole = 'seller';
    
    // Créer le message
    const messageObj = {
      content: content,
      senderId: req.userId,
      senderName: currentUser.name,
      senderRole: senderRole,
      timestamp: new Date(),
      readBy: [req.userId],
      type: type || 'text'
    };
    
    if (type === 'image' && imageUrl) messageObj.imageUrl = imageUrl;
    if (type === 'product' && productId) {
      messageObj.productId = productId;
      messageObj.productName = productName;
      messageObj.productPrice = productPrice;
    }
    
    conversation.messages.push(messageObj);
    conversation.lastMessage = content;
    conversation.lastMessageTime = new Date();
    conversation.updatedAt = new Date();
    await conversation.save();
    
    console.log(`🟢 [SEND] Message envoyé, conversation: ${conversation._id}`);
    
    // Émettre via Socket.IO
    const io = req.app.get('io');
    if (io) {
      // Envoyer à l'autre participant
      const otherParticipant = conversation.participants.find(p => p.userId.toString() !== req.userId);
      if (otherParticipant) {
        io.to(`user_${otherParticipant.userId}`).emit('new-message', {
          conversationId: conversation._id,
          message: {
            _id: messageObj._id,
            content: content,
            senderRole: senderRole,
            senderName: currentUser.name,
            timestamp: new Date()
          }
        });
        console.log(`📤 Message émis à user_${otherParticipant.userId}`);
      }
    }
    
    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('❌ Erreur envoi message:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Démarrer une nouvelle conversation
router.post('/conversations/start', authMiddleware, async (req, res) => {
  try {
    const { targetUserId, initialMessage } = req.body;
    
    console.log(`🟢 [START] Démarrage conversation avec ${targetUserId}`);
    
    const currentUser = await User.findById(req.userId);
    if (!currentUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      return res.status(404).json({ message: 'Utilisateur cible non trouvé' });
    }
    
    // Vérifier si une conversation existe déjà
    let conversation = await Conversation.findOne({
      $and: [
        { 'participants.userId': req.userId },
        { 'participants.userId': targetUserId }
      ]
    });
    
    if (!conversation) {
      conversation = new Conversation({
        participants: [
          { 
            userId: req.userId, 
            role: currentUser.role, 
            name: currentUser.name, 
            avatar: currentUser.avatar 
          },
          { 
            userId: targetUserId, 
            role: targetUser.role, 
            name: targetUser.name, 
            avatar: targetUser.avatar 
          }
        ],
        messages: [],
        type: 'direct'
      });
      
      if (initialMessage && initialMessage.trim()) {
        let senderRole = 'user';
        if (currentUser.role === 'admin') senderRole = 'admin';
        else if (currentUser.role === 'seller') senderRole = 'seller';
        
        const messageObj = {
          content: initialMessage,
          senderId: req.userId,
          senderName: currentUser.name,
          senderRole: senderRole,
          timestamp: new Date(),
          readBy: [req.userId],
          type: 'text'
        };
        conversation.messages.push(messageObj);
        conversation.lastMessage = initialMessage;
        conversation.lastMessageTime = new Date();
      }
      
      await conversation.save();
      console.log(`🟢 [START] Conversation créée: ${conversation._id}`);
    } else {
      console.log(`🟢 [START] Conversation existante: ${conversation._id}`);
    }
    
    res.status(201).json({ 
      success: true, 
      _id: conversation._id,
      conversationId: conversation._id,
      participants: conversation.participants
    });
  } catch (error) {
    console.error('❌ Erreur création conversation:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Marquer une conversation comme lue
router.put('/conversations/:conversationId/read', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: 'ID de conversation invalide' });
    }
    
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    let modified = false;
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() !== req.userId && !msg.readBy.includes(req.userId)) {
        msg.readBy.push(req.userId);
        modified = true;
      }
    });
    
    if (modified) {
      await conversation.save();
      console.log(`🟢 [READ] Conversation ${conversationId} marquée comme lue`);
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('❌ Erreur marquage lu:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer une conversation
router.delete('/conversations/:conversationId', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    await Conversation.findByIdAndDelete(conversationId);
    console.log(`🟢 [DELETE] Conversation ${conversationId} supprimée`);
    
    res.json({ success: true });
  } catch (error) {
    console.error('❌ Erreur suppression:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les vendeurs (pour les clients)
router.get('/conversations/sellers', authMiddleware, async (req, res) => {
  try {
    const users = await User.find({ 
      role: { $in: ['seller', 'admin'] }
    }).select('_id name email avatar role');
    
    const sellers = users.map(user => ({
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      role: user.role
    }));
    
    res.json(sellers);
  } catch (error) {
    console.error('Erreur récupération vendeurs:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les clients (pour les vendeurs)
router.get('/admin/customers', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || (user.role !== 'admin' && user.role !== 'seller')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Récupérer les clients qui ont commandé chez ce vendeur
    const orders = await Order.find({
      'items.sellerId': req.userId
    }).populate('userId', 'name email avatar role');
    
    const uniqueCustomers = new Map();
    for (const order of orders) {
      if (order.userId && !uniqueCustomers.has(order.userId._id.toString())) {
        uniqueCustomers.set(order.userId._id.toString(), {
          userId: order.userId._id,
          userName: order.userId.name,
          userEmail: order.userId.email,
          userAvatar: order.userId.avatar,
          userRole: order.userId.role
        });
      }
    }
    
    // Aussi inclure les clients avec qui le vendeur a déjà conversé
    const conversations = await Conversation.find({
      'participants.userId': req.userId
    });
    
    for (const conv of conversations) {
      const otherParticipant = conv.participants.find(p => p.userId.toString() !== req.userId);
      if (otherParticipant && !uniqueCustomers.has(otherParticipant.userId.toString())) {
        const otherUser = await User.findById(otherParticipant.userId).select('name email avatar role');
        if (otherUser && otherUser.role === 'user') {
          uniqueCustomers.set(otherUser._id.toString(), {
            userId: otherUser._id,
            userName: otherUser.name,
            userEmail: otherUser.email,
            userAvatar: otherUser.avatar,
            userRole: otherUser.role
          });
        }
      }
    }
    
    res.json(Array.from(uniqueCustomers.values()));
  } catch (error) {
    console.error('Erreur récupération clients:', error);
    res.status(500).json({ message: error.message });
  }
});

// Route de débogage
router.get('/debug/conversations', authMiddleware, async (req, res) => {
  try {
    const allConversations = await Conversation.find({});
    const userConversations = await Conversation.find({
      'participants.userId': req.userId
    });
    
    res.json({
      totalConversations: allConversations.length,
      userConversations: userConversations.length,
      userRole: (await User.findById(req.userId))?.role,
      allConversations: allConversations.map(c => ({
        id: c._id,
        participants: c.participants.map(p => ({ userId: p.userId.toString(), role: p.role, name: p.name })),
        messageCount: c.messages.length,
        lastMessage: c.lastMessage,
        lastMessageTime: c.lastMessageTime
      }))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// backend/routes/messages.js - Ajoutez cette route de debug
router.get('/debug/all-conversations', authMiddleware, async (req, res) => {
  try {
    const allConversations = await Conversation.find({});
    const userConversations = await Conversation.find({
      'participants.userId': req.userId
    });
    
    res.json({
      currentUserId: req.userId,
      totalConversations: allConversations.length,
      userConversationsCount: userConversations.length,
      allConversations: allConversations.map(c => ({
        id: c._id,
        participants: c.participants.map(p => ({ 
          userId: p.userId.toString(), 
          role: p.role, 
          name: p.name 
        })),
        messageCount: c.messages.length,
        lastMessage: c.lastMessage
      })),
      userConversations: userConversations.map(c => ({
        id: c._id,
        participants: c.participants.map(p => ({ 
          userId: p.userId.toString(), 
          role: p.role 
        }))
      }))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;