// pages/client/Msg.jsx - VERSION FINALE CORRIGÉE
import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import ClientLayout from './ClientLayout';
import api from '../../services/api';
import { initSocket } from '../../services/socket';

export default function Msg() {
  const navigate = useNavigate();
  const location = useLocation();
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const isSendingRef = useRef(false);
  const [user, setUser] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showProductSearch, setShowProductSearch] = useState(false);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [products, setProducts] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [showSellersList, setShowSellersList] = useState(false);
  const [userScrolled, setUserScrolled] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  // Ajoutez dans les useState du composant Msg
const [initialMessageSent, setInitialMessageSent] = useState(false);

  const fileInputRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleScroll = () => {
    if (messagesContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
      setUserScrolled(!isAtBottom);
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    const now = new Date();
    const diff = now - d;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) return "Aujourd'hui";
    if (days === 1) return "Hier";
    if (days < 7) return `Il y a ${days} jours`;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const formatTime = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/messages/${imagePath}`;
  };

  const getUserAvatarUrl = (avatarPath) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith('http')) return avatarPath;
    if (avatarPath.startsWith('/uploads/')) return `http://localhost:5000${avatarPath}`;
    return `http://localhost:5000/uploads/avatars/${avatarPath}`;
  };

  const showToast = (message, type = 'error') => {
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    toast.className = `fixed bottom-8 left-1/2 -translate-x-1/2 ${bgColor} text-white px-4 py-2 rounded-full text-sm z-50 shadow-lg`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  };

  const fetchMessages = useCallback(async (conversationId) => {
    try {
      const response = await api.get(`/conversations/${conversationId}/messages`);
      const messagesData = response.data || [];
      setMessages(messagesData);
      if (!userScrolled) {
        setTimeout(() => scrollToBottom(), 100);
      }
    } catch (err) {
      console.error('Erreur chargement messages:', err);
    }
  }, [userScrolled]);

  const fetchUserAndConversations = useCallback(async (preserveActiveId = null) => {
  try {
    const [userRes, conversationsRes] = await Promise.all([
      api.get('/auth/me'),
      api.get('/conversations')
    ]);
    
    setUser(userRes.data);
    
    let convs = conversationsRes.data || [];
    
    // L'avatar est déjà formaté par le backend
    setConversations(convs);
    
    if (preserveActiveId) {
      const preservedConv = convs.find(c => c._id === preserveActiveId);
      if (preservedConv) {
        setActiveConversation(preservedConv);
        await fetchMessages(preservedConv._id);
        return;
      }
    }
    
    if (!activeConversation && convs.length > 0) {
      const firstNonAI = convs.find(c => !c.isAI && c._id !== 'ai-concierge');
      const convToSelect = firstNonAI || convs[0];
      setActiveConversation(convToSelect);
      if (!convToSelect.isAI && convToSelect._id !== 'ai-concierge') {
        await fetchMessages(convToSelect._id);
      } else {
        setMessages([]);
      }
    }
  } catch (err) {
    console.error('Erreur chargement:', err);
    setError(err.response?.data?.message || err.message);
  } finally {
    setLoading(false);
  }
}, [fetchMessages, activeConversation]);

  const fetchProducts = useCallback(async () => {
    try {
      const response = await api.get('/products?limit=50');
      setProducts(response.data.products || response.data || []);
    } catch (error) {
      console.error('Erreur chargement produits:', error);
    }
  }, []);

  const fetchSellers = useCallback(async () => {
    try {
      const response = await api.get('/conversations/sellers');
      setSellers(response.data);
    } catch (error) {
      console.error('Erreur chargement vendeurs:', error);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    fetchUserAndConversations();
    fetchProducts();
    fetchSellers();
  }, [navigate]);

  useEffect(() => {
    if (user?._id) {
      const socket = initSocket(user._id);
      
      socket.on('new-message', (data) => {
        console.log('📨 Nouveau message reçu via socket:', data);
        
        if (activeConversation?._id === data.conversationId) {
          fetchMessages(activeConversation._id);
        } else {
          fetchUserAndConversations(activeConversation?._id);
        }
      });
      
      return () => {
        socket.off('new-message');
      };
    }
  }, [user?._id, activeConversation, fetchMessages, fetchUserAndConversations]);

  // Dans Msg.jsx, modifiez le useEffect qui gère les paramètres URL :

useEffect(() => {
  const params = new URLSearchParams(location.search);
  const sellerId = params.get('seller');
  const convId = params.get('conv');
  const productId = params.get('product');
  const productName = params.get('productName');
  
  console.log('🔵 [MSG] Paramètres URL - sellerId:', sellerId, 'convId:', convId, 'productId:', productId, 'productName:', productName);
  
  const initFromUrl = async () => {
    if (convId && conversations.length > 0) {
      const conv = conversations.find(c => c._id === convId);
      if (conv && conv._id !== 'ai-concierge') {
        console.log('🔵 [MSG] Conversation trouvée par ID:', conv._id);
        setActiveConversation(conv);
        await fetchMessages(conv._id);
        return;
      }
    }
    
    if (sellerId && conversations.length > 0 && !activeConversation) {
      const existingConv = conversations.find(c => {
        if (c.isAI) return false;
        if (c.otherUserId === sellerId) return true;
        if (c.participants && c.participants.some(p => p.userId === sellerId)) return true;
        return false;
      });
      
      if (existingConv && existingConv._id !== 'ai-concierge') {
        console.log('🔵 [MSG] Conversation existante trouvée:', existingConv._id);
        setActiveConversation(existingConv);
        await fetchMessages(existingConv._id);
        
        // Si un produit est spécifié, envoyer un message automatique
        if (productId && productName && !initialMessageSent) {
          setInitialMessageSent(true);
          setTimeout(() => {
            sendMessage(`Bonjour, je souhaite des informations sur le produit : ${decodeURIComponent(productName)}`);
          }, 1000);
        }
      } else {
        console.log('🔵 [MSG] Aucune conversation existante, création...');
        // Passer le produit à la création de conversation
        await startConversationWithSeller(sellerId, productId, productName);
      }
    }
  };
  
  if (conversations.length > 0 && !isInitialized) {
    initFromUrl();
    setIsInitialized(true);
  }
}, [location.search, conversations, activeConversation, isInitialized]);

  // Dans Msg.jsx, modifie la fonction startConversationWithSeller

// Modifiez startConversationWithSeller pour accepter productId et productName
const startConversationWithSeller = async (sellerId, productId = null, productName = null) => {
  const finalSellerId = typeof sellerId === 'object' ? (sellerId._id || sellerId.id) : sellerId;
  
  console.log('🔵 [START] Tentative de création conversation avec vendeur:', finalSellerId);
  
  if (!finalSellerId) {
    showToast('ID vendeur invalide', 'error');
    return;
  }
  
  // Vérifier les conversations existantes
  const existingConv = conversations.find(c => {
    if (c.isAI) return false;
    if (c.otherUserId === finalSellerId) return true;
    if (c.participants) {
      return c.participants.some(p => p.userId === finalSellerId);
    }
    return false;
  });
  
  if (existingConv && existingConv._id !== 'ai-concierge') {
    console.log('🔵 [START] Conversation existante trouvée:', existingConv._id);
    setActiveConversation(existingConv);
    await fetchMessages(existingConv._id);
    setShowSellersList(false);
    
    // Envoyer message automatique sur le produit
    if (productId && productName && !initialMessageSent) {
      setInitialMessageSent(true);
      setTimeout(() => {
        sendMessage(`Bonjour, je souhaite des informations sur le produit : ${decodeURIComponent(productName)}`);
      }, 1000);
    }
    return;
  }
  
  try {
    console.log('🔵 [START] Création nouvelle conversation...');
    
    // Créer un message initial si un produit est spécifié
    let initialMessage = '';
    if (productId && productName) {
      initialMessage = `Bonjour, je souhaite des informations sur le produit : ${decodeURIComponent(productName)}`;
    }
    
    const response = await api.post('/conversations/start', { 
      targetUserId: finalSellerId, 
      initialMessage 
    });
    
    console.log('🔵 [START] Réponse création:', response.data);
    const newConversation = response.data;
    
    // Récupérer les infos du vendeur
    let sellerInfo = null;
    try {
      const sellersRes = await api.get('/conversations/sellers');
      sellerInfo = sellersRes.data.find(s => s._id === finalSellerId);
    } catch (err) {
      console.error('Erreur récupération infos vendeur:', err);
    }
    
    let avatarUrl = sellerInfo?.avatar;
    if (avatarUrl && !avatarUrl.startsWith('http') && !avatarUrl.startsWith('data:')) {
      if (avatarUrl.startsWith('/uploads/')) {
        avatarUrl = `http://localhost:5000${avatarUrl}`;
      } else {
        avatarUrl = `http://localhost:5000/uploads/avatars/${avatarUrl}`;
      }
    }
    
    const formattedConv = {
      _id: newConversation._id,
      name: sellerInfo?.name || newConversation.participants?.find(p => p.userId !== user?._id)?.name || 'Vendeur',
      userAvatar: avatarUrl,
      userRole: sellerInfo?.role || 'seller',
      otherUserId: finalSellerId,
      userId: finalSellerId,
      isAI: false,
      type: 'direct',
      lastMessage: initialMessage || 'Nouvelle conversation',
      lastMessageTime: new Date(),
      unreadCount: 0
    };
    
    console.log('🔵 [START] Conversation formatée:', formattedConv);
    setConversations(prev => [formattedConv, ...prev]);
    setActiveConversation(formattedConv);
    setShowSellersList(false);
    
    if (initialMessage) {
      // Afficher le message initial
      setMessages([{ 
        content: initialMessage, 
        senderId: user?._id,
        senderName: user?.name,
        senderRole: user?.role,
        timestamp: new Date() 
      }]);
      setInitialMessageSent(true);
    } else {
      await fetchMessages(newConversation._id);
    }
    
    showToast('Conversation créée avec succès', 'success');
  } catch (err) {
    console.error('🔴 [START] Erreur création conversation:', err);
    showToast(err.response?.data?.message || 'Erreur lors de la création de la conversation', 'error');
  }
};

  const sendMessage = async (messageContent = null, type = 'text', productData = null) => {
    if (isSendingRef.current) return;
    
    const contentToSend = messageContent || inputMessage;
    if ((!contentToSend.trim() && type === 'text')) return;
    
    isSendingRef.current = true;
    
    try {
      // Conversation IA
      if (activeConversation?.isAI || activeConversation?._id === 'ai-concierge') {
        setSending(true);
        
        const userMessageId = Date.now();
        const userMessage = {
          _id: userMessageId,
          content: contentToSend,
          senderId: user?._id,
          senderName: user?.name,
          senderRole: 'user',
          timestamp: new Date(),
          type: 'text'
        };
        
        setMessages(prev => [...prev, userMessage]);
        setInputMessage('');
        if (!userScrolled) scrollToBottom();
        
        try {
          const response = await api.post('/conversations/ai/ask', {
            question: contentToSend
          });
          
          const aiMessage = {
            _id: Date.now() + 1,
            content: response.data.response,
            senderId: null,
            senderName: 'Concierge IA',
            senderRole: 'ai',
            timestamp: new Date(),
            suggestions: response.data.suggestions || [],
            recommendedProducts: response.data.recommendedProducts || []
          };
          
          setMessages(prev => [...prev, aiMessage]);
          if (!userScrolled) scrollToBottom();
          
        } catch (err) {
          console.error('Erreur IA:', err);
          setMessages(prev => prev.filter(m => m._id !== userMessageId));
          showToast('Erreur lors de l\'envoi à l\'IA', 'error');
        } finally {
          setSending(false);
          isSendingRef.current = false;
        }
        return;
      }
      
      // Conversation humaine
      if (!activeConversation?._id || activeConversation._id === 'ai-concierge') {
        showToast('Conversation invalide', 'error');
        return;
      }
      
      setSending(true);
      
      const tempId = Date.now();
      const userMessage = {
        _id: tempId,
        content: contentToSend,
        senderId: user?._id,
        senderName: user?.name,
        senderRole: user?.role,
        timestamp: new Date(),
        type: type,
      };
      
      if (type === 'product' && productData) {
        userMessage.productId = productData._id;
        userMessage.productName = productData.name;
        userMessage.productPrice = productData.price;
        userMessage.productImage = productData.images?.[0];
      }
      if (type === 'image') {
        userMessage.imageUrl = contentToSend;
      }
      
      setMessages(prev => [...prev, userMessage]);
      setInputMessage('');
      if (!userScrolled) scrollToBottom();
      
      try {
        await api.post(`/conversations/${activeConversation._id}/send`, {
          content: contentToSend,
          type: type,
          imageUrl: type === 'image' ? contentToSend : null,
          productId: type === 'product' ? productData?._id : null,
          productName: type === 'product' ? productData?.name : null,
          productPrice: type === 'product' ? productData?.price : null
        });
        
        await fetchMessages(activeConversation._id);
        fetchUserAndConversations(activeConversation._id);
      } catch (err) {
        console.error('Erreur envoi message:', err);
        setMessages(prev => prev.filter(m => m._id !== tempId));
        showToast('Erreur lors de l\'envoi du message', 'error');
      } finally {
        setSending(false);
        setShowProductSearch(false);
        setProductSearchTerm('');
        isSendingRef.current = false;
      }
    } finally {
      isSendingRef.current = false;
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      alert('Veuillez sélectionner une image');
      return;
    }
    
    if (file.size > 2 * 1024 * 1024) {
      alert('L\'image ne doit pas dépasser 2MB');
      return;
    }
    
    setUploadingImage(true);
    const formData = new FormData();
    formData.append('image', file);
    
    try {
      const response = await api.post('/upload/message-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      await sendMessage(response.data.url, 'image');
    } catch (err) {
      console.error('Erreur upload image:', err);
      alert('Erreur lors de l\'upload de l\'image');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setInputMessage(suggestion);
    setTimeout(() => sendMessage(suggestion), 100);
  };

  const handleProductClick = (product) => {
    navigate(`/product/${product._id}`);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !sending) {
      e.preventDefault();
      sendMessage();
    }
  };

  const deleteConversation = async (conversationId, e) => {
    e.stopPropagation();
    if (window.confirm('Supprimer cette conversation ?')) {
      try {
        await api.delete(`/conversations/${conversationId}`);
        setConversations(prev => prev.filter(c => c._id !== conversationId));
        if (activeConversation?._id === conversationId) {
          setActiveConversation(conversations[0] || null);
          if (conversations[0]) {
            if (conversations[0].isAI) setMessages([]);
            else fetchMessages(conversations[0]._id);
          } else setMessages([]);
        }
      } catch (err) {
        console.error('Erreur suppression:', err);
      }
    }
  };

  const filteredProducts = (products || []).filter(product =>
    product.name?.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
    (product.brand && product.brand.toLowerCase().includes(productSearchTerm.toLowerCase()))
  ).slice(0, 10);

  if (loading) {
    return (
      <ClientLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement de votre messagerie...</p>
        </div>
      </ClientLayout>
    );
  }

  return (
    <ClientLayout>
      <div className="h-[calc(100vh-120px)] flex bg-gradient-to-br from-stone-50 to-white rounded-xl overflow-hidden shadow-sm border border-stone-100">
        {/* Sidebar */}
        <div className={`${sidebarOpen ? 'w-80' : 'w-0'} transition-all duration-300 bg-white border-r border-stone-200 flex flex-col overflow-hidden`}>
          <div className="p-4 border-b border-stone-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-primary to-primary-container rounded-full flex items-center justify-center">
                  <span className="material-symbols-outlined text-white text-sm">chat</span>
                </div>
                <h2 className="font-headline text-lg text-primary">Discussions</h2>
              </div>
              <button onClick={() => setSidebarOpen(false)} className="p-1 rounded-lg hover:bg-stone-100 transition">
                <span className="material-symbols-outlined text-stone-400 text-base">chevron_left</span>
              </button>
            </div>
            <button 
              onClick={() => setShowSellersList(!showSellersList)}
              className="w-full flex items-center justify-center gap-2 bg-primary text-white py-2.5 rounded-xl font-medium text-sm hover:bg-stone-700 transition"
            >
              <span className="material-symbols-outlined text-base">storefront</span>
              Contacter un vendeur
            </button>
          </div>

          {error && (
            <div className="mx-3 mt-3 p-2 bg-red-50 text-red-500 text-xs rounded-lg text-center">
              {error}
            </div>
          )}

          {showSellersList && (
            <div className="border-b border-stone-100 bg-stone-50 p-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-stone-400 uppercase">Vendeurs disponibles</span>
                <button onClick={() => setShowSellersList(false)} className="text-stone-400 text-xs">Fermer</button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {sellers.map(seller => (
                  <button
                    key={seller._id}
                    onClick={() => startConversationWithSeller(seller._id)}
                    className="w-full p-2 text-left hover:bg-white rounded-lg transition flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-sm">storefront</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{seller.sellerInfo?.storeName || seller.name}</p>
                      <p className="text-[10px] text-stone-400">
                        {seller.role === 'admin' ? 'Administrateur' : (seller.hasOrdered ? '✓ Déjà commandé' : 'Nouveau vendeur')}
                      </p>
                    </div>
                  </button>
                ))}
                {sellers.length === 0 && (
                  <p className="text-center text-sm text-stone-400 py-2">Aucun vendeur disponible</p>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {conversations.map(conv => (
              <div 
                key={conv._id} 
                onClick={() => { 
                  setActiveConversation(conv); 
                  if (!conv.isAI && conv._id !== 'ai-concierge') {
                    fetchMessages(conv._id);
                  } else {
                    setMessages([]);
                  }
                }} 
                className={`group p-3 rounded-xl cursor-pointer transition-all relative ${activeConversation?._id === conv._id ? 'bg-primary/10 border-l-4 border-primary' : 'hover:bg-stone-50'}`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center overflow-hidden">
                    {conv.isAI ? (
                      <span className="material-symbols-outlined text-primary text-xl">smart_toy</span>
                    ) : getUserAvatarUrl(conv.userAvatar) ? (
                      <img src={getUserAvatarUrl(conv.userAvatar)} alt={conv.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-primary text-xl">person</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <p className="text-sm font-medium truncate">{conv.name}</p>
                      <span className="text-[10px] text-stone-400 flex-shrink-0 ml-2">{formatDate(conv.lastMessageTime)}</span>
                    </div>
                    <p className="text-xs text-stone-500 truncate">
                      {conv.isAI ? 'Assistant virtuel' : (conv.userRole === 'admin' ? 'Administrateur' : 'Vendeur')}
                    </p>
                    <p className="text-[11px] text-stone-400 truncate">{conv.lastMessage}</p>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="w-5 h-5 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
                {!conv.isAI && conv._id !== 'ai-concierge' && (
                  <button onClick={(e) => deleteConversation(conv._id, e)} className="absolute right-3 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition p-1 rounded hover:bg-red-50">
                    <span className="material-symbols-outlined text-red-400 text-sm">delete</span>
                  </button>
                )}
              </div>
            ))}
            
            {conversations.length === 0 && (
              <div className="text-center py-8 text-stone-400 text-sm">
                <p>Aucune conversation</p>
                <p className="text-xs mt-1">Cliquez sur "Contacter un vendeur" pour commencer</p>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-stone-200 bg-stone-50/50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white text-sm font-bold">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.name || 'Utilisateur'}</p>
                <p className="text-[10px] text-stone-400 truncate">{user?.email || ''}</p>
              </div>
              <Link to="/client/settings" className="p-1.5 rounded-lg hover:bg-stone-100 transition">
                <span className="material-symbols-outlined text-stone-400 text-base">settings</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
          {activeConversation ? (
            <>
              <div className="flex items-center justify-between p-4 border-b bg-white">
                <div className="flex items-center gap-3">
                  {!sidebarOpen && (
                    <button onClick={() => setSidebarOpen(true)} className="p-1 rounded-lg hover:bg-stone-100 transition">
                      <span className="material-symbols-outlined text-stone-400 text-base">chevron_right</span>
                    </button>
                  )}
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center overflow-hidden">
                      {activeConversation.isAI ? (
                        <span className="material-symbols-outlined text-primary text-xl">smart_toy</span>
                      ) : getUserAvatarUrl(activeConversation.userAvatar) ? (
                        <img src={getUserAvatarUrl(activeConversation.userAvatar)} alt={activeConversation.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="material-symbols-outlined text-primary text-xl">person</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h2 className="font-headline font-bold text-primary">{activeConversation.name}</h2>
                    <p className="text-xs text-stone-500">
                      {activeConversation.isAI ? 'Assistant virtuel intelligent' : 
                       activeConversation.userRole === 'admin' ? 'Administrateur' : 
                       activeConversation.userRole === 'seller' ? 'Vendeur partenaire' : 'Client'}
                    </p>
                  </div>
                </div>
              </div>

              <div 
                ref={messagesContainerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50/30"
              >
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-3xl text-stone-400">chat</span>
                    </div>
                    <p className="text-stone-500 font-medium">
                      {activeConversation.isAI ? 'Posez votre première question !' : 'Démarrez la conversation'}
                    </p>
                    <p className="text-xs text-stone-400 mt-1">
                      {activeConversation.isAI 
                        ? 'Je peux vous aider à trouver des pièces, comparer des produits, vous conseiller...'
                        : 'Envoyez un message au vendeur'}
                    </p>
                    {activeConversation.isAI && (
                      <div className="flex flex-wrap gap-2 mt-4 justify-center">
                        {["Je cherche une pièce", "Meilleures ventes", "Nouveautés", "Budget 50000 DA"].map(suggestion => (
                          <button
                            key={suggestion}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className="px-3 py-1.5 bg-white border border-stone-200 rounded-full text-xs text-stone-600 hover:border-primary hover:text-primary transition"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isFromCurrentUser = msg.senderRole === 'user';
                    const isFromAI = msg.senderRole === 'ai';
                    const showDate = idx === 0 || formatDate(msg.timestamp) !== formatDate(messages[idx - 1]?.timestamp);
                    const hasSuggestions = msg.suggestions && msg.suggestions.length > 0;
                    const hasProducts = msg.recommendedProducts && msg.recommendedProducts.length > 0;
                    
                    return (
                      <div key={msg._id || idx}>
                        {showDate && (
                          <div className="flex justify-center my-4">
                            <span className="text-[10px] bg-stone-200 text-stone-500 px-2 py-0.5 rounded-full">
                              {formatDate(msg.timestamp)}
                            </span>
                          </div>
                        )}
                        
                        <div className={`flex ${isFromCurrentUser ? 'justify-end' : 'justify-start'} mb-3`}>
                          {!isFromCurrentUser && (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white mr-2 flex-shrink-0">
                              <span className="material-symbols-outlined text-sm">
                                {isFromAI ? 'smart_toy' : 'admin_panel_settings'}
                              </span>
                            </div>
                          )}
                          
                          <div className={`max-w-[75%] ${isFromCurrentUser ? 'order-1' : ''}`}>
                            <div className={`p-3 rounded-2xl ${
                              isFromCurrentUser 
                                ? 'bg-primary text-white rounded-br-none shadow-md'
                                : 'bg-white text-stone-700 rounded-bl-none shadow-sm border border-stone-100'
                            }`}>
                              {msg.imageUrl && (
                                <div className="mb-2">
                                  <img 
                                    src={getImageUrl(msg.imageUrl)} 
                                    alt="Image partagée" 
                                    className="max-w-full max-h-48 rounded-lg cursor-pointer hover:opacity-90 transition"
                                    onClick={() => window.open(getImageUrl(msg.imageUrl), '_blank')}
                                  />
                                </div>
                              )}
                              
                              {msg.productId && (
                                <div className="mb-2 p-2 bg-stone-100 rounded-lg">
                                  <div className="flex items-center gap-2">
                                    {msg.productImage && (
                                      <img 
                                        src={getImageUrl(msg.productImage)} 
                                        alt={msg.productName} 
                                        className="w-12 h-12 rounded-lg object-cover"
                                      />
                                    )}
                                    <div>
                                      <p className="font-medium text-sm">{msg.productName || 'Produit'}</p>
                                      <p className="text-xs opacity-80">{msg.productPrice} DA</p>
                                    </div>
                                  </div>
                                </div>
                              )}
                              
                              {hasProducts && (
                                <div className="mt-3 pt-2 border-t border-stone-100">
                                  <p className="text-xs font-medium mb-2">✨ Produits recommandés :</p>
                                  <div className="space-y-2">
                                    {msg.recommendedProducts.slice(0, 3).map(product => (
                                      <button
                                        key={product._id}
                                        onClick={() => handleProductClick(product)}
                                        className="w-full p-2 bg-stone-50 rounded-lg hover:bg-stone-100 transition flex items-center gap-3"
                                      >
                                        {product.image && (
                                          <img src={getImageUrl(product.image)} alt={product.name} className="w-10 h-10 rounded object-cover" />
                                        )}
                                        <div className="flex-1 text-left">
                                          <p className="text-sm font-medium">{product.name}</p>
                                          <p className="text-xs text-primary">{product.price} DA</p>
                                        </div>
                                        <span className="material-symbols-outlined text-stone-400 text-sm">chevron_right</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                              
                              {hasSuggestions && (
                                <div className="mt-3 pt-2 border-t border-stone-100">
                                  <div className="flex flex-wrap gap-2">
                                    {msg.suggestions.map(suggestion => (
                                      <button
                                        key={suggestion}
                                        onClick={() => handleSuggestionClick(suggestion)}
                                        className="text-xs px-2 py-1 bg-stone-100 rounded-full hover:bg-primary hover:text-white transition"
                                      >
                                        {suggestion}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                              
                              {msg.content && !msg.content.startsWith('📷') && !msg.content.startsWith('📦') && (
                                <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                              )}
                              
                              {msg.type === 'image' && (!msg.content || msg.content === '📷 Image partagée') && (
                                <p className="text-sm opacity-75">📷 Image partagée</p>
                              )}
                              
                              <p className={`text-[10px] mt-2 ${isFromCurrentUser ? 'text-white/60' : 'text-stone-400'}`}>
                                {formatTime(msg.timestamp)}
                              </p>
                            </div>
                          </div>
                          
                          {isFromCurrentUser && (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white ml-2 flex-shrink-0">
                              <span className="material-symbols-outlined text-sm">person</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-4 border-t bg-white">
                {showProductSearch && (
                  <div className="mb-3 p-3 bg-stone-50 rounded-xl">
                    <div className="relative mb-2">
                      <input
                        type="text"
                        placeholder="Rechercher un produit à partager..."
                        value={productSearchTerm}
                        onChange={(e) => setProductSearchTerm(e.target.value)}
                        className="w-full pl-8 pr-4 py-2 text-sm border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
                        autoFocus
                      />
                      <span className="material-symbols-outlined absolute left-2 top-1/2 -translate-y-1/2 text-stone-400 text-sm">search</span>
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {filteredProducts.map(product => (
                        <button
                          key={product._id}
                          onClick={() => sendMessage(null, 'product', product)}
                          className="w-full p-2 text-left hover:bg-white rounded-lg transition flex items-center gap-3"
                        >
                          <div className="w-10 h-10 rounded bg-stone-100 overflow-hidden">
                            {product.images?.[0] && (
                              <img src={getImageUrl(product.images[0])} alt={product.name} className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">{product.name}</p>
                            <p className="text-xs text-stone-500">{product.price} DA</p>
                          </div>
                        </button>
                      ))}
                      {filteredProducts.length === 0 && productSearchTerm && (
                        <p className="text-center text-sm text-stone-400 py-2">Aucun produit trouvé</p>
                      )}
                    </div>
                  </div>
                )}
                
                <div className="flex gap-2 items-end">
                  <div className="flex-1 relative">
                    <textarea 
                      ref={inputRef}
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      onKeyPress={handleKeyPress}
                      rows={1}
                      className="w-full bg-stone-50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none overflow-y-auto max-h-32"
                      placeholder="Écrivez votre message..."
                      style={{ minHeight: '44px' }}
                      disabled={sending}
                    />
                  </div>
                  
                  {activeConversation?.isAI && (
                    <button
                      onClick={() => setShowProductSearch(!showProductSearch)}
                      className="p-2.5 rounded-xl bg-stone-100 text-stone-600 hover:bg-stone-200 transition"
                      title="Partager un produit"
                    >
                      <span className="material-symbols-outlined text-base">inventory_2</span>
                    </button>
                  )}
                  
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    className="p-2.5 rounded-xl bg-stone-100 text-stone-600 hover:bg-stone-200 transition disabled:opacity-50"
                    title="Envoyer une image"
                  >
                    <span className="material-symbols-outlined text-base">{uploadingImage ? 'hourglass_empty' : 'image'}</span>
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  
                  <button
                    onClick={() => sendMessage()}
                    disabled={!inputMessage.trim() || sending}
                    className="bg-gradient-to-r from-primary to-primary/80 text-white p-2.5 rounded-xl hover:from-primary/90 hover:to-primary transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                  >
                    <span className="material-symbols-outlined text-base">{sending ? 'hourglass_empty' : 'send'}</span>
                  </button>
                </div>
                <p className="text-[10px] text-stone-400 mt-2 text-center">
                  Appuyez sur Entrée pour envoyer • Shift + Entrée pour retour à la ligne
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-20 h-20 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-4xl text-stone-400">chat</span>
                </div>
                <p className="text-stone-500 font-medium">Bienvenue sur votre messagerie</p>
                <p className="text-xs text-stone-400 mt-1">
                  Discutez avec notre concierge IA ou contactez directement nos vendeurs
                </p>
                <div className="flex gap-3 mt-6 justify-center">
                  <button
                    onClick={() => {
                      const aiConv = conversations.find(c => c.isAI);
                      if (aiConv) setActiveConversation(aiConv);
                      else setActiveConversation({ isAI: true, _id: 'ai-concierge', name: 'Concierge IA' });
                    }}
                    className="px-4 py-2 bg-primary text-white rounded-xl text-sm"
                  >
                    Parler à l'IA
                  </button>
                  <button
                    onClick={() => setShowSellersList(true)}
                    className="px-4 py-2 border border-primary text-primary rounded-xl text-sm"
                  >
                    Contacter un vendeur
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </ClientLayout>
  );
}