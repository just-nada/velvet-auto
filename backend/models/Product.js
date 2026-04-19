const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  subcategory: { type: String, default: '' },
  tags: [{ type: String }],
  featured: { type: Boolean, default: false },
  rejectionReason: { type: String, default: '' },
  moderationNotes: { type: String, default: '' },
  moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  moderatedAt: { type: Date },
  price: { type: Number, required: true },
  description: String,
  images: [String],
  stock: { type: Number, default: 0 },
  certified: { type: Boolean, default: false },
  condition: { type: String, enum: ['new', 'like-new', 'good', 'refurbished'], default: 'new' },
  
  // Product specifications
  oemRef: String,
  material: String,
  weight: String,
  brand: String,
  year: String,
  compatibility: [{
    brand: String,
    models: String,
    engines: String
  }],
  
  // Seller info
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  productType: { type: String, enum: ['official', 'seller'], default: 'official' },
  
  // Stats
  rating: { type: Number, default: 0 },
  reviews: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Review' }],
  views: { type: Number, default: 0 },
  salesCount: { type: Number, default: 0 },
  
  // Status
  isActive: { type: Boolean, default: true },
  isApproved: { type: Boolean, default: false },
  
  // Ajouter dans le schema Product (vers la fin, avant createdAt)
  wishlistedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Product', productSchema);