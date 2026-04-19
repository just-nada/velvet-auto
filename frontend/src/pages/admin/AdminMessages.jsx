import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import { initSocket } from '../../services/socket';

export default function AdminMessages() {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [selectedNewUser, setSelectedNewUser] = useState(null);
  const [newChatMessage, setNewChatMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showProductSearch, setShowProductSearch] = useState(false);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [products, setProducts] = useState([]);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const adminUser = JSON.parse(localStorage.getItem('velvetUser') || '{}');
  const adminId = adminUser._id;

  const getAvatarUrl = (avatarPath) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith('http')) return avatarPath;
    if (avatarPath.startsWith('data:')) return avatarPath;
    if (avatarPath.startsWith('/uploads/')) return `http://localhost:5000${avatarPath}`;
    return `http://localhost:5000/uploads/avatars/${avatarPath}`;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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

  const fetchConversations = useCallback(async () => {
    try {
      console.log('🟢 [ADMIN] Appel API /chat/admin/conversations');
      const response = await api.get('/chat/admin/conversations');
      console.log('🟢 [ADMIN] Réponse reçue:', response.data);
      setConversations(response.data);
      const totalUnread = response.data.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
      setUnreadCount(totalUnread);
    } catch (error) {
      console.error('❌ Erreur chargement conversations:', error);
    }
  }, []);

  const fetchMessages = useCallback(async (conversationId) => {
    try {
      console.log(`🟢 [ADMIN] Appel API /chat/admin/conversations/${conversationId}/messages`);
      const response = await api.get(`/chat/admin/conversations/${conversationId}/messages`);
      console.log(`🟢 [ADMIN] ${response.data.length} messages reçus`);
      setMessages(response.data);
      setTimeout(() => scrollToBottom(), 100);
    } catch (error) {
      console.error('❌ Erreur chargement messages:', error);
    }
  }, []);

  const fetchAllUsers = useCallback(async () => {
    try {
      console.log('🟢 [ADMIN] Appel API /admin/all-users');
      const response = await api.get('/admin/all-users');
      console.log('🟢 [ADMIN] Utilisateurs reçus:', response.data);
      const currentUser = JSON.parse(localStorage.getItem('velvetUser') || '{}');
      const filteredUsers = response.data.filter(user => user._id !== currentUser._id);
      setAllUsers(filteredUsers);
    } catch (error) {
      console.error('❌ Erreur chargement utilisateurs:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      const response = await api.get('/admin/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Erreur chargement produits:', error);
    }
  }, []);

  const markConversationAsRead = useCallback(async (conversationId) => {
    if (!conversationId) return;
    
    try {
      console.log(`🟢 [ADMIN] Marquage conversation ${conversationId} comme lue`);
      await api.put(`/chat/admin/conversations/${conversationId}/read`);
      
      setConversations(prev => prev.map(conv => {
        if (conv._id === conversationId) {
          const oldUnread = conv.unreadCount || 0;
          setUnreadCount(prevCount => Math.max(0, prevCount - oldUnread));
          return { ...conv, unreadCount: 0 };
        }
        return conv;
      }));
    } catch (error) {
      console.error('❌ Erreur marquage lu:', error);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchConversations();
    fetchAllUsers();
    fetchProducts();
  }, [navigate, fetchConversations, fetchAllUsers, fetchProducts]);

  useEffect(() => {
    if (activeConversation) {
      markConversationAsRead(activeConversation._id);
    }
  }, [activeConversation, markConversationAsRead]);

  useEffect(() => {
    const admin = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    if (admin._id) {
      const socket = initSocket(admin._id);
      
      socket.on('new-message', (data) => {
        console.log('📨 Nouveau message reçu admin:', data);
        fetchConversations();
        if (activeConversation?._id === data.conversationId) {
          fetchMessages(activeConversation._id);
        }
      });
      
      return () => {
        socket.off('new-message');
      };
    }
  }, [activeConversation, fetchConversations, fetchMessages]);

  const sendMessage = async (messageContent = null, type = 'text', productData = null) => {
    const contentToSend = messageContent || inputMessage;
    if ((!contentToSend.trim() && type === 'text') || !activeConversation || sending) return;
    
    setSending(true);
    
    const tempId = Date.now();
    const messageData = {
      _id: tempId,
      content: type === 'text' ? contentToSend : (type === 'product' ? `📦 Produit: ${productData?.name}` : '📷 Image partagée'),
      senderId: adminId,
      senderRole: 'admin',
      createdAt: new Date(),
      temp: true,
      type: type,
    };
    
    setMessages(prev => [...prev, messageData]);
    if (type === 'text') setInputMessage('');
    setTimeout(() => scrollToBottom(), 100);
    
    try {
      console.log(`🟢 [ADMIN] Envoi message à /chat/admin/send/${activeConversation.userId}`);
      await api.post(`/chat/admin/send/${activeConversation.userId}`, {
        message: contentToSend,
        type: type,
        imageUrl: type === 'image' ? contentToSend : null,
        productId: type === 'product' ? productData?._id : null,
        productName: type === 'product' ? productData?.name : null,
        productPrice: type === 'product' ? productData?.price : null
      });
      
      await fetchMessages(activeConversation._id);
      await fetchConversations();
    } catch (error) {
      console.error('❌ Erreur envoi message:', error);
      setMessages(prev => prev.filter(m => m._id !== tempId));
      alert('Erreur lors de l\'envoi du message');
    } finally {
      setSending(false);
      setShowProductSearch(false);
      setProductSearchTerm('');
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
    } catch (error) {
      console.error('Erreur upload image:', error);
      alert('Erreur lors de l\'upload de l\'image');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const startNewConversation = async () => {
    if (!selectedNewUser || !newChatMessage.trim()) return;
    
    setSending(true);
    try {
      await api.post(`/admin/conversations/start`, {
        userId: selectedNewUser._id,
        message: newChatMessage
      });
      setShowNewChatModal(false);
      setSelectedNewUser(null);
      setNewChatMessage('');
      await fetchConversations();
    } catch (error) {
      console.error('Erreur création conversation:', error);
      alert('Erreur lors de la création de la conversation');
    } finally {
      setSending(false);
    }
  };

  const closeConversation = () => {
    if (window.confirm('Fermer cette conversation ? Vous pourrez toujours y accéder depuis la liste.')) {
      setActiveConversation(null);
      setMessages([]);
    }
  };

  const deleteConversation = async (conversationId, e) => {
    e.stopPropagation();
    if (window.confirm('Supprimer cette conversation ? Cette action est irréversible.')) {
      try {
        console.log(`🟢 [ADMIN] Suppression conversation /chat/admin/conversations/${conversationId}`);
        await api.delete(`/chat/admin/conversations/${conversationId}`);
        fetchConversations();
        if (activeConversation?._id === conversationId) {
          setActiveConversation(null);
          setMessages([]);
        }
      } catch (error) {
        console.error('❌ Erreur suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  };

  const refreshData = () => {
    fetchConversations();
    if (activeConversation) {
      fetchMessages(activeConversation._id);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !sending) {
      e.preventDefault();
      sendMessage();
    }
  };

  const filteredConversations = conversations.filter(conv => {
    const matchesSearch = conv.userName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         conv.userEmail?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || conv.userType === filterType;
    return matchesSearch && matchesFilter;
  });

  const availableUsers = allUsers.filter(user => {
    const matchesSearch = user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || user.role === filterType;
    const hasConversation = conversations.some(c => c.userId === user._id);
    return matchesSearch && matchesFilter && !hasConversation;
  });

  const filteredProducts = products.filter(product =>
    product.name?.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
    (product.brand && product.brand.toLowerCase().includes(productSearchTerm.toLowerCase()))
  ).slice(0, 10);

  const getUserIcon = (userType) => {
    switch(userType) {
      case 'seller': return 'storefront';
      case 'admin': return 'admin_panel_settings';
      default: return 'person';
    }
  };

  const getUserTypeLabel = (userType) => {
    switch(userType) {
      case 'seller': return 'Vendeur';
      case 'admin': return 'Administrateur';
      default: return 'Client';
    }
  };

  const getUserTypeColor = (userType) => {
    switch(userType) {
      case 'seller': return 'bg-amber-100 text-amber-700';
      case 'admin': return 'bg-primary/10 text-primary';
      default: return 'bg-blue-100 text-blue-700';
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="h-[calc(100vh-120px)] flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h1 className="text-2xl font-headline italic text-primary">Messagerie</h1>
            <p className="text-sm text-stone-500 mt-1">Communications avec les clients et vendeurs</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowNewChatModal(true)}
              className="bg-primary text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-stone-700 transition flex items-center gap-2 shadow-md"
            >
              <span className="material-symbols-outlined text-base">chat</span>
              Nouvelle conversation
            </button>
            <button
              onClick={refreshData}
              className="p-2 rounded-lg hover:bg-stone-100 transition"
              title="Rafraîchir"
            >
              <span className="material-symbols-outlined text-stone-500 text-base">refresh</span>
            </button>
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-lg hover:bg-stone-100 transition"
              >
                <span className="material-symbols-outlined text-stone-500">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-lg border border-stone-100 z-20">
                  <div className="p-3 border-b">
                    <p className="font-medium text-sm">Notifications</p>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {conversations.filter(c => c.unreadCount > 0).length === 0 ? (
                      <div className="p-4 text-center text-stone-400 text-sm">
                        Aucune nouvelle notification
                      </div>
                    ) : (
                      conversations.filter(c => c.unreadCount > 0).map(conv => (
                        <div
                          key={conv._id}
                          className="p-3 hover:bg-stone-50 cursor-pointer transition"
                          onClick={() => {
                            setActiveConversation(conv);
                            fetchMessages(conv._id);
                            setShowNotifications(false);
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                              {getAvatarUrl(conv.userAvatar) ? (
                                <img src={getAvatarUrl(conv.userAvatar)} alt="" className="w-full h-full object-cover rounded-full" />
                              ) : (
                                <span className="material-symbols-outlined text-primary text-sm">
                                  {getUserIcon(conv.userType)}
                                </span>
                              )}
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-medium">{conv.userName}</p>
                              <p className="text-xs text-stone-400 truncate">{conv.lastMessage}</p>
                            </div>
                            <span className="text-[10px] text-stone-400">{formatDate(conv.lastMessageTime)}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden bg-white rounded-xl shadow-sm border border-stone-100">
          {/* Conversations List */}
          <div className="w-80 border-r border-stone-200 flex flex-col bg-white rounded-l-xl">
            <div className="p-4 border-b">
              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => setFilterType('all')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                    filterType === 'all' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  Tous ({conversations.length})
                </button>
                <button
                  onClick={() => setFilterType('user')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                    filterType === 'user' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  Clients ({conversations.filter(c => c.userType === 'user').length})
                </button>
                <button
                  onClick={() => setFilterType('seller')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                    filterType === 'seller' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  Vendeurs ({conversations.filter(c => c.userType === 'seller').length})
                </button>
              </div>
              <div className="relative">
                <input
                  className="w-full bg-stone-50 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  placeholder="Rechercher par nom ou email..."
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-base">search</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="text-center py-12 text-stone-500">
                  <span className="material-symbols-outlined text-4xl mb-2">chat</span>
                  <p className="text-sm">Aucune conversation</p>
                  <p className="text-xs text-stone-400 mt-1">Cliquez sur "Nouvelle conversation" pour commencer</p>
                </div>
              ) : (
                filteredConversations.map(conv => (
                  <button
                    key={conv._id}
                    onClick={() => {
                      setActiveConversation(conv);
                      fetchMessages(conv._id);
                    }}
                    className={`w-full p-4 text-left hover:bg-stone-50 transition-all relative group ${
                      activeConversation?._id === conv._id ? 'bg-primary/5' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center overflow-hidden">
                          {getAvatarUrl(conv.userAvatar) ? (
                            <img src={getAvatarUrl(conv.userAvatar)} alt={conv.userName} className="w-full h-full object-cover" />
                          ) : (
                            <span className="material-symbols-outlined text-primary text-xl">
                              {getUserIcon(conv.userType)}
                            </span>
                          )}
                        </div>
                        {conv.userType === 'seller' && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-amber-500 rounded-full border-2 border-white"></div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center">
                          <p className="font-medium text-sm truncate">{conv.userName}</p>
                          <span className="text-[10px] text-stone-400 flex-shrink-0 ml-2">{formatDate(conv.lastMessageTime)}</span>
                        </div>
                        <p className="text-xs text-stone-500 truncate mt-0.5">{conv.lastMessage || 'Aucun message'}</p>
                        <p className="text-[10px] text-stone-400 truncate">{conv.userEmail}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${getUserTypeColor(conv.userType)}`}>
                            {getUserTypeLabel(conv.userType)}
                          </span>
                        </div>
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="w-5 h-5 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={(e) => deleteConversation(conv._id, e)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition p-1.5 rounded-lg hover:bg-red-100 text-stone-400 hover:text-red-600"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Chat Area */}
          <div className="flex-1 flex flex-col bg-white rounded-r-xl">
            {activeConversation ? (
              <>
                <div className="flex items-center justify-between p-4 border-b bg-white rounded-tr-xl">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center overflow-hidden">
                        {getAvatarUrl(activeConversation.userAvatar) ? (
                          <img src={getAvatarUrl(activeConversation.userAvatar)} alt={activeConversation.userName} className="w-full h-full object-cover" />
                        ) : (
                          <span className="material-symbols-outlined text-primary text-xl">
                            {getUserIcon(activeConversation.userType)}
                          </span>
                        )}
                      </div>
                      {activeConversation.userType === 'seller' && (
                        <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-amber-500 rounded-full border-2 border-white"></div>
                      )}
                    </div>
                    <div>
                      <h2 className="font-headline font-bold text-primary">{activeConversation.userName}</h2>
                      <p className="text-xs text-stone-500">
                        {getUserTypeLabel(activeConversation.userType)} • {activeConversation.userEmail}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={closeConversation}
                      className="p-2 rounded-lg hover:bg-stone-100 transition"
                      title="Fermer la conversation"
                    >
                      <span className="material-symbols-outlined text-stone-400 text-base">close</span>
                    </button>
                    <button
                      onClick={refreshData}
                      className="p-2 rounded-lg hover:bg-stone-100 transition"
                      title="Rafraîchir"
                    >
                      <span className="material-symbols-outlined text-stone-400 text-base">refresh</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50/30">
                  {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                      <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mb-3">
                        <span className="material-symbols-outlined text-3xl text-stone-400">chat</span>
                      </div>
                      <p className="text-stone-500 font-medium">Aucun message</p>
                      <p className="text-xs text-stone-400 mt-1">Commencez la conversation avec {activeConversation.userName}</p>
                    </div>
                  ) : (
                    messages.map((msg, idx) => {
                      const isFromAdmin = msg.senderRole === 'admin' || msg.sender === 'admin';
                      const showDate = idx === 0 || formatDate(msg.createdAt) !== formatDate(messages[idx - 1]?.createdAt);
                      
                      return (
                        <div key={msg._id || idx}>
                          {showDate && (
                            <div className="flex justify-center my-4">
                              <span className="text-[10px] bg-stone-200 text-stone-500 px-2 py-0.5 rounded-full">
                                {formatDate(msg.createdAt)}
                              </span>
                            </div>
                          )}
                          <div className={`flex ${isFromAdmin ? 'justify-end' : 'justify-start'} mb-3`}>
                            {!isFromAdmin && (
                              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center mr-2 flex-shrink-0 overflow-hidden">
                                {getAvatarUrl(activeConversation.userAvatar) ? (
                                  <img src={getAvatarUrl(activeConversation.userAvatar)} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <span className="material-symbols-outlined text-primary text-sm">
                                    {getUserIcon(activeConversation.userType)}
                                  </span>
                                )}
                              </div>
                            )}
                            <div className={`max-w-[70%] ${isFromAdmin ? 'order-1' : ''}`}>
                              <div className={`p-3 rounded-2xl ${
  isFromAdmin 
    ? 'bg-primary text-white rounded-br-none'
    : 'bg-white text-stone-700 rounded-bl-none shadow-sm border border-stone-100'
}`}>
  {/* Afficher l'image si présente */}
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
  
  {/* Afficher le texte (sauf si c'est juste un placeholder d'image) */}
  {msg.content && !msg.content.startsWith('📷') && (
    <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
  )}
  
  {/* Afficher "Image partagée" si c'est une image sans texte */}
  {msg.type === 'image' && (!msg.content || msg.content === '📷 Image partagée') && (
    <p className="text-sm opacity-75">📷 Image partagée</p>
  )}
  
  <p className={`text-[10px] mt-1 ${isFromAdmin ? 'text-white/60' : 'text-stone-400'}`}>
    {formatTime(msg.createdAt)}
  </p>
</div>
                            </div>
                            {isFromAdmin && (
                              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center ml-2 flex-shrink-0">
                                <span className="material-symbols-outlined text-primary text-sm">admin_panel_settings</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <div className="p-4 border-t bg-white rounded-br-xl">
                  {showProductSearch && (
                    <div className="mb-3 p-3 bg-stone-50 rounded-xl">
                      <div className="relative mb-2">
                        <input
                          type="text"
                          placeholder="Rechercher un produit..."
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
                              <p className="text-xs text-stone-500">{product.price}€</p>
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
                    
                    <button
                      onClick={() => setShowProductSearch(!showProductSearch)}
                      className="p-2.5 rounded-xl bg-stone-100 text-stone-600 hover:bg-stone-200 transition"
                      title="Partager un produit"
                    >
                      <span className="material-symbols-outlined text-base">inventory_2</span>
                    </button>
                    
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
                  <p className="text-stone-500 font-medium">Aucune conversation sélectionnée</p>
                  <p className="text-xs text-stone-400 mt-1">Sélectionnez une conversation ou démarrez-en une nouvelle</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Nouvelle Conversation */}
      {showNewChatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowNewChatModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4 p-6 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-headline text-xl text-primary">Nouvelle conversation</h2>
              <button onClick={() => setShowNewChatModal(false)} className="text-stone-400 hover:text-stone-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <div className="mb-4">
              <label className="block text-sm text-stone-500 mb-2">Choisir un utilisateur</label>
              <div className="max-h-48 overflow-y-auto space-y-2 border border-stone-200 rounded-xl p-2">
                {availableUsers.length === 0 ? (
                  <p className="text-center text-sm text-stone-400 py-4">Aucun utilisateur disponible</p>
                ) : (
                  availableUsers.map(user => (
                    <button
                      key={user._id}
                      onClick={() => setSelectedNewUser(user)}
                      className={`w-full p-3 text-left hover:bg-stone-50 rounded-lg transition flex items-center gap-3 ${
                        selectedNewUser?._id === user._id ? 'bg-primary/10 border border-primary/20' : ''
                      }`}
                    >
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center overflow-hidden">
                        {getAvatarUrl(user.avatar) ? (
                          <img src={getAvatarUrl(user.avatar)} alt={user.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="material-symbols-outlined text-primary text-xl">
                            {getUserIcon(user.role)}
                          </span>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{user.name}</p>
                        <p className="text-xs text-stone-500">{user.email}</p>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${getUserTypeColor(user.role)}`}>
                          {getUserTypeLabel(user.role)}
                        </span>
                      </div>
                      {selectedNewUser?._id === user._id && (
                        <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
            
            {selectedNewUser && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-stone-500 mb-1">Premier message</label>
                  <textarea
                    value={newChatMessage}
                    onChange={(e) => setNewChatMessage(e.target.value)}
                    rows={4}
                    className="w-full px-4 py-2 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/40 outline-none resize-none"
                    placeholder="Écrivez votre premier message..."
                    autoFocus
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={startNewConversation}
                    disabled={!newChatMessage.trim() || sending}
                    className="flex-1 bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-stone-700 transition disabled:opacity-50"
                  >
                    {sending ? 'Envoi...' : 'Envoyer'}
                  </button>
                  <button
                    onClick={() => setSelectedNewUser(null)}
                    className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition"
                  >
                    Retour
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}