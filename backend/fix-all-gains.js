const mongoose = require('mongoose');
require('dotenv').config();
const Order = require('./models/Order');
const Transaction = require('./models/Transaction');
const User = require('./models/User');

async function recalcAll() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });

  // Récupérer tous les vendeurs
  const sellers = await User.find({ role: 'seller' });
  console.log(`👥 ${sellers.length} vendeurs trouvés`);

  for (const seller of sellers) {
    // 1. Gains nets provenant des commandes livrées (order_payment)
    const orders = await Order.find({ orderStatus: 'delivered', 'items.sellerId': seller._id });
    let totalNet = 0;
    for (const order of orders) {
      let sellerAmount = 0;
      for (const item of order.items) {
        if (item.sellerId && item.sellerId.toString() === seller._id.toString()) {
          sellerAmount += item.price * item.quantity;
        }
      }
      totalNet += sellerAmount * 0.85; // net après commission
    }

    // 2. Paiements déjà versés (seller_payout avec status completed)
    const payouts = await Transaction.find({
      sellerId: seller._id,
      type: 'seller_payout',
      status: 'completed'
    });
    const totalPaid = payouts.reduce((sum, t) => sum + t.netAmount, 0);

    // 3. Nouveau totalEarnings = totalNet - totalPaid
    const newEarnings = totalNet - totalPaid;

    await User.updateOne(
      { _id: seller._id },
      { $set: { 'sellerInfo.totalEarnings': newEarnings, 'sellerInfo.totalPayouts': totalPaid } }
    );
    console.log(`✅ ${seller.name} : gains nets = ${totalNet}, déjà payé = ${totalPaid}, reste = ${newEarnings}`);
  }

  console.log('🎉 Mise à jour terminée');
  process.exit(0);
}
recalcAll();