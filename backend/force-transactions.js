const mongoose = require('mongoose');
require('dotenv').config();
const Order = require('./models/Order');
const Transaction = require('./models/Transaction');
const User = require('./models/User');

async function force() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  
  const orders = await Order.find({ orderStatus: 'delivered' });
  console.log(`📦 ${orders.length} commandes livrées trouvées`);
  
  let created = 0;
  for (const order of orders) {
    // Grouper les articles par vendeur
    const sellerMap = new Map();
    for (const item of order.items) {
      const sellerId = item.sellerId?.toString();
      if (!sellerId) continue;
      if (!sellerMap.has(sellerId)) sellerMap.set(sellerId, 0);
      sellerMap.set(sellerId, sellerMap.get(sellerId) + (item.price * item.quantity));
    }
    
    for (const [sellerId, amount] of sellerMap) {
      const existing = await Transaction.findOne({ orderId: order._id, sellerId, type: 'order_payment' });
      if (existing) continue;
      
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
        reference: `FORCE-${order.orderNumber}-${Date.now()}`,
        description: `Création forcée pour commande ${order.orderNumber}`,
        createdAt: order.deliveredAt || order.createdAt
      });
      await tx.save();
      created++;
      console.log(`✅ Créée pour commande ${order.orderNumber}, vendeur ${sellerId}, net=${netAmount}`);
      
      // Mettre à jour les gains du vendeur
      await User.updateOne(
        { _id: sellerId },
        { $inc: { 'sellerInfo.totalEarnings': netAmount } }
      );
    }
  }
  console.log(`🎉 ${created} transactions créées.`);
  process.exit(0);
}
force();