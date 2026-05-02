const mongoose = require('mongoose');
require('dotenv').config();

async function dropIndex() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
  const collection = mongoose.connection.collection('transactions');
  try {
    await collection.dropIndex('reference_1');
    console.log('✅ Index reference_1 supprimé');
  } catch (err) {
    console.log('⚠️ Index introuvable ou déjà supprimé', err.message);
  }
  process.exit(0);
}
dropIndex();