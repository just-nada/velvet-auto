const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
  title: { 
    type: String, 
    required: true,
    trim: true
  },
  content: { 
    type: String, 
    required: true 
  },
  type: { 
    type: String, 
    enum: ['info', 'warning', 'success', 'error', 'promotion', 'event', 'product'], 
    default: 'info' 
  },
  isActive: { 
    type: Boolean, 
    default: true 
  },
  productId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Product', 
    default: null 
  },
  productName: { 
    type: String, 
    default: '' 
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
}, {
  timestamps: true // Cela gère automatiquement createdAt et updatedAt
});

// SUPPRIMEZ CE MIDDLEWARE - timestamps le fait pour vous
// announcementSchema.pre('save', function(next) {
//   this.updatedAt = Date.now();
//   next();
// });

module.exports = mongoose.model('Announcement', announcementSchema);