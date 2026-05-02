// fix-transactions.js
const mongoose = require('mongoose');
require('dotenv').config();
const Order = require('./models/Order');
const Transaction = require('./models/Transaction');

async function fixTransactions() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const orders = await Order.find({ orderStatus: 'delivered' });
  let created = 0;

  for (const order of orders) {
    for (const item of order.items) {
      const sellerId = item.sellerId?.toString();
      if (!sellerId) continue;

      const existing = await Transaction.findOne({
        orderId: order._id,
        sellerId,
        type: 'order_payment'
      });
      if (existing) continue;

      const amount = item.price * item.quantity;
      const commission = amount * 0.15;
      const netAmount = amount - commission;

      const tx = new Transaction({
        type: 'order_payment',
        amount,
        commission,
        netAmount,
        commissionRate: 15,
        orderId: order._id,
        sellerId,
        buyerId: order.userId,
        status: 'completed',
        reference: `FIX-${order.orderNumber}-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        description: `Rattrapage commande ${order.orderNumber}`,
        createdAt: order.deliveredAt || order.createdAt
      });
      await tx.save();
      created++;
      console.log(`✅ Créée pour commande ${order.orderNumber}, vendeur ${sellerId}, net=${netAmount}`);
    }
  }
  console.log(`🎉 ${created} transactions créées`);
  process.exit(0);
}
fixTransactions();