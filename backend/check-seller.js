// check-sellers.js
const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');

async function check() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const sellers = await User.find({ role: 'seller' }).select('name email sellerInfo');
  sellers.forEach(s => {
    console.log(`${s.name} : gains totaux nets = ${s.sellerInfo?.totalEarnings || 0}, déjà payé = ${s.sellerInfo?.totalPayouts || 0}`);
  });
  process.exit(0);
}
check();