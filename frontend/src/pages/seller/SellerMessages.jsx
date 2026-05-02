// pages/seller/SellerMessages.jsx - Version complètement corrigée

import React, { useState, useEffect, useRef, useCallback } from 'react';
import SellerLayout from './SellerLayout';
import api from '../../services/api';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function SellerMessages() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const clientId = searchParams.get('client');
  
  const [conversations, setConversations] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showCustomersList, setShowCustomersList] = useState(false);
  const messagesEndRef = useRef(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const [processingClientId, setProcessingClientId] = useState(null);

  // Récupérer l'utilisateur connecté
  const fetchCurrentUser = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      console.log('🟢 Vendeur connecté:', response.data);
      setCurrentUser(response.data);
      return response.data;
    } catch (error) {
      console.error('Erreur chargement utilisateur:', error);
      return null;
    }
  }, []);

  // Récupérer tous les clients
  const fetchCustomers = useCallback(async () => {
    try {
      const response = await api.get('/admin/customers');
      console.log('🟢 Clients récupérés:', response.data);
      setCustomers(response.data);
      return response.data;
    } catch (error) {
      console.error('Erreur chargement clients:', error);
      return [];
    }
  }, []);

  // Récupérer toutes les conversations
  const fetchConversations = useCallback(async () => {
    try {
      console.log('🟢 Appel API /conversations');
      const response = await api.get('/conversations');
      
      console.log('🟢 Réponse brute:', response.data);
      
      if (!response.data || !Array.isArray(response.data)) {
        console.log('🔴 Pas de données ou format invalide');
        setConversations([]);
        return [];
      }
      
      // Filtrer pour ne garder que les conversations humaines
      const humanConversations = response.data.filter(conv => !conv.isAI);
      console.log(`🟢 ${humanConversations.length} conversations humaines trouvées`);
      
      // Log détaillé des conversations
      humanConversations.forEach(conv => {
        console.log(`📋 Conversation: ID=${conv._id}, Nom=${conv.name}, UserId=${conv.userId}, OtherUserId=${conv.otherUserId}`);
      });
      
      setConversations(humanConversations);
      return humanConversations;
    } catch (error) {
      console.error('🔴 Erreur fetchConversations:', error);
      setConversations([]);
      return [];
    }
  }, []);

  // Récupérer les messages d'une conversation
  const fetchMessages = useCallback(async (conversationId) => {
    if (!conversationId || conversationId === 'ai-concierge') {
      console.log('🔴 ID de conversation invalide');
      return [];
    }
    
    if (!currentUser) {
      console.log('🔴 Pas de currentUser');
      return [];
    }
    
    try {
      console.log(`🟢 Récupération messages pour conversation: ${conversationId}`);
      const response = await api.get(`/conversations/${conversationId}/messages`);
      
      console.log('🟢 Réponse messages:', response.data);
      
      if (!response.data) {
        console.log('🔴 Pas de données messages');
        setMessages([]);
        return [];
      }
      
      let messagesData = response.data;
      if (!Array.isArray(messagesData) && messagesData.messages) {
        messagesData = messagesData.messages;
      }
      
      if (!Array.isArray(messagesData)) {
        console.log('🔴 Format inattendu:', messagesData);
        setMessages([]);
        return [];
      }
      
      console.log(`🟢 ${messagesData.length} messages récupérés`);
      
      // Transformer pour l'affichage
      const transformedMessages = messagesData.map((msg, idx) => {
        const isFromSeller = msg.senderRole === 'admin' || msg.senderRole === 'seller';
        
        return {
          _id: msg._id || idx,
          content: msg.content || '',
          imageUrl: msg.imageUrl || null,
          type: msg.type || 'text',
          isFromSeller: isFromSeller,
          senderName: msg.senderName,
          senderRole: msg.senderRole,
          createdAt: msg.timestamp || msg.createdAt || new Date(),
          temp: false
        };
      });
      
      setMessages(transformedMessages);
      
      setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
      
      return transformedMessages;
    } catch (error) {
      console.error('🔴 Erreur fetchMessages:', error);
      setMessages([]);
      return [];
    }
  }, [currentUser]);

  // Marquer comme lu
  const markAsRead = useCallback(async (conversationId) => {
    if (!conversationId) return;
    try {
      await api.put(`/conversations/${conversationId}/read`);
      console.log(`🟢 Conversation ${conversationId} marquée comme lue`);
    } catch (error) {
      console.error('Erreur marquage lu:', error);
    }
  }, []);

  // Sélectionner une conversation
  const selectConversation = useCallback(async (conversation) => {
    console.log('🟢 Sélection conversation:', conversation);
    
    if (!conversation || !conversation._id || conversation._id === 'ai-concierge') {
      console.log('🔴 Conversation invalide');
      return;
    }
    
    setActiveConversation(conversation);
    await fetchMessages(conversation._id);
    await markAsRead(conversation._id);
    
    // Mettre à jour le compteur de non-lus
    setConversations(prev => prev.map(c => 
      c._id === conversation._id ? { ...c, unreadCount: 0 } : c
    ));
  }, [fetchMessages, markAsRead]);

  // Envoyer un message
  const sendMessage = async () => {
    if (!inputMessage.trim() || !activeConversation || !activeConversation._id) return;
    
    const messageContent = inputMessage;
    
    setSending(true);
    
    // Message temporaire
    const tempMessage = {
      _id: Date.now(),
      content: messageContent,
      type: 'text',
      isFromSeller: true,
      createdAt: new Date(),
      temp: true
    };
    setMessages(prev => [...prev, tempMessage]);
    setInputMessage('');
    setTimeout(() => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
    
    try {
      await api.post(`/conversations/${activeConversation._id}/send`, {
        content: messageContent,
        type: 'text'
      });
      
      await fetchMessages(activeConversation._id);
      await fetchConversations();
    } catch (error) {
      console.error('Erreur envoi:', error);
      alert('Erreur lors de l\'envoi');
      setMessages(prev => prev.filter(m => m._id !== tempMessage._id));
    } finally {
      setSending(false);
    }
  };

  // Créer une conversation avec un client
  const createConversationWithCustomer = useCallback(async (customerId) => {
    if (processingClientId === customerId) return;
    setProcessingClientId(customerId);
    
    try {
      console.log(`🟢 Création conversation avec client: ${customerId}`);
      const response = await api.post('/conversations/start', {
        targetUserId: customerId,
        initialMessage: ''
      });
      console.log('🟢 Réponse création:', response.data);
      
      // Recharger les conversations
      await fetchConversations();
      
      // Chercher la nouvelle conversation par son ID
      const conversationId = response.data._id || response.data.conversationId;
      
      if (conversationId) {
        // Créer un objet conversation temporaire pour l'afficher immédiatement
        const customerInfo = customers.find(c => c.userId === customerId);
        const tempConversation = {
          _id: conversationId,
          name: customerInfo?.userName || 'Client',
          userId: customerId,
          otherUserId: customerId,
          userAvatar: customerInfo?.userAvatar,
          lastMessage: 'Nouvelle conversation',
          lastMessageTime: new Date(),
          unreadCount: 0
        };
        
        setActiveConversation(tempConversation);
        setMessages([]);
        
        // Forcer la sélection après un court délai
        setTimeout(async () => {
          const updatedConvs = await fetchConversations();
          const newConv = updatedConvs.find(c => 
            c._id === conversationId || 
            c.userId === customerId || 
            c.otherUserId === customerId
          );
          
          if (newConv) {
            await selectConversation(newConv);
          }
        }, 1000);
      } else {
        alert('Erreur lors de la création de la conversation');
      }
    } catch (error) {
      console.error('Erreur création conversation:', error);
      alert('Erreur lors de la création de la conversation');
    } finally {
      setProcessingClientId(null);
    }
  }, [fetchConversations, selectConversation, customers, processingClientId]);

  // Trouver ou créer une conversation avec un client
  const findOrCreateConversation = useCallback(async (targetClientId) => {
    if (!targetClientId) return;
    
    console.log('🟢 Recherche conversation avec client:', targetClientId);
    console.log('🟢 Conversations disponibles:', conversations.map(c => ({ id: c._id, userId: c.userId, otherUserId: c.otherUserId })));
    
    // Chercher une conversation existante
    const existingConversation = conversations.find(conv => 
      conv.userId === targetClientId || 
      conv.otherUserId === targetClientId
    );
    
    if (existingConversation) {
      console.log('🟢 Conversation existante trouvée:', existingConversation._id);
      await selectConversation(existingConversation);
    } else {
      console.log('🟢 Aucune conversation existante, création...');
      await createConversationWithCustomer(targetClientId);
    }
  }, [conversations, selectConversation, createConversationWithCustomer]);

  // Initialisation
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    
    const init = async () => {
      setLoading(true);
      await fetchCurrentUser();
      await fetchCustomers();
      await fetchConversations();
      setInitialized(true);
      setLoading(false);
    };
    
    init();
  }, [navigate, fetchCurrentUser, fetchCustomers, fetchConversations]);

  // Gérer le paramètre client après chargement initial
  useEffect(() => {
    if (!initialized || loading) return;
    
    if (clientId && !activeConversation) {
      console.log('🟢 Paramètre client détecté dans URL:', clientId);
      findOrCreateConversation(clientId);
    }
  }, [clientId, initialized, loading, findOrCreateConversation, activeConversation]);

  // Auto-refresh
  useEffect(() => {
    if (!activeConversation || !activeConversation._id) return;
    
    const interval = setInterval(() => {
      fetchMessages(activeConversation._id);
    }, 5000);
    
    return () => clearInterval(interval);
  }, [activeConversation, fetchMessages]);

  const handleSendMessage = () => {
    sendMessage();
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !sending) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    return `http://localhost:5000${imagePath}`;
  };

  const getAvatarUrl = (avatarPath) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith('http')) return avatarPath;
    return `http://localhost:5000${avatarPath}`;
  };

  const formatDate = (date) => {
    if (!date) return '';
    const now = new Date();
    const msgDate = new Date(date);
    const diff = now - msgDate;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) return "Aujourd'hui";
    if (days === 1) return "Hier";
    if (days < 7) return `Il y a ${days} jours`;
    return msgDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const formatTime = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div className="h-[calc(100vh-120px)] flex bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
        {/* Sidebar */}
        <div className="w-80 border-r border-stone-200 flex flex-col bg-stone-50/30">
          <div className="p-4 border-b bg-white">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="font-headline text-lg text-primary">Messagerie</h2>
                <p className="text-xs text-stone-500 mt-1">
                  {conversations.length} conversation{conversations.length !== 1 ? 's' : ''}
                </p>
              </div>
              <button
                onClick={() => setShowCustomersList(!showCustomersList)}
                className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition"
              >
                <span className="material-symbols-outlined text-sm">people</span>
              </button>
            </div>
          </div>
          
          {/* Liste des clients */}
          {showCustomersList && (
            <div className="border-b border-stone-100 bg-white p-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-stone-400 uppercase">Mes clients</span>
                <button onClick={() => setShowCustomersList(false)} className="text-stone-400 text-xs">
                  Fermer
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {customers.length === 0 ? (
                  <p className="text-center text-sm text-stone-400 py-2">Aucun client</p>
                ) : (
                  customers.map(customer => (
                    <button
                      key={customer.userId}
                      onClick={() => findOrCreateConversation(customer.userId)}
                      className="w-full p-2 text-left hover:bg-stone-50 rounded-lg transition flex items-center gap-3"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                        {getAvatarUrl(customer.userAvatar) ? (
                          <img src={getAvatarUrl(customer.userAvatar)} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="material-symbols-outlined text-primary text-sm">person</span>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium truncate">{customer.userName}</p>
                        <p className="text-xs text-stone-400 truncate">{customer.userEmail}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
          
          {/* Liste des conversations */}
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="text-center py-12 text-stone-400">
                <span className="material-symbols-outlined text-4xl mb-2">chat</span>
                <p className="text-sm">Aucune conversation</p>
                <button 
                  onClick={() => {
                    console.log('🟢 Vérification des conversations dans la base...');
                    api.get('/debug/all-conversations').then(res => {
                      console.log('🟢 Conversations dans la base:', res.data);
                      alert(`Total: ${res.data.totalConversations} conversations\nDont vous: ${res.data.userConversationsCount}`);
                    }).catch(err => console.error(err));
                  }}
                  className="mt-4 text-xs text-primary underline"
                >
                  Vérifier la base de données
                </button>
              </div>
            ) : (
              conversations.map(conv => (
                <button
                  key={conv._id}
                  onClick={() => selectConversation(conv)}
                  className={`w-full p-4 text-left hover:bg-stone-50 transition border-b ${
                    activeConversation?._id === conv._id ? 'bg-primary/5 border-l-4 border-l-primary' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                      {getAvatarUrl(conv.userAvatar) ? (
                        <img src={getAvatarUrl(conv.userAvatar)} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="material-symbols-outlined text-primary text-xl">person</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium truncate">{conv.name}</p>
                      <p className="text-xs text-stone-500 truncate">{conv.lastMessage || 'Nouvelle conversation'}</p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Zone de chat */}
        <div className="flex-1 flex flex-col bg-stone-50/30">
          {activeConversation ? (
            <>
              {/* En-tête */}
              <div className="p-4 border-b bg-white shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                    {getAvatarUrl(activeConversation.userAvatar) ? (
                      <img src={getAvatarUrl(activeConversation.userAvatar)} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-primary text-xl">person</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-medium text-primary">{activeConversation.name}</h3>
                    <p className="text-xs text-stone-500">
                      {activeConversation.userRole === 'admin' ? 'Administrateur' : 'Client'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <div className="w-16 h-16 rounded-full bg-white shadow-sm flex items-center justify-center mb-3">
                      <span className="material-symbols-outlined text-3xl text-stone-400">chat</span>
                    </div>
                    <p className="text-stone-500 font-medium">Aucun message</p>
                    <p className="text-xs text-stone-400 mt-1">Envoyez un message pour démarrer la conversation</p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isFromSeller = msg.isFromSeller;
                    const showDate = idx === 0 || formatDate(msg.createdAt) !== formatDate(messages[idx - 1]?.createdAt);
                    
                    return (
                      <React.Fragment key={msg._id || idx}>
                        {showDate && (
                          <div className="flex justify-center my-3">
                            <span className="text-[10px] bg-stone-200 text-stone-500 px-3 py-1 rounded-full">
                              {formatDate(msg.createdAt)}
                            </span>
                          </div>
                        )}
                        
                        <div className={`flex ${isFromSeller ? 'justify-end' : 'justify-start'} mb-1`}>
                          {!isFromSeller && (
                            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center mr-2 self-end mb-1 flex-shrink-0">
                              {getAvatarUrl(activeConversation.userAvatar) ? (
                                <img src={getAvatarUrl(activeConversation.userAvatar)} alt="" className="w-full h-full object-cover rounded-full" />
                              ) : (
                                <span className="material-symbols-outlined text-primary text-sm">person</span>
                              )}
                            </div>
                          )}
                          
                          <div className={`max-w-[70%] ${isFromSeller ? 'order-1' : ''}`}>
                            <div className={`px-4 py-2 rounded-2xl shadow-sm ${
                              isFromSeller 
                                ? 'bg-primary text-white rounded-br-none' 
                                : 'bg-white text-stone-700 rounded-bl-none border border-stone-100'
                            }`}>
                              {msg.type === 'image' && msg.imageUrl && (
                                <img 
                                  src={getImageUrl(msg.imageUrl)} 
                                  alt="Image" 
                                  className="max-w-full max-h-48 rounded-lg cursor-pointer" 
                                  onClick={() => window.open(getImageUrl(msg.imageUrl), '_blank')}
                                />
                              )}
                              {msg.content && msg.content !== '📷 Image partagée' && (
                                <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                              )}
                            </div>
                            <p className={`text-[10px] text-stone-400 mt-1 ${isFromSeller ? 'text-right' : 'text-left'}`}>
                              {formatTime(msg.createdAt)}
                              {msg.temp && ' • Envoi...'}
                            </p>
                          </div>
                          
                          {isFromSeller && (
                            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center ml-2 self-end mb-1 flex-shrink-0">
                              {getAvatarUrl(currentUser?.avatar) ? (
                                <img src={getAvatarUrl(currentUser?.avatar)} alt="" className="w-full h-full object-cover rounded-full" />
                              ) : (
                                <span className="material-symbols-outlined text-white text-sm">storefront</span>
                              )}
                            </div>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Zone de saisie */}
              <div className="p-4 border-t bg-white">
                <div className="flex gap-2 items-end">
                  <textarea
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    rows={1}
                    className="flex-1 bg-stone-100 rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                    placeholder="Écrivez votre message..."
                    style={{ minHeight: '44px', maxHeight: '120px' }}
                    disabled={sending}
                  />
                  
                  <button
                    onClick={handleSendMessage}
                    disabled={!inputMessage.trim() || sending}
                    className="w-10 h-10 rounded-full bg-primary text-white hover:bg-stone-700 transition disabled:opacity-50 flex items-center justify-center"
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
                <div className="w-20 h-20 rounded-full bg-white shadow-sm flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-4xl text-stone-400">chat</span>
                </div>
                <p className="text-stone-500 font-medium">Sélectionnez une conversation</p>
                {clientId && !activeConversation && !loading && (
                  <p className="text-xs text-stone-400 mt-2">Ouverture de la conversation...</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </SellerLayout>
  );
}