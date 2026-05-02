// backend/routes/conversations.js
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Conversation = require('../models/Conversation');
const User = require('../models/User');
const Product = require('../models/Product');

// backend/routes/conversation.js - Remplacez la route GET '/'

// GET - Récupérer toutes les conversations de l'utilisateur
router.get('/', authMiddleware, async (req, res) => {
  try {
    console.log('🟢 [CONVERSATIONS] Liste pour userId:', req.userId);
    
    const userId = new mongoose.Types.ObjectId(req.userId);
    
    const conversations = await Conversation.find({
      'participants.userId': userId
    }).sort('-updatedAt');
    
    console.log(`🟢 [CONVERSATIONS] ${conversations.length} conversations trouvées`);
    
    const enrichedConversations = await Promise.all(conversations.map(async (conv) => {
      if (!conv.participants || conv.participants.length === 0) {
        return null;
      }
      
      const otherParticipant = conv.participants.find(p => p && p.userId && p.userId.toString() !== req.userId);
      let otherUser = null;
      let avatarUrl = null;
      
      if (otherParticipant && otherParticipant.userId) {
        otherUser = await User.findById(otherParticipant.userId).select('name email avatar role');
        
        // ✅ FORMATER L'URL DE L'AVATAR
        if (otherUser && otherUser.avatar) {
          let avatar = otherUser.avatar;
          if (!avatar.startsWith('http') && !avatar.startsWith('data:')) {
            if (avatar.startsWith('/uploads/')) {
              avatarUrl = `http://localhost:5000${avatar}`;
            } else {
              avatarUrl = `http://localhost:5000/uploads/avatars/${avatar}`;
            }
          } else {
            avatarUrl = avatar;
          }
        }
      }
      
      const unreadCount = conv.messages && conv.messages.length > 0 
        ? conv.messages.filter(m => m && m.senderId && m.senderId.toString() !== req.userId && !m.readBy.includes(userId)).length
        : 0;
      
      return {
        _id: conv._id,
        name: conv.type === 'ai' ? 'Concierge IA' : (otherUser?.name || 'Utilisateur'),
        userEmail: otherUser?.email,
        userAvatar: avatarUrl,  // ✅ URL formatée
        userRole: otherUser?.role,
        lastMessage: conv.lastMessage || 'Nouvelle conversation',
        lastMessageTime: conv.lastMessageTime || conv.updatedAt,
        unreadCount: unreadCount,
        updatedAt: conv.updatedAt,
        type: conv.type,
        isAI: conv.type === 'ai'
      };
    }));
    
    const validConversations = enrichedConversations.filter(c => c !== null);
    
    const hasAI = validConversations.some(c => c.isAI);
    if (!hasAI) {
      validConversations.unshift({
        _id: 'ai-concierge',
        name: 'Concierge IA',
        isAI: true,
        type: 'ai',
        lastMessage: 'Posez-moi vos questions sur les pièces automobiles',
        lastMessageTime: new Date(),
        unreadCount: 0
      });
    }
    
    res.json(validConversations);
  } catch (error) {
    console.error('❌ Erreur conversations:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer les messages d'une conversation
router.get('/:conversationId/messages', authMiddleware, async (req, res) => {
  try {
    console.log(`🟢 [MESSAGES] Conversation: ${req.params.conversationId}`);
    
    const conversation = await Conversation.findById(req.params.conversationId);
    
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    const isParticipant = conversation.participants.some(p => p.userId.toString() === req.userId);
    if (!isParticipant && conversation.type !== 'ai') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    
    // Marquer comme lu
    const userId = new mongoose.Types.ObjectId(req.userId);
    conversation.messages.forEach(msg => {
      if (msg.senderId && msg.senderId.toString() !== req.userId && !msg.readBy.includes(userId)) {
        msg.readBy.push(userId);
      }
    });
    
    const participant = conversation.participants.find(p => p.userId.toString() === req.userId);
    if (participant) {
      participant.lastReadAt = new Date();
    }
    
    await conversation.save();
    
    // FORMATTER LES MESSAGES CORRECTEMENT
    const formattedMessages = conversation.messages.map(msg => ({
      _id: msg._id,
      content: msg.content,
      senderId: msg.senderId ? msg.senderId.toString() : null,
      senderName: msg.senderName,
      senderRole: msg.senderRole,
      timestamp: msg.timestamp,
      type: msg.type || 'text',
      imageUrl: msg.imageUrl,
      productId: msg.productId,
      productName: msg.productName,
      productPrice: msg.productPrice,
      productImage: msg.productImage,
      suggestions: msg.metadata?.suggestions || [],
      recommendedProducts: msg.metadata?.recommendedProducts || []
    }));
    
    console.log(`🟢 [MESSAGES] ${formattedMessages.length} messages formatés`);
    res.json(formattedMessages);
  } catch (error) {
    console.error('❌ Erreur messages:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Envoyer un message
router.post('/:conversationId/send', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content, type, imageUrl, productId, productName, productPrice } = req.body;
    
    console.log(`🟢 [SEND] Conversation: ${conversationId}`);
    console.log(`🟢 [SEND] Contenu: ${content?.substring(0, 50)}`);
    
    const user = await User.findById(req.userId);
    let conversation = await Conversation.findById(conversationId);
    
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    const messageObj = {
      content: content,
      senderId: req.userId,
      senderName: user.name,
      senderRole: user.role,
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
    
    console.log(`🟢 [SEND] Message envoyé, total: ${conversation.messages.length}`);
    
    // Socket.IO
    const io = req.app.get('io');
    if (io) {
      conversation.participants.forEach(participant => {
        if (participant.userId.toString() !== req.userId) {
          io.to(`user_${participant.userId}`).emit('new-message', {
            conversationId: conversation._id,
            message: messageObj
          });
        }
      });
    }
    
    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('❌ Erreur envoi:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Démarrer une conversation
router.post('/start', authMiddleware, async (req, res) => {
  try {
    const { targetUserId, initialMessage } = req.body;
    
    console.log(`🟢 [START] Nouvelle conversation avec: ${targetUserId}`);
    
    const currentUser = await User.findById(req.userId);
    const targetUser = await User.findById(targetUserId);
    
    if (!targetUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Vérifier si conversation existe déjà
    let conversation = await Conversation.findOne({
      'participants.userId': { $all: [req.userId, targetUserId] },
      type: 'direct'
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
    }
    
    if (initialMessage) {
      conversation.messages.push({
        content: initialMessage,
        senderId: req.userId,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        timestamp: new Date(),
        readBy: [req.userId],
        type: 'text'
      });
      conversation.lastMessage = initialMessage;
      conversation.lastMessageTime = new Date();
    }
    
    await conversation.save();
    
    console.log(`🟢 [START] Conversation créée: ${conversation._id}`);
    
    res.status(201).json(conversation);
  } catch (error) {
    console.error('❌ Erreur start:', error);
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/conversation.js - Route POST /ai/ask complète corrigée

// POST - Message IA (version corrigée)
// POST - Message IA (version améliorée avec réponses variées)
router.post('/ai/ask', authMiddleware, async (req, res) => {
  try {
    const { question } = req.body;
    console.log(`🟢 [IA] Question: ${question?.substring(0, 50)}`);
    
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Récupérer l'historique des 5 derniers messages pour le contexte
    let conversation = await Conversation.findOne({
      type: 'ai',
      'participants.userId': req.userId
    });
    
    const lastMessages = conversation?.messages?.slice(-4) || [];
    
    // Trouver ou créer la conversation IA
    if (!conversation) {
      conversation = new Conversation({
        participants: [{
          userId: req.userId,
          role: user.role,
          name: user.name,
          avatar: user.avatar
        }],
        messages: [],
        type: 'ai'
      });
    }
    
    const questionLower = question.toLowerCase();
    let response = "";
    let suggestions = [];
    let recommendedProducts = [];
    
    // Récupérer des produits aléatoires pour les recommandations
    const Product = require('../models/Product');
    
    // ============ ANALYSE AVANCÉE DE LA QUESTION ============
    
    // 1. Salutations variées
    if (questionLower.match(/^(bonjour|salut|coucou|hello|hey|yo)/i)) {
      const greetings = [
        "Bonjour ! 🌟 Comment puis-je vous aider aujourd'hui ?",
        "Salut ! 👋 Ravi de vous voir ! Que puis-je faire pour vous ?",
        "Bonjour cher client ! 😊 Besoin d'aide pour trouver une pièce ?",
        "Hey ! 👋 Comment allez-vous ? Je suis là pour vous assister !",
        "Bonjour et bienvenue sur Velvet Auto ! 🚗 Comment puis-je vous être utile ?"
      ];
      response = greetings[Math.floor(Math.random() * greetings.length)];
      suggestions = ["Je cherche une pièce", "Meilleures ventes", "Nouveautés", "Contacter un vendeur"];
    }
    
    // 2. Recherche de pièces spécifiques
    else if (questionLower.includes('piece') || questionLower.includes('pièce') || 
             questionLower.includes('trouver') || questionLower.includes('recherche')) {
      
      // Extraire le type de pièce recherché
      let searchTerm = "";
      if (questionLower.includes('turbo')) searchTerm = "turbo";
      else if (questionLower.includes('frein')) searchTerm = "frein";
      else if (questionLower.includes('suspension')) searchTerm = "suspension";
      else if (questionLower.includes('moteur')) searchTerm = "moteur";
      else if (questionLower.includes('embrayage')) searchTerm = "embrayage";
      else if (questionLower.includes('alternateur')) searchTerm = "alternateur";
      else if (questionLower.includes('batterie')) searchTerm = "batterie";
      
      let products = [];
      if (searchTerm) {
        products = await Product.find({ 
          name: { $regex: searchTerm, $options: 'i' },
          isActive: true 
        }).limit(3).select('name price images');
      } else {
        products = await Product.find({ isActive: true }).limit(3).select('name price images');
      }
      
      const responses = [
        `🔧 Je peux vous aider à trouver des pièces ! Voici quelques suggestions :`,
        `🛠️ Excellente question ! Découvrez ces pièces populaires :`,
        `🚗 Pour votre recherche, voici ce que je vous recommande :`,
        `🔍 Je comprends votre besoin. Jetez un œil à ces produits :`
      ];
      response = responses[Math.floor(Math.random() * responses.length)];
      recommendedProducts = products.map(p => ({
        _id: p._id,
        name: p.name,
        price: p.price,
        image: p.images?.[0]
      }));
      suggestions = ["Plus de détails", "Comparer les prix", "Voir les marques", "Aide supplémentaire"];
    }
    
    // 3. Questions sur les prix
    else if (questionLower.includes('prix') || questionLower.includes('coût') || questionLower.includes('tarif')) {
      const priceResponses = [
        "💰 Nos prix sont très compétitifs ! Les tarifs varient selon les marques et modèles. Puis-je vous aider à trouver un produit spécifique ?",
        "💶 Nous proposons des pièces de qualité à des prix abordables. Quel type de pièce recherchez-vous ?",
        "🏷️ Les prix dépendent de la marque et de la qualité. Avez-vous un budget en tête ? Je peux vous orienter vers les meilleurs rapports qualité-prix.",
        "💵 Notre gamme de prix est très large, du économique au premium. Dites-moi ce que vous cherchez !"
      ];
      response = priceResponses[Math.floor(Math.random() * priceResponses.length)];
      suggestions = ["Pièces pas chères", "Haute qualité", "Promotions", "Meilleur rapport qualité-prix"];
    }
    
    // 4. Questions sur les marques
    else if (questionLower.includes('marque') || questionLower.includes('brand')) {
      const brandResponses = [
        "🏭 Nous travaillons avec les meilleures marques : Bosch, Brembo, Sachs, Valeo, et bien d'autres ! Une marque spécifique vous intéresse ?",
        "⭐ Nos marques partenaires sont rigoureusement sélectionnées pour leur fiabilité. Bosch, Brembo, Sachs, Valeo sont nos valeurs sûres.",
        "🔧 Les grandes marques comme Bosch, Brembo et Sachs sont disponibles. Besoin d'une marque particulière ?",
        "🏆 Nous proposons des pièces des meilleures marques du marché. Que cherchez-vous exactement ?"
      ];
      response = brandResponses[Math.floor(Math.random() * brandResponses.length)];
      suggestions = ["Bosch", "Brembo", "Sachs", "Valeo", "Autres marques"];
    }
    
    // 5. Questions sur les délais de livraison
    else if (questionLower.includes('livraison') || questionLower.includes('delai') || questionLower.includes('délai')) {
      const deliveryResponses = [
        "📦 Livraison sous 2 à 5 jours ouvrés selon votre localisation. La livraison express est disponible en 24h !",
        "🚚 Nous livrons dans toute l'Algérie sous 3 à 7 jours. Les grandes villes bénéficient d'une livraison plus rapide !",
        "⏱️ Délai standard : 3-5 jours. Livraison express : 24-48h (frais supplémentaires).",
        "📬 Commandez avant 14h pour une expédition le jour même ! Livraison sous 2 à 5 jours."
      ];
      response = deliveryResponses[Math.floor(Math.random() * deliveryResponses.length)];
      suggestions = ["Suivre ma commande", "Frais de livraison", "Point relais", "Livraison gratuite"];
    }
    
    // 6. Remerciements variés
    else if (questionLower.includes('merci') || questionLower.includes('thanks') || questionLower.includes('super')) {
      const thanksResponses = [
        "Avec plaisir ! 😊 N'hésitez pas si vous avez d'autres questions.",
        "Je suis ravi d'avoir pu vous aider ! ✨ À bientôt sur Velvet Auto !",
        "Merci à vous pour votre confiance ! 🚗 Je reste à votre disposition.",
        "Service client avec plaisir ! ❤️ N'hésitez pas à revenir vers moi."
      ];
      response = thanksResponses[Math.floor(Math.random() * thanksResponses.length)];
      suggestions = ["Nouvelle recherche", "Voir mon panier", "Contacter un vendeur", "FAQ"];
    }
    
    // 7. Aide / support
    else if (questionLower.includes('aide') || questionLower.includes('support') || questionLower.includes('assistance')) {
      const helpResponses = [
        "🆘 Je suis là pour vous aider ! Voici ce que je peux faire :\n• Trouver des pièces 🔧\n• Comparer les prix 💰\n• Suivre vos commandes 📦\n• Répondre à vos questions ❓",
        "🤝 Comment puis-je vous assister ? Je peux vous aider pour :\n- La recherche de pièces\n- Les informations sur les produits\n- Le suivi de commande\n- La mise en relation avec les vendeurs",
        "💁‍♂️ Besoin d'aide ? Je suis spécialisé dans :\n🔧 Pièces automobiles\n💰 Comparaison de prix\n📦 Suivi de commandes\n👥 Mise en relation avec vendeurs"
      ];
      response = helpResponses[Math.floor(Math.random() * helpResponses.length)];
      suggestions = ["Trouver une pièce", "Suivre commande", "Contacter vendeur", "Retour produit"];
    }
    
    // 8. Questions sur l'état de commande
    else if (questionLower.includes('commande') || questionLower.includes('statut') || questionLower.includes('status')) {
      response = "📦 Pour suivre votre commande, allez dans la section 'Mes commandes' de votre espace client. Vous y verrez le statut détaillé et le numéro de suivi. Besoin d'aide supplémentaire ?";
      suggestions = ["Voir mes commandes", "Annuler commande", "Délai de livraison", "Retour produit"];
    }
    
    // 9. Questions sur les retours / garantie
    else if (questionLower.includes('retour') || questionLower.includes('garantie') || questionLower.includes('remboursement')) {
      const returnResponses = [
        "🔄 Vous disposez de 14 jours pour retourner un produit non utilisé. La garantie légale de conformité est de 2 ans.",
        "✅ Satisfait ou remboursé sous 14 jours ! Nos produits sont garantis 2 ans contre les défauts de fabrication.",
        "📋 Politique de retour : 14 jours pour changer d'avis. Garantie 2 ans sur toutes nos pièces.",
        "🛡️ Tous nos produits bénéficient d'une garantie constructeur. Pour un retour, contactez notre service client."
      ];
      response = returnResponses[Math.floor(Math.random() * returnResponses.length)];
      suggestions = ["Comment retourner ?", "Frais de retour", "État des retours", "Conditions"];
    }
    
    // 10. Questions sur les promotions
    else if (questionLower.includes('promo') || questionLower.includes('reduction') || questionLower.includes('solde')) {
      const promoResponses = [
        "🎉 En ce moment : -15% sur toute la catégorie Freinage ! Et -10% sur votre première commande avec le code BIENVENUE10",
        "💥 Promotions du moment : Jusqu'à -20% sur les suspensions ! Livraison offerte dès 5000 DA d'achat.",
        "🔥 Offres flash : -30% sur une sélection de turbos ! Ne manquez pas nos ventes privées.",
        "🎁 Code promo exclusif : VELVET10 pour -10% sur votre première commande ! Valable jusqu'à fin du mois."
      ];
      response = promoResponses[Math.floor(Math.random() * promoResponses.length)];
      
      // Récupérer des produits en promo
      const promoProducts = await Product.find({ isActive: true }).limit(3).select('name price images');
      recommendedProducts = promoProducts.map(p => ({
        _id: p._id,
        name: p.name,
        price: p.price,
        image: p.images?.[0]
      }));
      suggestions = ["Voir toutes les promos", "Code promo", "Livraison offerte", "Meilleures offres"];
    }
    
    // 11. Questions générales / par défaut avec réponses variées
    else {
      const defaultResponses = [
        "🤔 Intéressant ! Je peux vous aider à trouver des pièces automobiles, comparer les prix, suivre vos commandes ou vous mettre en relation avec nos vendeurs. Que souhaitez-vous ?",
        "🚗 Je suis votre assistant Velvet Auto spécialisé dans les pièces détachées. Puis-je vous aider à trouver une pièce spécifique ou avez-vous une question sur nos services ?",
        "🔧 Je suis là pour vous guider dans votre recherche de pièces automobiles. Dites-moi ce que vous cherchez (moteur, freinage, suspension...) ou posez-moi une question précise !",
        "✨ Besoin d'aide pour trouver la bonne pièce ? Ou peut-être une question sur les délais de livraison, les prix, ou les marques disponibles ? Je suis à votre écoute !"
      ];
      response = defaultResponses[Math.floor(Math.random() * defaultResponses.length)];
      suggestions = ["Je cherche une pièce", "Meilleures ventes", "Contacter un vendeur", "Délais de livraison", "Promotions"];
      
      // Ajouter quelques produits recommandés aléatoires
      const randomProducts = await Product.find({ isActive: true }).limit(2).select('name price images');
      recommendedProducts = randomProducts.map(p => ({
        _id: p._id,
        name: p.name,
        price: p.price,
        image: p.images?.[0]
      }));
    }
    
    // Sauvegarder les messages dans la conversation
    const userMessage = {
      content: question,
      senderId: req.userId,
      senderName: user.name,
      senderRole: user.role,
      timestamp: new Date(),
      readBy: [req.userId],
      type: 'text'
    };
    conversation.messages.push(userMessage);
    
    const aiMessage = {
      content: response,
      senderId: null,
      senderName: 'Concierge IA',
      senderRole: 'ai',
      timestamp: new Date(),
      readBy: [req.userId],
      type: 'text',
      metadata: { suggestions, recommendedProducts }
    };
    conversation.messages.push(aiMessage);
    
    conversation.lastMessage = response;
    conversation.lastMessageTime = new Date();
    conversation.updatedAt = new Date();
    
    await conversation.save();
    
    console.log(`🟢 [IA] Réponse générée avec ${suggestions.length} suggestions et ${recommendedProducts.length} produits`);
    
    res.json({ 
      response, 
      suggestions, 
      recommendedProducts,
      messageId: aiMessage._id
    });
  } catch (error) {
    console.error('❌ Erreur IA:', error);
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/conversation.js - Modifiez la route GET /sellers

// GET - Récupérer les vendeurs disponibles (y compris admin)
router.get('/sellers', authMiddleware, async (req, res) => {
  try {
    console.log('🟢 [SELLERS] Récupération des vendeurs');
    
    // Récupérer tous les utilisateurs sauf l'utilisateur courant
    const sellers = await User.find({
      _id: { $ne: req.userId },
      isActive: true
    }).select('_id name email avatar role sellerInfo');
    
    console.log(`🟢 [SELLERS] ${sellers.length} utilisateurs trouvés`);
    
    // Afficher les utilisateurs pour déboguer
    sellers.forEach(seller => {
      console.log(`  - ${seller.name} (${seller.role})`);
    });
    
    res.json(sellers);
  } catch (error) {
    console.error('❌ Erreur sellers:', error);
    res.status(500).json({ message: error.message });
  }
});

// backend/routes/conversations.js - Modifiez la route POST /:conversationId/send

// POST - Envoyer un message
router.post('/:conversationId/send', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content, type, imageUrl, productId, productName, productPrice } = req.body;
    
    console.log(`🟢 [SEND] Conversation: ${conversationId}`);
    console.log(`🟢 [SEND] Contenu: ${content?.substring(0, 50)}`);
    
    const user = await User.findById(req.userId);
    let conversation = await Conversation.findById(conversationId);
    
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation non trouvée' });
    }
    
    const messageObj = {
      content: content,
      senderId: req.userId,
      senderName: user.name,
      senderRole: user.role,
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
    
    console.log(`🟢 [SEND] Message envoyé, total: ${conversation.messages.length}`);
    
    // ✅ NOTIFICATION POUR L'AUTRE PARTICIPANT
    const Notification = require('../models/Notification');
    const otherParticipant = conversation.participants.find(p => p.userId.toString() !== req.userId);
    
    if (otherParticipant) {
      const notification = new Notification({
        userId: otherParticipant.userId,
        title: `Nouveau message de ${user.name}`,
        message: content.length > 50 ? content.substring(0, 50) + '...' : content,
        type: 'message',
        isRead: false,
        metadata: { 
          conversationId: conversation._id,
          senderId: req.userId,
          senderName: user.name
        }
      });
      await notification.save();
      console.log(`✅ [SEND] Notification créée pour ${otherParticipant.userId}`);
      
      // Émettre via socket
      const io = req.app.get('io');
      if (io) {
        io.to(`user_${otherParticipant.userId}`).emit('new-notification', {
          id: notification._id,
          title: notification.title,
          message: notification.message,
          type: 'message',
          metadata: { conversationId: conversation._id }
        });
        console.log(`✅ [SEND] Notification émise via socket`);
      }
    }
    
    // Socket.IO pour le message
    const io = req.app.get('io');
    if (io) {
      conversation.participants.forEach(participant => {
        if (participant.userId.toString() !== req.userId) {
          io.to(`user_${participant.userId}`).emit('new-message', {
            conversationId: conversation._id,
            message: messageObj
          });
        }
      });
    }
    
    res.status(201).json({ success: true, message: messageObj });
  } catch (error) {
    console.error('❌ Erreur envoi:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;