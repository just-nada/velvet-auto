// backend/models/RefundRequest.js
const mongoose = require('mongoose');

const refundRequestSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  
  // Détails du remboursement
  amount: { type: Number, required: true },
  reason: { 
    type: String, 
    enum: ['defective', 'wrong_item', 'damaged', 'not_as_described', 'other'],
    required: true 
  },
  reasonDescription: { type: String, required: true },
  
  // Preuves
  proofImage: { type: String },
  additionalInfo: { type: String },
  
  // Statut
  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected', 'completed'],
    default: 'pending'
  },
  
  // Réponse du vendeur
  sellerResponse: { type: String },
  sellerResponseAt: { type: Date },
  
  // Admin
  adminNotes: { type: String },
  
  // Remboursement
  refundAmount: { type: Number },
  refundTransactionId: { type: String },
  
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date }
});

module.exports = mongoose.model('RefundRequest', refundRequestSchema);