const mongoose = require('mongoose');
require('dotenv').config();
const Transaction = require('./models/Transaction');
const User = require('./models/User');

async function recalc() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const sellers = await User.find({ role: 'seller' });
  for (const seller of sellers) {
    const gains = await Transaction.aggregate([
      { $match: { sellerId: seller._id, type: 'order_payment', status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$netAmount' } } }
    ]);
    const totalEarned = gains[0]?.total || 0;
    const payouts = await Transaction.aggregate([
      { $match: { sellerId: seller._id, type: 'seller_payout', status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$netAmount' } } }
    ]);
    const totalPaid = payouts[0]?.total || 0;
    const newEarnings = totalEarned - totalPaid;
    await User.updateOne(
      { _id: seller._id },
      { $set: { 'sellerInfo.totalEarnings': newEarnings, 'sellerInfo.totalPayouts': totalPaid } }
    );
    console.log(`${seller.name} : gains totaux nets = ${totalEarned}, payé = ${totalPaid}, reste = ${newEarnings}`);
  }
  process.exit(0);
}
recalc();