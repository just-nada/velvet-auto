// backend/routes/chat.js
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const ChatSession = require('../models/ChatSession');

console.log('🟢 Routes chat.js chargées');

// ============ ROUTES CLIENT ============

// GET - Récupérer toutes les conversations du client
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [CLIENT-CONVERSATIONS] Début');
    console.log('🟢 [CLIENT-CONVERSATIONS] userId reçu:', req.userId);
    console.log('🟢 [CLIENT-CONVERSATIONS] Type de userId:', typeof req.userId);
    
    const userIdObj = new mongoose.Types.ObjectId(req.userId);
    console.log('🟢 [CLIENT-CONVERSATIONS] userId converti:', userIdObj);
    
    const sessions = await ChatSession.find({ userId: userIdObj }).sort('-updatedAt');
    
    console.log(`🟢 [CLIENT-CONVERSATIONS] ${sessions.length} sessions trouvées`);
    
    sessions.forEach((session, i) => {
      console.log(`  Session ${i+1}: _id=${session._id}, type=${session.type}, sellerId=${session.sellerId}, messages=${session.messages.length}`);
    });
    
    const conversations = [];
    
    for (const session of sessions) {
      let userInfo = null;
      if (session.sellerId) {
        console.log(`  Recherche infos vendeur pour sellerId: ${session.sellerId}`);
        userInfo = await User.findById(session.sellerId).select('name email avatar role sellerInfo');
        console.log(`  Vendeur trouvé: ${userInfo?.name || 'Non trouvé'}`);
      }
      
      const lastMessage = session.messages[session.messages.length - 1];
      const unreadCount = session.messages.filter(m => m.sender !== 'user' && !m.read).length;
      
      conversations.push({
        _id: session._id,
        name: session.type === 'ai' ? 'Concierge IA' : (userInfo?.sellerInfo?.storeName || userInfo?.name || session.name),
        userEmail: userInfo?.email,
        userAvatar: userInfo?.avatar,
        userType: userInfo?.role || (session.type === 'ai' ? 'ai' : 'seller'),
        sellerId: session.sellerId,
        lastMessage: lastMessage?.content || 'Nouvelle conversation',
        lastMessageTime: lastMessage?.timestamp || session.updatedAt,
        unreadCount: unreadCount,
        updatedAt: session.updatedAt,
        type: session.type,
        isAI: session.type === 'ai'
      });
    }
    
    // Créer une session IA si elle n'existe pas
    const hasAIConv = sessions.some(s => s.type === 'ai');
    if (!hasAIConv) {
      console.log('🟢 [CLIENT-CONVERSATIONS] Création nouvelle session IA');
      const newAISession = new ChatSession({
        userId: userIdObj,
        name: 'Concierge IA',
        type: 'ai',
        messages: []
      });
      await newAISession.save();
      console.log('🟢 [CLIENT-CONVERSATIONS] Session IA créée avec ID:', newAISession._id);
      
      conversations.unshift({
        _id: newAISession._id,
        name: 'Concierge IA',
        isAI: true,
        type: 'ai',
        lastMessage: 'Posez-moi vos questions sur les pièces automobiles',
        lastMessageTime: new Date(),
        unreadCount: 0
      });
    }
    
    console.log(`🟢 [CLIENT-CONVERSATIONS] ${conversations.length} conversations retournées`);
    console.log('═══════════════════════════════════════════════════');
    
    res.json(conversations);
  } catch (error) {
    console.error('❌ [CLIENT-CONVERSATIONS] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les messages d'une conversation (client)
router.get('/conversations/:conversationId/messages', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [CLIENT-MESSAGES] Début');
    console.log('🟢 [CLIENT-MESSAGES] conversationId reçu:', req.params.conversationId);
    console.log('🟢 [CLIENT-MESSAGES] userId:', req.userId);
    
    const convId = new mongoose.Types.ObjectId(req.params.conversationId);
    const userIdObj = new mongoose.Types.ObjectId(req.userId);
    
    const conversation = await ChatSession.findOne({
      _id: convId,
      userId: userIdObj
    });
    
    if (!conversation) {
      console.log('❌ [CLIENT-MESSAGES] Conversation non trouvée');
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    console.log(`🟢 [CLIENT-MESSAGES] ${conversation.messages.length} messages trouvés`);
    
    conversation.messages.forEach((msg, i) => {
      console.log(`  Message ${i+1}: sender=${msg.sender}, content=${msg.content?.substring(0, 50)}...`);
    });
    
    // Marquer les messages non-lus comme lus
    let updated = false;
    conversation.messages.forEach(msg => {
      if (msg.sender !== 'user' && !msg.read) {
        msg.read = true;
        updated = true;
      }
    });
    
    if (updated) {
      conversation.updatedAt = new Date();
      await conversation.save();
      console.log('🟢 [CLIENT-MESSAGES] Messages marqués comme lus');
    }
    
    console.log('═══════════════════════════════════════════════════');
    
    res.json(conversation.messages);
  } catch (error) {
    console.error('❌ [CLIENT-MESSAGES] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Envoyer un message (client vers admin)
router.post('/conversations/:conversationId/send', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [CLIENT-SEND] Début');
    console.log('🟢 [CLIENT-SEND] conversationId:', req.params.conversationId);
    console.log('🟢 [CLIENT-SEND] userId:', req.userId);
    console.log('🟢 [CLIENT-SEND] body:', req.body);
    
    const convId = new mongoose.Types.ObjectId(req.params.conversationId);
    const userIdObj = new mongoose.Types.ObjectId(req.userId);
    const { content, type, imageUrl, productId, productName, productPrice } = req.body;
    
    const conversation = await ChatSession.findOne({
      _id: convId,
      userId: userIdObj
    });
    
    if (!conversation) {
      console.log('❌ [CLIENT-SEND] Conversation non trouvée');
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    console.log(`🟢 [CLIENT-SEND] Conversation trouvée: type=${conversation.type}, sellerId=${conversation.sellerId}`);
    
    const messageObj = {
      content: content,
      sender: 'user',
      senderId: userIdObj,
      timestamp: new Date(),
      type: type || 'text',
      read: false
    };
    
    if (type === 'image' && imageUrl) messageObj.imageUrl = imageUrl;
    if (type === 'product' && productId) {
      messageObj.productId = productId;
      messageObj.productName = productName;
      messageObj.productPrice = productPrice;
    }
    
    conversation.messages.push(messageObj);
    conversation.updatedAt = new Date();
    await conversation.save();
    
    console.log(`🟢 [CLIENT-SEND] Message sauvegardé, total: ${conversation.messages.length} messages`);
    
    // Émettre l'événement pour l'admin
    const io = req.app.get('io');
    if (io && conversation.sellerId) {
      console.log(`🟢 [CLIENT-SEND] Émission événement à l'admin ${conversation.sellerId}`);
      io.to(`user_${conversation.sellerId}`).emit('new-message', {
        conversationId: conversation._id,
        message: messageObj,
        userId: req.userId
      });
    } else {
      console.log('⚠️ [CLIENT-SEND] Pas de socket.io ou pas de sellerId');
    }
    
    console.log('═══════════════════════════════════════════════════');
    
    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('❌ [CLIENT-SEND] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Démarrer une conversation avec un vendeur/admin
router.post('/conversations/start', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [CLIENT-START] Début');
    console.log('🟢 [CLIENT-START] body:', req.body);
    console.log('🟢 [CLIENT-START] userId:', req.userId);
    
    const { sellerId, initialMessage } = req.body;
    
    const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
    const userIdObj = new mongoose.Types.ObjectId(req.userId);
    
    console.log('🟢 [CLIENT-START] sellerObjectId:', sellerObjectId);
    console.log('🟢 [CLIENT-START] userIdObj:', userIdObj);
    
    const seller = await User.findById(sellerObjectId);
    if (!seller) {
      console.log('❌ [CLIENT-START] Vendeur non trouvé');
      return res.status(404).json({ message: 'Vendeur non trouvé' });
    }
    
    console.log('🟢 [CLIENT-START] Vendeur trouvé:', seller.name, 'role:', seller.role);
    
    // Vérifier si une conversation existe déjà
    let conversation = await ChatSession.findOne({
      userId: userIdObj,
      sellerId: sellerObjectId,
      type: 'seller'
    });
    
    if (!conversation) {
      console.log('🟢 [CLIENT-START] Création nouvelle conversation');
      conversation = new ChatSession({
        userId: userIdObj,
        name: `Discussion avec ${seller.sellerInfo?.storeName || seller.name}`,
        type: 'seller',
        sellerId: sellerObjectId,
        messages: []
      });
    } else {
      console.log('🟢 [CLIENT-START] Conversation existante trouvée:', conversation._id);
    }
    
    if (initialMessage) {
      console.log('🟢 [CLIENT-START] Ajout message initial');
      conversation.messages.push({
        content: initialMessage,
        sender: 'user',
        senderId: userIdObj,
        timestamp: new Date(),
        read: false
      });
      conversation.updatedAt = new Date();
    }
    
    await conversation.save();
    
    console.log(`🟢 [CLIENT-START] Conversation sauvegardée avec ID: ${conversation._id}`);
    console.log('═══════════════════════════════════════════════════');
    
    res.status(201).json(conversation);
  } catch (error) {
    console.error('❌ [CLIENT-START] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Message IA
router.post('/ai/ask', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [IA] Début');
    console.log('🟢 [IA] userId:', req.userId);
    console.log('🟢 [IA] question:', req.body.question?.substring(0, 50));
    
    const { question } = req.body;
    const userIdObj = new mongoose.Types.ObjectId(req.userId);
    
    let aiSession = await ChatSession.findOne({
      userId: userIdObj,
      type: 'ai'
    });
    
    if (!aiSession) {
      console.log('🟢 [IA] Création nouvelle session IA');
      aiSession = new ChatSession({
        userId: userIdObj,
        name: 'Concierge IA',
        type: 'ai',
        messages: []
      });
    }
    
    // Sauvegarder la question
    aiSession.messages.push({
      content: question,
      sender: 'user',
      senderId: userIdObj,
      timestamp: new Date(),
      read: true
    });
    
    // Générer la réponse (simplifiée)
    const response = "Merci pour votre message. Je suis votre assistant Velvet. Comment puis-je vous aider ?";
    const suggestions = ["Je cherche une pièce", "Meilleures ventes", "Nouveautés"];
    
    // Sauvegarder la réponse
    aiSession.messages.push({
      content: response,
      sender: 'ai',
      senderId: null,
      timestamp: new Date(),
      read: true,
      metadata: { suggestions, recommendedProducts: [] }
    });
    
    aiSession.updatedAt = new Date();
    await aiSession.save();
    
    console.log(`🟢 [IA] Session sauvegardée avec ${aiSession.messages.length} messages`);
    console.log('═══════════════════════════════════════════════════');
    
    res.json({
      response,
      suggestions,
      recommendedProducts: []
    });
  } catch (error) {
    console.error('❌ [IA] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer tous les vendeurs
router.get('/sellers', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [SELLERS] Début');
    console.log('🟢 [SELLERS] userId:', req.userId);
    
    const sellers = await User.find({ 
      isActive: true,
      $or: [{ role: 'seller' }, { role: 'admin' }]
    }).select('_id name email avatar role sellerInfo');
    
    console.log(`🟢 [SELLERS] ${sellers.length} vendeurs trouvés`);
    sellers.forEach(s => console.log(`  - ${s.name} (${s.role})`));
    
    const orders = await Order.find({ 
      userId: req.userId,
      orderStatus: { $ne: 'cancelled' }
    });
    
    const previousSellersIds = new Set();
    orders.forEach(order => {
      order.items.forEach(item => {
        if (item.sellerId) {
          previousSellersIds.add(item.sellerId.toString());
        }
      });
    });
    
    const sellersWithFlag = sellers.map(seller => ({
      _id: seller._id,
      name: seller.name,
      email: seller.email,
      avatar: seller.avatar,
      role: seller.role,
      sellerInfo: seller.sellerInfo,
      hasOrdered: previousSellersIds.has(seller._id.toString())
    }));
    
    console.log('═══════════════════════════════════════════════════');
    
    res.json(sellersWithFlag);
  } catch (error) {
    console.error('❌ [SELLERS] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ ROUTES ADMIN ============

// GET - Récupérer toutes les conversations pour l'admin
router.get('/admin/conversations', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [ADMIN-CONVERSATIONS] Début');
    console.log('🟢 [ADMIN-CONVERSATIONS] adminId reçu:', req.userId);
    
    const adminId = new mongoose.Types.ObjectId(req.userId);
    console.log('🟢 [ADMIN-CONVERSATIONS] adminId converti:', adminId);
    
    // Récupérer toutes les conversations où l'admin est le sellerId
    const conversations = await ChatSession.find({ 
      sellerId: adminId
    }).sort('-updatedAt');
    
    console.log(`🟢 [ADMIN-CONVERSATIONS] ${conversations.length} conversations trouvées`);
    
    conversations.forEach((conv, i) => {
      console.log(`  Conversation ${i+1}: _id=${conv._id}, userId=${conv.userId}, type=${conv.type}, messages=${conv.messages.length}`);
    });
    
    const enrichedConversations = await Promise.all(conversations.map(async (conv) => {
      const user = await User.findById(conv.userId).select('name email avatar role');
      const lastMessage = conv.messages[conv.messages.length - 1];
      const unreadCount = conv.messages.filter(m => m.sender === 'user' && !m.read).length;
      
      console.log(`  Utilisateur trouvé: ${user?.name || 'Non trouvé'}`);
      
      return {
        _id: conv._id,
        userId: conv.userId,
        userName: user?.name || 'Utilisateur inconnu',
        userEmail: user?.email || 'Email inconnu',
        userAvatar: user?.avatar || null,
        userType: user?.role || 'user',
        lastMessage: lastMessage?.content || 'Nouvelle conversation',
        lastMessageTime: lastMessage?.timestamp || conv.updatedAt,
        unreadCount: unreadCount,
        updatedAt: conv.updatedAt
      };
    }));
    
    console.log(`🟢 [ADMIN-CONVERSATIONS] ${enrichedConversations.length} conversations retournées`);
    console.log('═══════════════════════════════════════════════════');
    
    res.json(enrichedConversations);
  } catch (error) {
    console.error('❌ [ADMIN-CONVERSATIONS] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les messages d'une conversation (admin)
router.get('/admin/conversations/:conversationId/messages', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [ADMIN-MESSAGES] Début');
    console.log('🟢 [ADMIN-MESSAGES] conversationId:', req.params.conversationId);
    console.log('🟢 [ADMIN-MESSAGES] adminId:', req.userId);
    
    const convId = new mongoose.Types.ObjectId(req.params.conversationId);
    
    const conversation = await ChatSession.findById(convId);
    if (!conversation) {
      console.log('❌ [ADMIN-MESSAGES] Conversation non trouvée');
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    console.log(`🟢 [ADMIN-MESSAGES] ${conversation.messages.length} messages trouvés`);
    
    conversation.messages.forEach((msg, i) => {
      console.log(`  Message ${i+1}: sender=${msg.sender}, content=${msg.content?.substring(0, 50)}...`);
    });
    
    // Marquer les messages de l'utilisateur comme lus
    let updated = false;
    conversation.messages.forEach(msg => {
      if (msg.sender === 'user' && !msg.read) {
        msg.read = true;
        updated = true;
      }
    });
    
    if (updated) {
      conversation.updatedAt = new Date();
      await conversation.save();
      console.log('🟢 [ADMIN-MESSAGES] Messages marqués comme lus');
    }
    
    console.log('═══════════════════════════════════════════════════');
    
    res.json(conversation.messages);
  } catch (error) {
    console.error('❌ [ADMIN-MESSAGES] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Envoyer un message (admin vers client)
router.post('/admin/send/:userId', authMiddleware, async (req, res) => {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('🟢 [ADMIN-SEND] Début');
    console.log('🟢 [ADMIN-SEND] targetUserId:', req.params.userId);
    console.log('🟢 [ADMIN-SEND] adminId:', req.userId);
    console.log('🟢 [ADMIN-SEND] body:', req.body);
    
    const targetUserId = new mongoose.Types.ObjectId(req.params.userId);
    const adminId = new mongoose.Types.ObjectId(req.userId);
    const { message, type, imageUrl, productId, productName, productPrice } = req.body;
    
    let conversation = await ChatSession.findOne({
      userId: targetUserId,
      sellerId: adminId,
      type: 'admin'
    });
    
    if (!conversation) {
      console.log('🟢 [ADMIN-SEND] Création nouvelle conversation');
      conversation = new ChatSession({
        userId: targetUserId,
        name: `Discussion avec l'administrateur`,
        type: 'admin',
        sellerId: adminId,
        messages: []
      });
    } else {
      console.log('🟢 [ADMIN-SEND] Conversation existante trouvée:', conversation._id);
    }
    
    const messageObj = {
      content: message,
      sender: 'admin',
      senderId: adminId,
      timestamp: new Date(),
      type: type || 'text',
      read: false
    };
    
    if (type === 'image' && imageUrl) messageObj.imageUrl = imageUrl;
    if (type === 'product' && productId) {
      messageObj.productId = productId;
      messageObj.productName = productName;
      messageObj.productPrice = productPrice;
    }
    
    conversation.messages.push(messageObj);
    conversation.updatedAt = new Date();
    await conversation.save();
    
    console.log(`🟢 [ADMIN-SEND] Message sauvegardé, total: ${conversation.messages.length} messages`);
    
    // Émettre l'événement pour le client
    const io = req.app.get('io');
    if (io) {
      console.log(`🟢 [ADMIN-SEND] Émission événement au client ${targetUserId}`);
      io.to(`user_${targetUserId}`).emit('new-message', {
        conversationId: conversation._id,
        message: messageObj,
        isAdmin: true
      });
    }
    
    console.log('═══════════════════════════════════════════════════');
    
    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('❌ [ADMIN-SEND] Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;