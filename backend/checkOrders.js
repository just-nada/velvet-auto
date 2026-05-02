// backend/checkOrders.js
require('dotenv').config();
const mongoose = require('mongoose');
const Order = require('./models/Order');

async function check() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const orders = await Order.find({}).limit(1).lean();
  if (orders.length > 0) {
    console.log('🔍 Structure d\'une commande :', Object.keys(orders[0]));
    console.log('Exemple :', orders[0]);
  } else {
    console.log('Aucune commande trouvée');
  }
  mongoose.disconnect();
}
check();