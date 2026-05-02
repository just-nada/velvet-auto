// recalc-gains.js
const mongoose = require('mongoose');
require('dotenv').config();
const Order = require('./models/Order');
const Transaction = require('./models/Transaction');
const User = require('./models/User');

async function recalcGains() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const sellers = await User.find({ role: 'seller' });
  for (const seller of sellers) {
    // Gains nets des commandes livrées
    const orders = await Order.find({ orderStatus: 'delivered', 'items.sellerId': seller._id });
    let totalNet = 0;
    for (const order of orders) {
      let sellerAmount = 0;
      for (const item of order.items) {
        if (item.sellerId?.toString() === seller._id.toString()) {
          sellerAmount += item.price * item.quantity;
        }
      }
      totalNet += sellerAmount * 0.85;
    }
    // Paiements déjà versés
    const payouts = await Transaction.find({
      sellerId: seller._id,
      type: 'seller_payout',
      status: 'completed'
    });
    const totalPaid = payouts.reduce((sum, t) => sum + (t.netAmount || t.amount), 0);
    const newEarnings = totalNet - totalPaid;
    await User.updateOne(
      { _id: seller._id },
      { $set: { 'sellerInfo.totalEarnings': newEarnings, 'sellerInfo.totalPayouts': totalPaid } }
    );
    console.log(`${seller.name} : net = ${totalNet}, payé = ${totalPaid}, reste = ${newEarnings}`);
  }
  process.exit(0);
}
recalcGains();