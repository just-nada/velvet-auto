const mongoose = require('mongoose');
require('dotenv').config();
const Order = require('./models/Order');
const Transaction = require('./models/Transaction');
const User = require('./models/User');

async function diag() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  
  console.log('📦 Commandes livrées :', await Order.countDocuments({ orderStatus: 'delivered' }));
  console.log('💰 Transactions order_payment :', await Transaction.countDocuments({ type: 'order_payment' }));
  console.log('💸 Transactions seller_payout :', await Transaction.countDocuments({ type: 'seller_payout' }));
  
  const sampleOrder = await Order.findOne({ orderStatus: 'delivered' });
  if (sampleOrder) {
    console.log('Exemple commande livrée :', sampleOrder.orderNumber);
    console.log('Items :', sampleOrder.items.map(i => ({ name: i.name, sellerId: i.sellerId, price: i.price, qty: i.quantity })));
  } else {
    console.log('❌ Aucune commande livrée trouvée');
  }
  
  process.exit(0);
}
diag();