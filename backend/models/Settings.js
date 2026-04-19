const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  siteName: { type: String, default: 'Velvet Workshop' },
  siteDescription: { type: String, default: 'Plateforme de pièces automobiles d\'exception' },
  contactEmail: { type: String, default: 'contact@velvetworkshop.com' },
  commissionRate: { type: Number, default: 15 },
  minPayoutAmount: { type: Number, default: 100 },
  freeShippingThreshold: { type: Number, default: 10000 },
  maintenanceMode: { type: Boolean, default: false },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Settings', settingsSchema);