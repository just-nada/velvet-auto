// pages/admin/AdminMyProducts.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminMyProducts() {
  const navigate = useNavigate();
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
  const [stockAdjustment, setStockAdjustment] = useState(0);
  const fileInputRef = useRef(null);
  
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
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchMyProducts();
    fetchCategories();
  }, [navigate]);

  const fetchMyProducts = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/my-products-list');
      setProducts(response.data);
    } catch (error) {
      console.error('Erreur chargement mes produits:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories/all');
      setCategories(response.data);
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
    
    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct._id}`, formData);
      } else {
        await api.post('/products', formData);
      }
      setShowForm(false);
      resetForm();
      fetchMyProducts();
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert('Erreur lors de la sauvegarde');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('⚠️ Supprimer définitivement ce produit ? Cette action est irréversible.')) {
      try {
        await api.delete(`/admin/products/${id}/permanent`);
        await fetchMyProducts();
      } catch (error) {
        console.error('❌ Erreur suppression:', error);
        alert('Erreur lors de la suppression');
      }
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
      await api.put(`/products/${selectedProduct._id}`, { stock: newStock });
      setShowStockModal(false);
      setStockAdjustment(0);
      setSelectedProduct(null);
      fetchMyProducts();
    } catch (error) {
      console.error('Erreur ajustement stock:', error);
      alert('Erreur lors de l\'ajustement du stock');
    }
  };

  const handleDuplicate = async (product) => {
    if (window.confirm(`Dupliquer "${product.name}" ?`)) {
      try {
        const duplicateData = {
          ...product,
          name: `${product.name} (copie)`,
          _id: undefined,
          stock: 0,
          images: product.images || []
        };
        await api.post('/products', duplicateData);
        fetchMyProducts();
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

  const getOrganizedCategories = () => {
    const parents = categories.filter(cat => !cat.parentCategory && cat.isActive !== false);
    const children = categories.filter(cat => cat.parentCategory && cat.isActive !== false);
    return { parents, children };
  };

  const { parents, children } = getOrganizedCategories();

  const filteredProducts = products.filter(product =>
    product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.brand?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalStock = products.reduce((sum, p) => sum + (p.stock || 0), 0);

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Mes Produits</h1>
            <p className="text-sm text-stone-500 mt-1">Gérez vos produits en vente sur la plateforme</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-stone-700 transition"
          >
            <span className="material-symbols-outlined text-sm">add</span>
            Nouveau produit
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Total produits</p>
            <p className="text-2xl font-bold text-primary">{products.length}</p>
          </div>
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Stock total</p>
            <p className="text-2xl font-bold text-blue-600">{totalStock}</p>
          </div>
          <div className="bg-white rounded-lg p-4 shadow-sm border">
            <p className="text-xs text-stone-400">Prix moyen</p>
            <p className="text-2xl font-bold text-amber-600">
              {products.length ? Math.round(products.reduce((sum, p) => sum + p.price, 0) / products.length) : 0}€
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <input
            type="text"
            placeholder="Rechercher par nom ou marque..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full md:w-96 pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
          />
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">search</span>
        </div>

        {/* Products Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-12 bg-stone-50 rounded-xl">
            <span className="material-symbols-outlined text-5xl text-stone-300">store</span>
            <p className="text-stone-400 mt-2">
              {searchTerm ? 'Aucun produit ne correspond à votre recherche' : 'Vous n\'avez pas encore de produits'}
            </p>
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="mt-4 text-primary hover:underline">
                Effacer la recherche
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map(product => (
              <div key={product._id} className="group bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-md transition">
                <div className="relative h-40 bg-stone-100 overflow-hidden">
                  <img 
                    src={product.images?.[0] ? getImageUrl(product.images[0]) : 'https://placehold.co/400x400/eee/ccc?text=No+Image'} 
                    alt={product.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  {product.stock <= 5 && product.stock > 0 && (
                    <span className="absolute top-2 left-2 bg-orange-500 text-white text-xs px-2 py-1 rounded-full">
                      Stock faible ({product.stock})
                    </span>
                  )}
                  {product.stock === 0 && (
                    <span className="absolute top-2 left-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                      Rupture de stock
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h3 className="font-headline text-lg text-primary line-clamp-1">{product.name}</h3>
                  <p className="text-stone-500 text-sm line-clamp-2 mt-1">{product.description || 'Aucune description'}</p>
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-2xl font-bold text-primary">{product.price}€</p>
                    {product.comparePrice && product.comparePrice > product.price && (
                      <p className="text-sm text-stone-400 line-through">{product.comparePrice}€</p>
                    )}
                  </div>
                  {product.brand && (
                    <p className="text-xs text-stone-400 mt-1">Marque: {product.brand}</p>
                  )}
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">Stock:</span>
                      <span className={`font-bold ${product.stock <= 5 ? 'text-orange-600' : product.stock === 0 ? 'text-red-600' : 'text-green-600'}`}>
                        {product.stock || 0}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          setSelectedProduct(product);
                          setStockAdjustment(0);
                          setShowStockModal(true);
                        }}
                        className="p-1.5 bg-green-100 rounded-lg text-green-600 hover:bg-green-200 transition"
                        title="Ajuster le stock"
                      >
                        <span className="material-symbols-outlined text-sm">inventory</span>
                      </button>
                      <button 
                        onClick={() => handleDuplicate(product)}
                        className="p-1.5 bg-purple-100 rounded-lg text-purple-600 hover:bg-purple-200 transition"
                        title="Dupliquer"
                      >
                        <span className="material-symbols-outlined text-sm">content_copy</span>
                      </button>
                      <button 
                        onClick={() => {
                          setEditingProduct(product);
                          setFormData(product);
                          setImageUrls(product.images || []);
                          setShowForm(true);
                        }} 
                        className="p-1.5 bg-blue-100 rounded-lg text-blue-600 hover:bg-blue-200 transition"
                        title="Modifier"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                      <button 
                        onClick={() => handleDelete(product._id)} 
                        className="p-1.5 bg-red-100 rounded-lg text-red-600 hover:bg-red-200 transition"
                        title="Supprimer"
                      >
                        <span className="material-symbols-outlined text-sm">delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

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
                    <label className="block text-xs font-medium text-stone-500 mb-1">Prix (€) *</label>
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
                    <label className="block text-xs font-medium text-stone-500 mb-1">Ancien prix (€)</label>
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
                    <label className="block text-xs font-medium text-stone-500 mb-1">Stock</label>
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

                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Catégorie *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    required
                  >
                    <option value="">Sélectionner une catégorie</option>
                    {parents.map(parent => (
                      <React.Fragment key={parent._id}>
                        <option value={parent._id}>{parent.name}</option>
                        {children
                          .filter(child => {
                            const parentId = child.parentCategory?._id || child.parentCategory;
                            return parentId && parentId.toString() === parent._id.toString();
                          })
                          .map(child => (
                            <option key={child._id} value={child._id} style={{ paddingLeft: '20px' }}>
                              └─ {child.name}
                            </option>
                          ))}
                      </React.Fragment>
                    ))}
                  </select>
                </div>

                {/* Upload d'images */}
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
      </div>
    </AdminLayout>
  );
}