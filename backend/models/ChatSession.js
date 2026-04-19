// backend/models/ChatSession.js
const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  content: { type: String, required: true },
  sender: { type: String, enum: ['user', 'ai', 'seller', 'admin'], required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  timestamp: { type: Date, default: Date.now },
  read: { type: Boolean, default: false },
  type: { type: String, enum: ['text', 'image', 'product'], default: 'text' },
  imageUrl: { type: String, default: null },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  productName: { type: String, default: null },
  productPrice: { type: Number, default: null },
  productImage: { type: String, default: null },
  metadata: { type: Object, default: null }
}, { _id: true });

const chatSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, default: 'Nouvelle conversation' },
  type: { type: String, enum: ['ai', 'seller', 'admin'], default: 'ai', index: true },
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  messages: [messageSchema],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

console.log('✅ Modèle ChatSession chargé');

module.exports = mongoose.model('ChatSession', chatSessionSchema);