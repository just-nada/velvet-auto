// backfill-transactions.js
const mongoose = require('mongoose');
require('dotenv').config();

const Order = require('./models/Order');
const Transaction = require('./models/Transaction');
const User = require('./models/User');

async function backfill() {
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName: 'velvet_workshop' });
    console.log('✅ Connecté à MongoDB');

    // Récupérer toutes les commandes livrées
    const orders = await Order.find({ orderStatus: 'delivered' });
    console.log(`📦 ${orders.length} commandes livrées trouvées.`);

    let createdCount = 0;

    for (const order of orders) {
      // Grouper les articles par vendeur (car une commande peut avoir plusieurs vendeurs)
      const sellerMap = new Map();

      for (const item of order.items) {
        // Extraire l'ID du vendeur (selon la structure de votre item)
        let sellerId = null;
        if (item.sellerId) {
          sellerId = typeof item.sellerId === 'object' ? item.sellerId._id?.toString() : item.sellerId.toString();
        } else if (item.seller) {
          sellerId = item.seller._id?.toString() || item.seller.toString();
        }

        if (!sellerId) {
          console.warn(`⚠️ Article sans sellerId dans commande ${order.orderNumber} :`, item.name);
          continue;
        }

        const amount = item.price * item.quantity;
        if (!sellerMap.has(sellerId)) {
          sellerMap.set(sellerId, { amount: 0, items: [] });
        }
        sellerMap.get(sellerId).amount += amount;
        sellerMap.get(sellerId).items.push(item);
      }

      // Pour chaque vendeur, créer une transaction si elle n'existe pas
      for (const [sellerId, { amount }] of sellerMap) {
        const existing = await Transaction.findOne({
          orderId: order._id,
          sellerId: sellerId,
          type: 'order_payment'
        });

        if (!existing) {
          const commission = amount * 0.15;
          const netAmount = amount - commission;
          const transaction = new Transaction({
            type: 'order_payment',
            amount: amount,
            commission: commission,
            netAmount: netAmount,
            commissionRate: 15,
            orderId: order._id,
            sellerId: sellerId,
            buyerId: order.userId,
            status: 'completed',
            reference: `PAY-${order.orderNumber}-${Date.now()}`,
            description: `Paiement commande ${order.orderNumber} (rattrapage)`
          });
          await transaction.save();
          createdCount++;

          // Mettre à jour les gains du vendeur
          await User.findByIdAndUpdate(sellerId, {
            $inc: { 'sellerInfo.totalEarnings': netAmount }
          });
          console.log(`✅ Transaction créée pour commande ${order.orderNumber}, vendeur ${sellerId}, net ${netAmount}€`);
        } else {
          console.log(`⏩ Transaction déjà existante pour commande ${order.orderNumber}, vendeur ${sellerId}`);
        }
      }
    }

    console.log(`🎉 Terminé : ${createdCount} nouvelle(s) transaction(s) créée(s).`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Erreur:', error);
    process.exit(1);
  }
}

backfill();