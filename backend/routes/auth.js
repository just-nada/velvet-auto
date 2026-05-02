const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Configuration multer pour l'upload d'images
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/avatars';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'avatar-' + req.userId + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Seules les images sont autorisées'));
    }
  }
});

// backend/routes/auth.js - Modifiez la route /register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, storeName, storeDescription } = req.body;
    
    // Vérifier si l'utilisateur existe déjà
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Cet email est déjà utilisé' });
    }
    
    // Hasher le mot de passe
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    // Créer l'utilisateur avec le rôle choisi
    const userData = {
      name,
      email,
      password: hashedPassword,
      role: role || 'user',
      isActive: true
    };
    
    // Si c'est un vendeur, ajouter les infos de boutique
    if (role === 'seller') {
      userData.sellerInfo = {
        storeName: storeName || `${name}'s Shop`,
        storeDescription: storeDescription || '',
        isVerified: false,
        totalEarnings: 0,
        pendingPayout: 0,
        totalSales: 0,
        totalPayouts: 0
      };
      // La demande est automatiquement approuvée pour le moment
      // ou vous pouvez mettre en attente pour approbation admin
      userData.sellerRequest = {
        status: 'approved',
        requestedAt: new Date(),
        storeName: storeName || `${name}'s Shop`,
        storeDescription: storeDescription || ''
      };
    }
    
    const user = new User(userData);
    await user.save();
    
    // Générer le token
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    // Retourner l'utilisateur sans le mot de passe
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      sellerInfo: user.sellerInfo
    };
    
    res.status(201).json({
      success: true,
      token,
      user: userResponse
    });
  } catch (error) {
    console.error('Erreur inscription:', error);
    res.status(500).json({ message: error.message });
  }
});

// Connexion
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ 
        message: 'Votre compte a été suspendu par l\'administrateur. Veuillez contacter le support.' 
      });
    }
    
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }
    
    const token = jwt.sign(
      { userId: user._id, role: user.role, name: user.name },
      process.env.JWT_SECRET || 'monsecret123',
      { expiresIn: '7d' }
    );
    
    // RENVOYER TOUTES LES INFORMATIONS COMPLÈTES DE L'UTILISATEUR
    res.json({
      token,
      user: { 
        id: user._id, 
        name: user.name, 
        email: user.email, 
        role: user.role,
        phone: user.phone || '',  // Ajout du téléphone
        avatar: user.avatar || '',  // Ajout de l'avatar
        address: user.address || { street: '', city: '', postalCode: '', country: 'France' }  // Ajout de l'adresse
      }
    });
  } catch (error) {
    console.error('Erreur connexion:', error);
    res.status(500).json({ message: error.message });
  }
});

// Récupérer profil utilisateur
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    // S'assurer que toutes les données sont présentes
    const userData = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone || '',
      avatar: user.avatar || '',
      address: user.address || { street: '', city: '', postalCode: '', country: 'France' },
      createdAt: user.createdAt
    };
    res.json(userData);
  } catch (error) {
    console.error('Erreur récupération profil:', error);
    res.status(500).json({ message: error.message });
  }
});

// Mettre à jour le profil - VERSION FINALE RECOMMANDÉE
// Mettre à jour le profil
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, phone, address } = req.body;

    console.log('📝 Données reçues du frontend :', JSON.stringify({ name, phone, address }, null, 2));

    const updateFields = {};

    if (name != null && name.trim() !== '') {
      updateFields.name = name.trim();
    }

    if (phone != null) {
      updateFields.phone = String(phone).trim();
    }

    if (address && typeof address === 'object') {
      ['name', 'street', 'city', 'postalCode', 'country'].forEach(key => {
        if (address[key] !== undefined) {
          updateFields[`address.${key}`] = address[key] === null ? '' : String(address[key]).trim();
        }
      });
    }

    console.log('🔧 Champs qui vont être mis à jour :', JSON.stringify(updateFields, null, 2));

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({ message: 'Aucune donnée à mettre à jour' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      { $set: updateFields },
      { new: true, runValidators: false }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }

    console.log('✅ Mise à jour réussie dans MongoDB !');
    console.log('📛 Nouveau nom :', updatedUser.name);
    console.log('📞 Nouveau téléphone :', updatedUser.phone);
    console.log('🖼️ Avatar URL:', updatedUser.avatar);
    console.log('📍 Nouvelle adresse :', updatedUser.address);

    // Retourner TOUTES les données mises à jour
    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      avatar: updatedUser.avatar,
      address: updatedUser.address,
      role: updatedUser.role,
      createdAt: updatedUser.createdAt
    });

  } catch (error) {
    console.error('❌ ERREUR lors de la mise à jour du profil:', error);
    res.status(500).json({ message: error.message || 'Erreur serveur' });
  }
});

// Upload avatar
router.put('/avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier uploadé' });
    }
    
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    
    const user = await User.findByIdAndUpdate(
      req.userId,
      { avatar: avatarUrl },
      { new: true }
    ).select('-password');
    
    res.json({ success: true, avatar: avatarUrl, user });
  } catch (error) {
    console.error('Erreur upload avatar:', error);
    res.status(500).json({ message: error.message });
  }
});

// Changer le mot de passe
router.put('/password', authMiddleware, async (req, res) => {
  try {
    const { current, new: newPassword } = req.body;
    
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    // Vérifier le mot de passe actuel
    const isValid = await bcrypt.compare(current, user.password);
    if (!isValid) {
      return res.status(401).json({ message: 'Mot de passe actuel incorrect' });
    }
    
    // Valider le nouveau mot de passe
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Le mot de passe doit contenir au moins 6 caractères' });
    }
    
    // Hasher et sauvegarder le nouveau mot de passe
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    
    // Sauvegarder uniquement le mot de passe, pas les autres champs
    await user.save({ validateBeforeSave: false });
    
    res.json({ message: 'Mot de passe modifié avec succès' });
  } catch (error) {
    console.error('Erreur changement mot de passe:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;