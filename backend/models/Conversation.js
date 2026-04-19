// backend/models/Conversation.js
const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  content: { type: String, required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  senderName: { type: String, required: true },
  senderRole: { type: String, enum: ['user', 'seller', 'admin', 'ai'], default: 'user' },
  timestamp: { type: Date, default: Date.now },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  type: { type: String, enum: ['text', 'image', 'product'], default: 'text' },
  imageUrl: { type: String, default: null },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  productName: { type: String, default: null },
  productPrice: { type: Number, default: null },
  productImage: { type: String, default: null }
}, { _id: true });

const conversationSchema = new mongoose.Schema({
  participants: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'seller', 'admin'], required: true },
    name: { type: String },
    avatar: { type: String },
    lastReadAt: { type: Date, default: Date.now }
  }],
  messages: [messageSchema],
  lastMessage: { type: String, default: '' },
  lastMessageTime: { type: Date, default: Date.now },
  type: { type: String, enum: ['direct', 'ai'], default: 'direct' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

conversationSchema.index({ 'participants.userId': 1 });
conversationSchema.index({ updatedAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);