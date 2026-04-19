const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sellerName: { type: String, required: true },
  sellerEmail: { type: String, required: true },
  amount: { type: Number, required: true },
  commission: { type: Number, required: true }, // Commission prélevée par le site
  netAmount: { type: Number, required: true }, // Montant net reversé au vendeur
  type: { 
    type: String, 
    enum: ['payout', 'commission', 'refund', 'bonus'],
    default: 'payout'
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
    default: 'pending'
  },
  paymentMethod: {
    type: String,
    enum: ['bank_transfer', 'paypal', 'stripe', 'simulation'],
    default: 'simulation'
  },
  paymentDetails: {
    accountName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    bankName: { type: String, default: '' },
    paypalEmail: { type: String, default: '' }
  },
  reference: { type: String, unique: true },
  description: { type: String, default: '' },
  processedAt: { type: Date },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  notes: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

transactionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  if (!this.reference) {
    this.reference = 'TXN-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
  }
  next();
});

module.exports = mongoose.model('Transaction', transactionSchema);