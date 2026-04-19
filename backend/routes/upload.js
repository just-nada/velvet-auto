// routes/upload.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken } = require('../middleware/auth');

// Configuration multer pour les produits
const productStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/products';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

// Configuration multer pour les catégories
const categoryStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/categories';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

// Configuration multer pour les avatars
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/avatars';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const productUpload = multer({ storage: productStorage, limits: { fileSize: 5 * 1024 * 1024 } });
const categoryUpload = multer({ storage: categoryStorage, limits: { fileSize: 2 * 1024 * 1024 } });
const avatarUpload = multer({ storage: avatarStorage, limits: { fileSize: 5 * 1024 * 1024 } });

// Upload image produit
router.post('/product-image', authenticateToken, productUpload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Aucun fichier uploadé' });
  }
  res.json({ url: `/uploads/products/${req.file.filename}` });
});

// Upload image catégorie
router.post('/category-image', authenticateToken, categoryUpload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Aucun fichier uploadé' });
  }
  res.json({ url: `/uploads/categories/${req.file.filename}` });
});

// Upload avatar
router.post('/avatar', authenticateToken, avatarUpload.single('avatar'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Aucun fichier uploadé' });
  }
  res.json({ url: `/uploads/avatars/${req.file.filename}` });
});

// backend/routes/upload.js
router.post('/message-image', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier' });
    }
    const imageUrl = `/uploads/messages/${req.file.filename}`;
    res.json({ url: imageUrl });
  } catch (error) {
    console.error('Erreur upload:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;