// fix-status.js
const mongoose = require('mongoose');
require('dotenv').config();
const Transaction = require('./models/Transaction');

async function fixStatus() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const result = await Transaction.updateMany(
    { type: 'order_payment', status: { $ne: 'completed' } },
    { $set: { status: 'completed' } }
  );
  console.log(`✅ ${result.modifiedCount} transactions mises à jour`);
  process.exit(0);
}
fixStatus();