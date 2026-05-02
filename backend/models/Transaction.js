// backend/models/Transaction.js
const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  // Type de transaction
  type: { 
    type: String, 
    enum: ['order_payment', 'seller_payout', 'refund', 'commission'],
    required: true 
  },
  
  // Montants
  amount: { type: Number, required: true }, // Montant brut
  commission: { type: Number, default: 0 }, // Commission plateforme
  netAmount: { type: Number, default: 0 }, // Montant net après commission
  
  // Taux de commission (en %)
  commissionRate: { type: Number, default: 15 },
  
  // Références
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  
  // Statut
  status: { 
    type: String, 
    enum: ['pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded'],
    default: 'pending'
  },
  
  // Méthode de paiement
  paymentMethod: { 
    type: String, 
    enum: ['card', 'cash', 'bank_transfer', 'paypal', 'stripe', 'simulation', 'edahabia', 'baridimob'],
    default: 'simulation'
  },
  
  // Détails de paiement
  paymentDetails: {
    transactionId: String,
    cardLast4: String,
    cardBrand: String,
    bankAccount: String,
    paypalEmail: String,
    notes: String
  },
  
  // Dates
  createdAt: { type: Date, default: Date.now },
  processedAt: { type: Date },
  completedAt: { type: Date },
  // Métadonnées
  description: { type: String },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
});

// Index pour les recherches
transactionSchema.index({ sellerId: 1, createdAt: -1 });
transactionSchema.index({ orderId: 1 });
transactionSchema.index({ status: 1, type: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);