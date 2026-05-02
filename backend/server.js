// server.js - Version corrigée
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const http = require('http');
const socketIo = require('socket.io');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const cartRoutes = require('./routes/cart');
const adminRoutes = require('./routes/admin');
const shippingRoutes = require('./routes/shipping');  
const notificationRoutes = require('./routes/notification');
const messageRoutes = require('./routes/messages'); // Routes pour la messagerie admin
const sellerRoutes = require('./routes/seller');
const categoryRoutes = require('./routes/categories');
const announcementPublicRoutes = require('./routes/announcements');
const userRoutes = require('./routes/user');
const favoritesRoutes = require('./routes/favorites');
const conversationRoutes = require('./routes/conversation'); // Routes pour les conversations client
const paymentRoutes = require('./routes/payments');
const refundRoutes = require('./routes/refunds');
const adminMessagingRoutes = require('./routes/adminMessaging');
const reviewRoutes = require('./routes/reviews');
const reportRoutes = require('./routes/reports');
const dashboardRoutes = require('./routes/dashboardRoutes');


// IMPORTANT: Importer le middleware d'authentification
const authMiddleware = require('./middleware/auth');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Middleware
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('io', io);

// Socket.IO - rejoindre la room de l'utilisateur
io.on('connection', (socket) => {
  console.log('🟢 Nouveau client connecté:', socket.id);
  
  socket.on('join-room', (userId) => {
    if (userId) {
      socket.join(`user_${userId}`);
      console.log(`🟢 Utilisateur ${userId} a rejoint sa room`);
    }
  });
  
  socket.on('register-user', (userId) => {
    if (userId) {
      socket.join(`user_${userId}`);
      console.log(`🟢 Utilisateur ${userId} enregistré`);
    }
  });

  // Événements pour les commandes
  socket.on('track-order', (orderId) => {
    socket.join(`order_${orderId}`);
  });
  
  socket.on('disconnect', () => {
    console.log('🔴 Client déconnecté:', socket.id);
  });
});

// ============ CONFIGURATION UPLOAD CATÉGORIES ============
const uploadDir = './uploads/categories';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const categoryStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'category-' + uniqueSuffix + ext);
  }
});

const uploadCategory = multer({ 
  storage: categoryStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Seules les images sont autorisées'));
  }
});

// Route d'upload catégorie
app.post('/api/upload/category-image', authMiddleware, (req, res, next) => {
  console.log('📤 Upload route - authMiddleware a passé le contrôle');
  next();
}, uploadCategory.single('image'), async (req, res) => {
  try {
    console.log('📤 Upload - traitement du fichier');
    const User = require('./models/User');
    const user = await User.findById(req.userId);
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès refusé - Admin requis' });
    }
    
    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier uploadé' });
    }
    
    const imageUrl = `/uploads/categories/${req.file.filename}`;
    console.log('✅ Upload réussi:', imageUrl);
    res.json({ url: imageUrl });
  } catch (error) {
    console.error('❌ Erreur upload:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ ROUTES ============
app.use('/api/announcements', announcementPublicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/dashboard', dashboardRoutes);  
app.use('/api/shipping', shippingRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/seller', sellerRoutes);
app.use('/api/users', userRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/conversations', conversationRoutes); // Routes pour les conversations client
app.use('/api/chat', messageRoutes); // ✅ AJOUTER cette ligne pour les routes admin de messagerie
app.use('/api/payments', paymentRoutes);
app.use('/api/refunds', refundRoutes);
app.use('/api/admin/messaging', adminMessagingRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/reports', reportRoutes);
app.use('/uploads', express.static('uploads'));
app.use('/api/dashboard', dashboardRoutes);

// Servir les fichiers statiques
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ============ ROUTES UPLOAD PRODUITS ============
const productStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/products';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'product-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadProduct = multer({ 
  storage: productStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) return cb(null, true);
    cb(new Error('Seules les images sont autorisées'));
  }
});

app.post('/api/upload/product-image', authMiddleware, uploadProduct.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier uploadé' });
    }
    const imageUrl = `/uploads/products/${req.file.filename}`;
    res.json({ url: imageUrl });
  } catch (error) {
    console.error('Erreur upload:', error);
    res.status(500).json({ message: error.message });
  }
});

// Upload d'image pour les messages
const messageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/messages';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'msg-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadMessageImage = multer({ 
  storage: messageStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) return cb(null, true);
    cb(new Error('Seules les images sont autorisées'));
  }
});

app.post('/api/upload/message-image', authMiddleware, uploadMessageImage.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier uploadé' });
    }
    const imageUrl = `/uploads/messages/${req.file.filename}`;
    res.json({ url: imageUrl });
  } catch (error) {
    console.error('Erreur upload:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ ROUTE ADMIN POUR RÉCUPÉRER TOUS LES UTILISATEURS ============
// ✅ AJOUTER CETTE ROUTE si elle n'existe pas dans adminRoutes
app.get('/api/admin/users', authMiddleware, async (req, res) => {
  try {
    const User = require('./models/User');
    
    // Vérifier que l'utilisateur est admin
    const currentUser = await User.findById(req.userId);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé - Admin requis' });
    }
    
    const users = await User.find({}).select('-password');
    console.log(`🟢 [ADMIN] ${users.length} utilisateurs récupérés`);
    res.json(users);
  } catch (error) {
    console.error('❌ Erreur récupération utilisateurs:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ MONGODB CONNECTION & FIXES ============
async function fixSellerInfoStructure() {
  try {
    const User = require('./models/User');
    
    const usersWithArray = await User.find({ sellerInfo: { $type: "array" } });
    if (usersWithArray.length > 0) {
      console.log(`🔍 ${usersWithArray.length} utilisateur(s) avec sellerInfo en tableau à corriger`);
      
      for (const user of usersWithArray) {
        const arrayValue = user.sellerInfo;
        const newSellerInfo = {
          storeName: arrayValue[0]?.storeName || "",
          storeDescription: arrayValue[0]?.storeDescription || "",
          isVerified: arrayValue[0]?.isVerified || false,
          totalEarnings: arrayValue[0]?.totalEarnings || 0,
          pendingPayout: arrayValue[0]?.pendingPayout || 0,
          totalSales: arrayValue[0]?.totalSales || 0,
          totalPayouts: arrayValue[0]?.totalPayouts || 0
        };
        
        await User.updateOne(
          { _id: user._id },
          { $set: { sellerInfo: newSellerInfo } }
        );
        console.log(`✅ Utilisateur ${user.email} corrigé (tableau → objet)`);
      }
    }
    
    const usersWithoutInfo = await User.find({ sellerInfo: { $exists: false } });
    if (usersWithoutInfo.length > 0) {
      await User.updateMany(
        { sellerInfo: { $exists: false } },
        { $set: { 
          sellerInfo: {
            storeName: "",
            storeDescription: "",
            isVerified: false,
            totalEarnings: 0,
            pendingPayout: 0,
            totalSales: 0,
            totalPayouts: 0
          }
        }}
      );
      console.log(`✅ ${usersWithoutInfo.length} utilisateur(s) initialisés`);
    }
    
    console.log('✅ Structure sellerInfo vérifiée et corrigée');
  } catch (error) {
    console.error('❌ Erreur lors de la correction sellerInfo:', error.message);
  }
}

async function initCategories() {
  try {
    const Category = require('./models/Category');
    const count = await Category.countDocuments();
    
    if (count === 0) {
      console.log('📦 Création des catégories par défaut...');
      const categories = [
        { name: 'Moteur', slug: 'moteur', description: 'Pièces moteur, kits de distribution, turbos, injecteurs', displayOrder: 1, featured: true, isActive: true },
        { name: 'Freinage', slug: 'freinage', description: 'Plaquettes, disques, étriers, maîtres-cylindres', displayOrder: 2, featured: true, isActive: true },
        { name: 'Suspension', slug: 'suspension', description: 'Amortisseurs, ressorts, triangles, silentblocs', displayOrder: 3, featured: false, isActive: true },
        { name: 'Échappement', slug: 'echappement', description: 'Lignes complètes, silencieux, catalyseurs, FAP', displayOrder: 4, featured: false, isActive: true },
        { name: 'Carrosserie', slug: 'carrosserie', description: 'Pare-chocs, rétroviseurs, optiques, ailes', displayOrder: 5, featured: true, isActive: true },
        { name: 'Électrique', slug: 'electrique', description: 'Alternateurs, démarreurs, batteries, capteurs', displayOrder: 6, featured: false, isActive: true },
        { name: 'Intérieur', slug: 'interieur', description: 'Sièges, volants, tapis, habillages', displayOrder: 7, featured: false, isActive: true },
        { name: 'Lubrifiants', slug: 'lubrifiants', description: 'Huiles moteur, liquide de frein, additifs', displayOrder: 8, featured: false, isActive: true },
        { name: 'Transmission', slug: 'transmission', description: 'Embrayages, boîtes de vitesses, différentiels', displayOrder: 9, featured: false, isActive: true },
        { name: 'Direction', slug: 'direction', description: 'Crémaillères, pompes, biellettes', displayOrder: 10, featured: false, isActive: true },
        { name: 'Refroidissement', slug: 'refroidissement', description: 'Radiateurs, thermostats, pompes à eau', displayOrder: 11, featured: false, isActive: true },
        { name: 'Accessoires', slug: 'accessoires', description: 'Équipements divers, outillage, entretien', displayOrder: 12, featured: false, isActive: true }
      ];
      
      await Category.insertMany(categories);
      console.log(`✅ ${categories.length} catégories créées`);
    } else {
      console.log(`✅ ${count} catégories existantes`);
    }
  } catch (error) {
    console.error('❌ Erreur init catégories:', error.message);
  }
}

async function createDefaultAIConversation() {
  try {
    const Conversation = require('./models/Conversation');
    const User = require('./models/User');
    
    const users = await User.find({ isActive: true });
    console.log(`🔍 ${users.length} utilisateur(s) trouvé(s) pour création conversations IA`);
    
    let createdCount = 0;
    
    for (const user of users) {
      const existingAI = await Conversation.findOne({
        type: 'ai',
        'participants.userId': user._id
      });
      
      if (!existingAI) {
        const aiConversation = new Conversation({
          participants: [{
            userId: user._id,
            role: user.role,
            name: user.name,
            avatar: user.avatar
          }],
          messages: [],
          type: 'ai'
        });
        await aiConversation.save();
        createdCount++;
        console.log(`✅ Conversation IA créée pour ${user.name} (${user.email})`);
      }
    }
    
    console.log(`✅ ${createdCount} conversation(s) IA créée(s)`);
  } catch (error) {
    console.error('❌ Erreur création conversations IA:', error.message);
  }
}

// Dans server.js, ajoutez
const refundStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/refunds';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'refund-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadRefund = multer({ 
  storage: refundStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) return cb(null, true);
    cb(new Error('Seules les images sont autorisées'));
  }
});

app.post('/api/upload/refund-proof', authMiddleware, uploadRefund.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier uploadé' });
    }
    const imageUrl = `/uploads/refunds/${req.file.filename}`;
    res.json({ url: imageUrl });
  } catch (error) {
    console.error('Erreur upload:', error);
    res.status(500).json({ message: error.message });
  }
});

// ============ CONNEXION MONGODB ============
const mongoURI = process.env.MONGO_URI;
console.log('🔗 Connexion à MongoDB...');

mongoose.connect(mongoURI, { dbName: 'velvet_workshop' })
  .then(async () => {
    console.log('✅ Connecté à MongoDB Atlas');
    await fixSellerInfoStructure();
    await initCategories();
    await createDefaultAIConversation();
  })
  .catch(err => console.error('❌ Erreur MongoDB:', err));

// ============ DÉMARRAGE DU SERVEUR ============
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
});


console.log('📋 Routes disponibles:');
console.log('  - /api/conversations');
console.log('  - /api/conversations/sellers');
console.log('  - /api/conversations/start');
console.log('  - /api/conversations/ai/ask');
console.log('  - /api/chat/admin/conversations');
console.log('  - /api/chat/admin/send/:userId');
console.log('  - /api/admin/users');