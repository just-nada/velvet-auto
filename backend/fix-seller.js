// fix-seller.js
const mongoose = require('mongoose');
require('dotenv').config();
const Order = require('./models/Order');
const Transaction = require('./models/Transaction');
const User = require('./models/User');

async function fixSeller() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const sellerId = '69ea8909894f7866cae1a74a';

  // Récupérer toutes les commandes livrées du vendeur
  const orders = await Order.find({
    orderStatus: 'delivered',
    'items.sellerId': sellerId
  });
  console.log(`📦 Commandes livrées trouvées : ${orders.length}`);

  let totalNet = 0;
  for (const order of orders) {
    let sellerAmount = 0;
    for (const item of order.items) {
      if (item.sellerId && item.sellerId.toString() === sellerId) {
        sellerAmount += item.price * item.quantity;
      }
    }
    const commission = sellerAmount * 0.15;
    const netAmount = sellerAmount - commission;
    totalNet += netAmount;
    console.log(`Commande ${order.orderNumber} : brut=${sellerAmount}, net=${netAmount}`);
  }

  // Récupérer les paiements déjà versés (type seller_payout)
  const payouts = await Transaction.find({
    sellerId,
    type: 'seller_payout',
    status: 'completed'
  });
  const totalPaid = payouts.reduce((sum, t) => sum + t.netAmount, 0);
  console.log(`Total déjà payé : ${totalPaid}`);

  const newEarnings = totalNet - totalPaid;
  console.log(`Total net à percevoir : ${totalNet}`);
  console.log(`Nouveau totalEarnings : ${newEarnings}`);

  // Mettre à jour le vendeur
  await User.updateOne(
    { _id: sellerId },
    { $set: { 'sellerInfo.totalEarnings': newEarnings } }
  );
  console.log('✅ Gains mis à jour !');
  process.exit(0);
}
fixSeller();