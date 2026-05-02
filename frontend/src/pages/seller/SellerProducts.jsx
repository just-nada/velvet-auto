// pages/seller/SellerProducts.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import SellerLayout from './SellerLayout';
import api from '../../services/api';

export default function SellerProducts() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [imageUrls, setImageUrls] = useState([]);
  const [currentImageInput, setCurrentImageInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showStockModal, setShowStockModal] = useState(false);
  const [stockAdjustment, setStockAdjustment] = useState(1);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const fileInputRef = useRef(null);
  const dropdownRef = useRef(null);
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    comparePrice: '',
    category: '',
    stock: '',
    images: [],
    brand: ''
  });

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  // Fermer le dropdown quand on clique en dehors
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowCategoryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await api.get('/seller/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Erreur chargement produits:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories');
      let categoriesData = [];
      if (Array.isArray(response.data)) {
        categoriesData = response.data;
      } else if (response.data && response.data.categories) {
        categoriesData = response.data.categories;
      } else {
        categoriesData = [];
      }
      
      // Ajouter l'URL complète des images
      const categoriesWithFullImageUrl = categoriesData.map(cat => {
        let fullImageUrl = null;
        if (cat.image) {
          if (cat.image.startsWith('http')) {
            fullImageUrl = cat.image;
          } else if (cat.image.startsWith('/uploads/')) {
            fullImageUrl = `http://localhost:5000${cat.image}`;
          } else {
            fullImageUrl = `http://localhost:5000/uploads/categories/${cat.image}`;
          }
        }
        return { ...cat, fullImageUrl };
      });
      
      setCategories(categoriesWithFullImageUrl);
    } catch (error) {
      console.error('Erreur chargement catégories:', error);
    }
  };

  const handleImageUpload = async (file) => {
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      alert('Veuillez sélectionner une image');
      return;
    }
    
    if (file.size > 2 * 1024 * 1024) {
      alert('L\'image ne doit pas dépasser 2MB');
      return;
    }
    
    setUploading(true);
    const uploadFormData = new FormData();
    uploadFormData.append('image', file);
    
    try {
      const response = await api.post('/upload/product-image', uploadFormData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const newUrls = [...imageUrls, response.data.url];
      setImageUrls(newUrls);
      setFormData({ ...formData, images: newUrls });
    } catch (error) {
      console.error('Erreur upload:', error);
      alert('Erreur lors de l\'upload de l\'image');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleImageUpload(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) handleImageUpload(file);
  };

  const addImageUrl = () => {
    if (currentImageInput && currentImageInput.trim()) {
      const newUrls = [...imageUrls, currentImageInput.trim()];
      setImageUrls(newUrls);
      setFormData({ ...formData, images: newUrls });
      setCurrentImageInput('');
    }
  };

  const removeImage = (index) => {
    const newUrls = imageUrls.filter((_, i) => i !== index);
    setImageUrls(newUrls);
    setFormData({ ...formData, images: newUrls });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      alert('Le nom du produit est requis');
      return;
    }
    
    if (!formData.price || parseFloat(formData.price) <= 0) {
      alert('Le prix doit être valide');
      return;
    }
    
    if (!formData.category) {
      alert('Veuillez sélectionner une catégorie');
      return;
    }
    
    try {
      if (editingProduct) {
        await api.put(`/seller/products/${editingProduct._id}`, formData);
        alert('Produit modifié avec succès !');
      } else {
        await api.post('/seller/products', formData);
        alert('Produit créé avec succès !');
      }
      setShowForm(false);
      resetForm();
      fetchProducts();
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert(error.response?.data?.message || 'Erreur lors de la sauvegarde');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('⚠️ Supprimer définitivement ce produit ? Cette action est irréversible.')) {
      try {
        await api.delete(`/seller/products/${id}`);
        await fetchProducts();
        alert('Produit supprimé avec succès');
      } catch (error) {
        console.error('Erreur suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  };

  const handleToggleActive = async (id, currentIsActive) => {
    try {
      const newIsActive = !currentIsActive;
      console.log('🟢 Changement statut:', { id, currentIsActive, newIsActive });
      
      const response = await api.put(`/seller/products/${id}`, { isActive: newIsActive });
      console.log('🟢 Réponse API:', response.data);
      
      await fetchProducts();
      alert(`Produit ${newIsActive ? 'activé' : 'désactivé'} avec succès`);
    } catch (error) {
      console.error('🔴 Erreur changement statut:', error);
      console.error('🔴 Détails erreur:', error.response?.data);
      alert(error.response?.data?.message || 'Erreur lors du changement de statut');
    }
  };

  const handleAdjustStock = async () => {
    if (!selectedProduct) return;
    
    const newStock = (selectedProduct.stock || 0) + stockAdjustment;
    if (newStock < 0) {
      alert('Le stock ne peut pas être négatif');
      return;
    }
    
    try {
      await api.put(`/seller/products/${selectedProduct._id}/stock`, { stock: newStock });
      setShowStockModal(false);
      setStockAdjustment(1);
      setSelectedProduct(null);
      fetchProducts();
      alert('Stock mis à jour avec succès');
    } catch (error) {
      console.error('Erreur ajustement stock:', error);
      alert('Erreur lors de l\'ajustement du stock');
    }
  };

  const handleDuplicate = async (product) => {
    if (window.confirm(`Dupliquer "${product.name}" ?`)) {
      try {
        const duplicateData = {
          name: `${product.name} (copie)`,
          description: product.description,
          price: product.price,
          comparePrice: product.comparePrice,
          category: product.category,
          stock: 0,
          images: product.images || [],
          brand: product.brand
        };
        await api.post('/seller/products', duplicateData);
        fetchProducts();
        alert('Produit dupliqué avec succès');
      } catch (error) {
        console.error('Erreur duplication:', error);
        alert('Erreur lors de la duplication');
      }
    }
  };

  const resetForm = () => {
    setEditingProduct(null);
    setImageUrls([]);
    setCurrentImageInput('');
    setFormData({
      name: '',
      description: '',
      price: '',
      comparePrice: '',
      category: '',
      stock: '',
      images: [],
      brand: ''
    });
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
  };

  // Organiser les catégories
  const getOrganizedCategories = () => {
    const activeCategories = categories.filter(cat => cat.isActive !== false);
    const parents = activeCategories.filter(cat => !cat.parentCategory);
    const children = activeCategories.filter(cat => cat.parentCategory);
    return { parents, children };
  };

  const { parents, children } = getOrganizedCategories();

  const filteredProducts = products.filter(product =>
    product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.brand?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalStock = products.reduce((sum, p) => sum + (p.stock || 0), 0);
  const lowStockProducts = products.filter(p => p.stock <= 5 && p.stock > 0);
  const outOfStockProducts = products.filter(p => p.stock === 0);

  // Obtenir la catégorie sélectionnée
  const selectedCategory = categories.find(c => c._id === formData.category);

  if (loading) {
    return (
      <SellerLayout>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout>
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Mes Produits</h1>
            <p className="text-sm text-stone-500 mt-1">Gérez votre catalogue et vos stocks</p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="bg-primary text-white px-5 py-2.5 rounded-xl flex items-center gap-2 hover:bg-stone-700 transition shadow-sm"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            Nouveau produit
          </button>
        </div>

        {/* Alertes stock */}
        {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
          <div className="mb-6 space-y-3">
            {outOfStockProducts.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-red-500">warning</span>
                  <p className="text-red-700 font-medium">
                    {outOfStockProducts.length} produit(s) en rupture de stock
                  </p>
                </div>
              </div>
            )}
            {lowStockProducts.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-yellow-600">info</span>
                  <p className="text-yellow-700 font-medium">
                    {lowStockProducts.length} produit(s) avec stock faible (≤5 unités)
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Total produits</p>
            <p className="text-2xl font-bold text-primary">{products.length}</p>
          </div>
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Stock total</p>
            <p className="text-2xl font-bold text-blue-600">{totalStock}</p>
          </div>
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Valeur du stock</p>
            <p className="text-2xl font-bold text-amber-600">
              {Math.round(products.reduce((sum, p) => sum + ((p.stock || 0) * p.price), 0)).toLocaleString()} DA
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <input
            type="text"
            placeholder="Rechercher un produit..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full md:w-80 pl-10 pr-4 py-2.5 border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/40 outline-none"
          />
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">search</span>
        </div>

        {/* Products Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-stone-50 rounded-2xl">
            <span className="material-symbols-outlined text-6xl text-stone-300">inventory_2</span>
            <p className="text-stone-400 mt-3">
              {searchTerm ? 'Aucun produit trouvé' : 'Commencez par ajouter votre premier produit'}
            </p>
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="mt-4 text-primary hover:underline">
                Effacer la recherche
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map(product => {
              const category = categories.find(c => c._id === (typeof product.category === 'object' ? product.category?._id : product.category));
              const categoryImage = category?.fullImageUrl;
              
              return (
                <div key={product._id} className="group bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                  {/* Image */}
                  <div className="relative h-48 bg-gradient-to-br from-stone-100 to-stone-50 overflow-hidden">
                    <img 
                      src={product.images?.[0] ? getImageUrl(product.images[0]) : 'https://placehold.co/400x300/eee/ccc?text=No+Image'} 
                      alt={product.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    
                    {/* Badges de stock (gauche) */}
                    <div className="absolute top-3 left-3 flex gap-2">
                      {product.stock <= 5 && product.stock > 0 && (
                        <span className="bg-orange-500 text-white text-xs px-2 py-1 rounded-full shadow-md">
                          Stock faible
                        </span>
                      )}
                      {product.stock === 0 && (
                        <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full shadow-md">
                          Rupture
                        </span>
                      )}
                    </div>
                  </div>
                  
                  {/* Infos produit */}
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-headline text-lg text-primary line-clamp-1 flex-1">{product.name}</h3>
                      {categoryImage && (
                        <img 
                          src={categoryImage} 
                          alt={category?.name} 
                          className="w-6 h-6 rounded-full object-cover border border-primary/20"
                          title={category?.name}
                        />
                      )}
                    </div>
                    
                    <p className="text-stone-500 text-sm line-clamp-2 mt-2 min-h-[40px]">
                      {product.description || 'Aucune description'}
                    </p>
                    
                    {/* Prix */}
                    <div className="mt-3 flex items-baseline gap-2">
                      <p className="text-2xl font-bold text-primary">{product.price.toLocaleString()} DA</p>
                      {product.comparePrice && product.comparePrice > product.price && (
                        <p className="text-sm text-stone-400 line-through">{product.comparePrice.toLocaleString()} DA</p>
                      )}
                    </div>
                    
                    {product.brand && (
                      <div className="mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs text-stone-400">brand_awareness</span>
                        <span className="text-xs text-stone-500">{product.brand}</span>
                      </div>
                    )}
                    
                    {/* Stock et catégorie */}
                    <div className="mt-4 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm text-stone-400">inventory</span>
                        <span className={`font-medium ${product.stock <= 5 ? 'text-orange-600' : 'text-green-600'}`}>
                          {product.stock || 0}
                        </span>
                      </div>
                      {category && !categoryImage && (
                        <div className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-xs text-stone-400">folder</span>
                          <span className="text-xs text-stone-500">{category.name}</span>
                        </div>
                      )}
                    </div>
                    
                    {/* Actions */}
                    <div className="mt-4 pt-3 border-t border-stone-100 flex gap-2">
                      <button 
                        onClick={() => {
                          setSelectedProduct(product);
                          setStockAdjustment(1);
                          setShowStockModal(true);
                        }}
                        className="flex-1 py-2 bg-green-50 text-green-600 rounded-xl text-sm font-medium hover:bg-green-100 transition flex items-center justify-center gap-1"
                        title="Ajuster le stock"
                      >
                        <span className="material-symbols-outlined text-sm">inventory</span>
                      </button>
                      <button 
                        onClick={() => handleDuplicate(product)}
                        className="flex-1 py-2 bg-purple-50 text-purple-600 rounded-xl text-sm font-medium hover:bg-purple-100 transition flex items-center justify-center gap-1"
                        title="Dupliquer"
                      >
                        <span className="material-symbols-outlined text-sm">content_copy</span>
                      </button>
                      <button 
                        onClick={() => {
                          setEditingProduct(product);
                          setFormData({
                            name: product.name,
                            description: product.description || '',
                            price: product.price,
                            comparePrice: product.comparePrice || '',
                            category: typeof product.category === 'object' ? product.category?._id : product.category,
                            stock: product.stock || '',
                            images: product.images || [],
                            brand: product.brand || ''
                          });
                          setImageUrls(product.images || []);
                          setShowForm(true);
                        }} 
                        className="flex-1 py-2 bg-blue-50 text-blue-600 rounded-xl text-sm font-medium hover:bg-blue-100 transition flex items-center justify-center gap-1"
                        title="Modifier"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                      <button 
                        onClick={() => handleDelete(product._id)} 
                        className="flex-1 py-2 bg-red-50 text-red-600 rounded-xl text-sm font-medium hover:bg-red-100 transition flex items-center justify-center gap-1"
                        title="Supprimer"
                      >
                        <span className="material-symbols-outlined text-sm">delete</span>
                      </button>
                    </div>
                    
                    {/* Action pour activer/désactiver */}
                    <button 
                      onClick={() => handleToggleActive(product._id, product.isActive)}
                      className={`w-full mt-2 py-1.5 rounded-lg text-xs font-medium transition flex items-center justify-center gap-1 ${
                        product.isActive === true
                          ? 'bg-amber-50 text-amber-600 hover:bg-amber-100' 
                          : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm">
                        {product.isActive === true ? 'visibility_off' : 'visibility'}
                      </span>
                      <span>{product.isActive === true ? 'Désactiver' : 'Activer'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Ajustement Stock */}
      {showStockModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowStockModal(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-headline text-xl text-primary">Ajuster le stock</h2>
              <button onClick={() => setShowStockModal(false)} className="text-stone-400">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-stone-500">Produit</p>
                <p className="font-medium">{selectedProduct.name}</p>
              </div>
              <div>
                <p className="text-sm text-stone-500">Stock actuel</p>
                <p className="text-2xl font-bold text-primary">{selectedProduct.stock || 0}</p>
              </div>
              <div>
                <label className="block text-sm text-stone-500 mb-1">Ajustement</label>
                <div className="flex gap-3">
                  <button
                    onClick={() => setStockAdjustment(stockAdjustment - 1)}
                    className="w-10 h-10 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50"
                  >
                    -1
                  </button>
                  <button
                    onClick={() => setStockAdjustment(stockAdjustment - 5)}
                    className="w-10 h-10 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50"
                  >
                    -5
                  </button>
                  <input
                    type="number"
                    value={stockAdjustment}
                    onChange={(e) => setStockAdjustment(parseInt(e.target.value) || 0)}
                    className="flex-1 text-center border border-stone-200 rounded-lg p-2 focus:ring-2 focus:ring-primary/40 outline-none"
                  />
                  <button
                    onClick={() => setStockAdjustment(stockAdjustment + 5)}
                    className="w-10 h-10 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50"
                  >
                    +5
                  </button>
                  <button
                    onClick={() => setStockAdjustment(stockAdjustment + 1)}
                    className="w-10 h-10 rounded-lg border border-stone-200 flex items-center justify-center hover:bg-stone-50"
                  >
                    +1
                  </button>
                </div>
              </div>
              <div className="p-3 bg-stone-50 rounded-lg">
                <p className="text-sm text-stone-500">Nouveau stock</p>
                <p className="text-xl font-bold text-primary">{(selectedProduct.stock || 0) + stockAdjustment}</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleAdjustStock}
                  className="flex-1 bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-stone-700 transition"
                >
                  Appliquer
                </button>
                <button
                  onClick={() => setShowStockModal(false)}
                  className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Formulaire Produit */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-5 border-b sticky top-0 bg-white">
              <h2 className="font-headline text-xl text-primary">
                {editingProduct ? 'Modifier le produit' : 'Nouveau produit'}
              </h2>
              <button onClick={() => setShowForm(false)} className="text-stone-400 hover:text-stone-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">Nom du produit *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition"
                  required
                  placeholder="Ex: Kit de distribution"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="4"
                  className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none resize-none"
                  placeholder="Description détaillée du produit..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Prix (DA) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    required
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Ancien prix (DA)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.comparePrice}
                    onChange={(e) => setFormData({ ...formData, comparePrice: e.target.value })}
                    className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Stock initial</label>
                  <input
                    type="number"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    placeholder="Quantité disponible"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Marque (optionnel)</label>
                  <input
                    type="text"
                    value={formData.brand}
                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                    className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    placeholder="Ex: Bosch, Valeo, Brembo..."
                  />
                </div>
              </div>

              {/* Sélection de catégorie avec dropdown personnalisé */}
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">Catégorie *</label>
                <div ref={dropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                    className="w-full flex items-center justify-between gap-2 p-3 border border-stone-200 rounded-xl bg-white focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                  >
                    <div className="flex items-center gap-2">
                      {selectedCategory?.fullImageUrl ? (
                        <img 
                          src={selectedCategory.fullImageUrl} 
                          alt={selectedCategory.name} 
                          className="w-6 h-6 rounded-full object-cover"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-stone-400">folder</span>
                      )}
                      <span className={selectedCategory ? "text-stone-700" : "text-stone-400"}>
                        {selectedCategory?.name || "Sélectionner une catégorie"}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-stone-400">expand_more</span>
                  </button>
                  
                  {showCategoryDropdown && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-stone-200 rounded-xl shadow-lg max-h-80 overflow-y-auto">
                      {parents.map(parent => (
                        <div key={parent._id}>
                          <div
                            className="px-3 py-2 hover:bg-stone-50 cursor-pointer flex items-center gap-2 font-medium border-b border-stone-100"
                            onClick={() => {
                              setFormData({ ...formData, category: parent._id });
                              setShowCategoryDropdown(false);
                            }}
                          >
                            {parent.fullImageUrl ? (
                              <img src={parent.fullImageUrl} alt={parent.name} className="w-5 h-5 rounded-full object-cover" />
                            ) : (
                              <span className="material-symbols-outlined text-sm text-stone-400">folder</span>
                            )}
                            <span>{parent.name}</span>
                          </div>
                          {children
                            .filter(child => {
                              const parentId = child.parentCategory?._id || child.parentCategory;
                              return parentId && parentId.toString() === parent._id.toString();
                            })
                            .map(child => (
                              <div
                                key={child._id}
                                className="px-3 py-2 pl-8 hover:bg-stone-50 cursor-pointer flex items-center gap-2"
                                onClick={() => {
                                  setFormData({ ...formData, category: child._id });
                                  setShowCategoryDropdown(false);
                                }}
                              >
                                {child.fullImageUrl ? (
                                  <img src={child.fullImageUrl} alt={child.name} className="w-5 h-5 rounded-full object-cover" />
                                ) : (
                                  <span className="material-symbols-outlined text-sm text-stone-400">subdirectory_arrow_right</span>
                                )}
                                <span>{child.name}</span>
                              </div>
                            ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Upload d'images avec Drag & Drop */}
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-2">Images du produit</label>
                
                {imageUrls.length > 0 && (
                  <div className="flex flex-wrap gap-3 mb-3">
                    {imageUrls.map((url, index) => (
                      <div key={index} className="relative w-20 h-20 rounded-lg border border-stone-200 overflow-hidden group">
                        <img 
                          src={getImageUrl(url)} 
                          alt={`Aperçu ${index + 1}`} 
                          className="w-full h-full object-cover"
                          onError={(e) => { e.target.src = 'https://placehold.co/400x400/eee/ccc?text=No+Image'; }}
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition"
                        >
                          <span className="material-symbols-outlined text-xs">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-stone-300 rounded-xl p-6 text-center cursor-pointer hover:border-primary transition bg-stone-50"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept="image/*"
                    className="hidden"
                  />
                  <span className="material-symbols-outlined text-3xl text-stone-400">
                    {uploading ? 'hourglass_empty' : 'cloud_upload'}
                  </span>
                  <p className="text-sm text-stone-500 mt-1">
                    {uploading ? 'Upload en cours...' : 'Cliquez ou glissez une image'}
                  </p>
                  <p className="text-xs text-stone-400 mt-1">PNG, JPG, GIF max 2MB</p>
                </div>
                
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={currentImageInput}
                    onChange={(e) => setCurrentImageInput(e.target.value)}
                    placeholder="https://exemple.com/image.jpg"
                    className="flex-1 border border-stone-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={addImageUrl}
                    className="px-4 py-2 bg-stone-100 text-stone-700 rounded-xl hover:bg-stone-200 transition"
                  >
                    Ajouter
                  </button>
                </div>
              </div>

              <button 
                type="submit" 
                disabled={uploading}
                className="w-full bg-primary text-white py-3 rounded-xl font-semibold hover:bg-stone-700 transition disabled:opacity-50 mt-4"
              >
                {uploading ? 'Upload en cours...' : (editingProduct ? 'Mettre à jour' : 'Créer le produit')}
              </button>
            </form>
          </div>
        </div>
      )}
    </SellerLayout>
  );
}