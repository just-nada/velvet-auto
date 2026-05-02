// backend/models/Order.js - Ajoutez transactionId
const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  image: { type: String },
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  sellerName: { type: String }
});

const trackingHistorySchema = new mongoose.Schema({
  status: { 
    type: String, 
    enum: ['order_placed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'],
    required: true 
  },
  location: { type: String },
  description: { type: String },
  timestamp: { type: Date, default: Date.now }
});

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String },
  userEmail: { type: String },
  items: [orderItemSchema],
  totalAmount: { type: Number, required: true },
  shippingAddress: {
    name: String,
    firstName: String,
    lastName: String,
    phone: String,
    street: String,
    commune: String,
    wilaya: String,
    postalCode: String
  },
  deliveryMethod: { type: String, enum: ['standard', 'express', 'concierge'], default: 'standard' },
  paymentMethod: { type: String, enum: ['card', 'cash', 'bank_transfer', 'edahabia', 'baridimob'], default: 'cash' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'refunded', 'failed'], default: 'pending' }, // Ajout de 'refunded'
  orderStatus: { 
    type: String, 
    enum: ['pending', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'], 
    default: 'pending' 
  },
  
  // Transaction associée
  transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' }, // ✅ AJOUTER CE CHAMP
  
  // Tracking avancé
  trackingNumber: { type: String },
  carrier: { type: String, default: 'Colissimo' },
  shippedAt: { type: Date },
  deliveredAt: { type: Date },
  estimatedDeliveryDate: { type: Date },
  trackingHistory: [trackingHistorySchema],
  
  // Localisation en temps réel
  currentLocation: {
    lat: { type: Number },
    lng: { type: Number },
    address: { type: String },
    city: { type: String },
    updatedAt: { type: Date, default: Date.now }
  },
  
  // Statistiques de livraison
  deliveryDuration: { type: Number }, // en jours
  deliveryDistance: { type: Number }, // en km
  deliveryStartDate: { type: Date },
  
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Index pour les recherches
orderSchema.index({ userId: 1 });
orderSchema.index({ orderStatus: 1 });
orderSchema.index({ 'items.sellerId': 1 });
orderSchema.index({ transactionId: 1 });

module.exports = mongoose.model('Order', orderSchema);