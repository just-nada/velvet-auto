const express = require('express');
const router = express.Router();
const Category = require('../models/Category');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

// GET - Toutes les catégories (public)
router.get('/', async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .populate('parentCategory', 'name slug');
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET - Toutes les catégories avec leurs sous-catégories (pour vendeurs et clients)
router.get('/all-active', async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .populate('parentCategory', 'name slug');
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


// GET - Toutes les catégories (admin)
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    const categories = await Category.find()
      .sort({ displayOrder: 1, name: 1 })
      .populate('parentCategory', 'name');
    
    res.json(categories);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

// POST - Créer une catégorie (CORRIGÉ)
router.post('/', authMiddleware, async (req, res) => {
  console.log('📝 [POST] Création catégorie - Body:', req.body);
  console.log('📝 [POST] Utilisateur:', req.userId, req.userRole);
  
  try {
    // Vérifier que l'utilisateur existe
    const user = await User.findById(req.userId);
    if (!user) {
      console.log('❌ Utilisateur non trouvé');
      return res.status(401).json({ message: 'Utilisateur non trouvé' });
    }
    
    if (user.role !== 'admin') {
      console.log('❌ Pas admin');
      return res.status(403).json({ message: 'Accès refusé - Admin requis' });
    }

    const { name, description, image, parentCategory, featured, isActive } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({ message: 'Le nom de la catégorie est requis' });
    }
    
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const existingCategory = await Category.findOne({ slug });
    if (existingCategory) {
      return res.status(400).json({ message: 'Cette catégorie existe déjà' });
    }

    const category = new Category({
      name: name.trim(),
      slug,
      description: description || '',
      image: image || '',
      parentCategory: parentCategory || null,
      displayOrder: 0,
      featured: featured || false,
      isActive: isActive !== undefined ? isActive : true
    });

    await category.save();
    console.log('✅ Catégorie créée:', category.name);
    res.status(201).json(category);
  } catch (error) {
    console.error('❌ Erreur POST catégorie:', error);
    res.status(500).json({ message: error.message });
  }
});

// PUT - Modifier une catégorie
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    const { name, description, image, featured, isActive } = req.body;
    
    const updateData = {
      name: name?.trim(),
      description: description || '',
      image: image || '',
      featured: featured || false,
      isActive: isActive !== undefined ? isActive : true,
      updatedAt: Date.now()
    };

    if (name && name !== req.body.originalName) {
      updateData.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }

    const category = await Category.findByIdAndUpdate(req.params.id, updateData, { new: true });
    
    if (!category) {
      return res.status(404).json({ message: 'Catégorie non trouvée' });
    }
    
    res.json(category);
  } catch (error) {
    console.error('Erreur PUT:', error);
    res.status(500).json({ message: error.message });
  }
});

// DELETE - Supprimer une catégorie
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    const category = await Category.findByIdAndDelete(req.params.id);
    
    if (!category) {
      return res.status(404).json({ message: 'Catégorie non trouvée' });
    }
    
    res.json({ message: 'Catégorie supprimée' });
  } catch (error) {
    console.error('Erreur DELETE:', error);
    res.status(500).json({ message: error.message });
  }
});

// GET - Récupérer toutes les catégories (pour vendeurs et clients) - version alternative
router.get('/public', async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .populate('parentCategory', 'name');
    
    res.json(categories);
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;