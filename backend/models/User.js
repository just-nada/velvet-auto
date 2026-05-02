const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['user', 'seller', 'admin'], 
    default: 'user' 
  },
  // Demande pour devenir vendeur
  sellerRequest: {
    status: { 
      type: String, 
      enum: ['none', 'pending', 'approved', 'rejected'], 
      default: 'none' 
    },
    requestedAt: { type: Date, default: null },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
    storeName: { type: String, default: '' },
    storeDescription: { type: String, default: '' }
  },
  // Infos vendeur (si role = seller)
  sellerInfo: {
    storeName: { type: String, default: '' },
    storeDescription: { type: String, default: '' },
    isVerified: { type: Boolean, default: false },
    totalEarnings: { type: Number, default: 0 },
    pendingPayout: { type: Number, default: 0 },
    totalSales: { type: Number, default: 0 },
    totalPayouts: { type: Number, default: 0 },
    notificationPrefs: {
      type: Object,
      default: {
        newOrderEmail: true,
        orderStatusEmail: true,
        payoutNotification: true,
        lowStockAlert: true,
        marketingEmails: false
      }
    }
  },
  createdAt: { type: Date, default: Date.now },
  phone: { type: String, default: '' },
  avatar: { type: String, default: '' },
  address: {
    name: { type: String, default: 'Principal' },
    street: { type: String, default: '' },
    city: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    country: { type: String, default: 'France' },
    isDefault: { type: Boolean, default: false }
  },
  isActive: { type: Boolean, default: true },
  reportCount: { type: Number, default: 0 },

  favorites: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }]

  
});

// Ajoutez ce middleware dans votre backend pour initialiser sellerInfo pour admin
const initAdminSellerInfo = async () => {
  const admin = await User.findOne({ role: 'admin' });
  if (admin && !admin.sellerInfo) {
    admin.sellerInfo = {
      storeName: 'Velvet Officiel',
      storeDescription: 'Boutique officielle Velvet Workshop',
      isVerified: true,
      totalEarnings: 0,
      pendingPayout: 0,
      totalSales: 0,
      totalPayouts: 0,
      notificationPrefs: {
        newOrderEmail: true,
        orderStatusEmail: true,
        payoutNotification: true,
        lowStockAlert: true,
        marketingEmails: false
      }
    };
    await admin.save();
  }
};

module.exports = mongoose.model('User', userSchema);