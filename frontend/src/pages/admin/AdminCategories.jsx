import { useState, useEffect, useRef } from 'react';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [parentFilter, setParentFilter] = useState('all');
  const [expandedParents, setExpandedParents] = useState({});
  const fileInputRef = useRef(null);
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    image: '',
    parentCategory: '',
    featured: false,
    isActive: true
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await api.get('/categories/all');
      setCategories(response.data);
      
      const initialExpandState = {};
      response.data.forEach(cat => {
        if (!cat.parentCategory) {
          initialExpandState[cat._id] = true;
        }
      });
      setExpandedParents(initialExpandState);
    } catch (error) {
      console.error('Erreur chargement catégories:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleParent = (parentId) => {
    setExpandedParents(prev => ({
      ...prev,
      [parentId]: !prev[parentId]
    }));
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
      const response = await api.post('/upload/category-image', uploadFormData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFormData({ ...formData, image: response.data.url });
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      alert('Le nom de la catégorie est requis');
      return;
    }
    
    try {
      if (editingCategory) {
        await api.put(`/categories/${editingCategory._id}`, formData);
      } else {
        await api.post('/categories', formData);
      }
      await fetchCategories();
      setShowModal(false);
      resetForm();
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert(error.response?.data?.message || 'Erreur lors de la sauvegarde');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('⚠️ Supprimer cette catégorie ?')) {
      try {
        await api.delete(`/categories/${id}`);
        await fetchCategories();
      } catch (error) {
        console.error('Erreur suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  };

  const handleEdit = (category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || '',
      image: category.image || '',
      parentCategory: category.parentCategory?._id || '',
      featured: category.featured || false,
      isActive: category.isActive !== false
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setEditingCategory(null);
    setFormData({
      name: '',
      description: '',
      image: '',
      parentCategory: '',
      featured: false,
      isActive: true
    });
  };

  const getImageUrl = (imagePath) => {
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/categories/${imagePath}`;
  };

  const getOrganizedCategories = () => {
    if (!searchTerm && parentFilter === 'all') {
      const parents = categories.filter(cat => !cat.parentCategory);
      const children = categories.filter(cat => cat.parentCategory);
      return { parents, children };
    }

    const term = searchTerm.toLowerCase();
    const matchingParentIds = new Set();
    const matchingChildIds = new Set();
    
    categories.forEach(cat => {
      const matches = !searchTerm || cat.name.toLowerCase().includes(term);
      
      if (matches) {
        if (!cat.parentCategory) {
          matchingParentIds.add(cat._id);
        } else {
          matchingChildIds.add(cat._id);
          if (cat.parentCategory?._id) {
            matchingParentIds.add(cat.parentCategory._id);
          } else if (typeof cat.parentCategory === 'string') {
            matchingParentIds.add(cat.parentCategory);
          }
        }
      }
    });

    let finalParentIds = matchingParentIds;
    let finalChildIds = matchingChildIds;
    
    if (parentFilter === 'none') {
      finalParentIds = new Set([...matchingParentIds].filter(id => {
        const cat = categories.find(c => c._id === id);
        return cat && !cat.parentCategory;
      }));
      finalChildIds = new Set();
    } else if (parentFilter !== 'all') {
      finalParentIds = new Set([parentFilter]);
      finalChildIds = new Set([...matchingChildIds].filter(id => {
        const child = categories.find(c => c._id === id);
        return child && (child.parentCategory?._id === parentFilter || child.parentCategory === parentFilter);
      }));
    }

    const parents = categories.filter(cat => 
      !cat.parentCategory && finalParentIds.has(cat._id)
    );
    
    const children = categories.filter(cat => 
      cat.parentCategory && finalChildIds.has(cat._id)
    );

    return { parents, children };
  };

  const { parents, children } = getOrganizedCategories();
  const totalResults = parents.length + children.length;

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Catégories</h1>
            <p className="text-sm text-stone-400 mt-1">Organisez votre catalogue</p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-primary text-white px-5 py-2.5 rounded-xl flex items-center gap-2 hover:bg-stone-700 transition shadow-sm"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            Nouvelle catégorie
          </button>
        </div>

        {/* Barre de recherche */}
        <div className="mb-6">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <span className="material-symbols-outlined text-stone-400 text-xl">search</span>
            </div>
            <input
              type="text"
              placeholder="Rechercher une catégorie par nom..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-12 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-stone-400 hover:text-stone-600"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            )}
          </div>
          
          {searchTerm && (
            <div className="mt-2 text-sm text-stone-500">
              {totalResults} résultat(s) trouvé(s)
            </div>
          )}
          
          <div className="flex flex-wrap gap-2 mt-4">
            <button
              onClick={() => {
                setParentFilter('all');
                setSearchTerm('');
              }}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                parentFilter === 'all' && !searchTerm
                  ? 'bg-primary text-white shadow-md' 
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Toutes
            </button>
            <button
              onClick={() => setParentFilter('none')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                parentFilter === 'none' 
                  ? 'bg-primary text-white shadow-md' 
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Principales
            </button>
            {categories.filter(cat => !cat.parentCategory).map(cat => (
              <button
                key={cat._id}
                onClick={() => setParentFilter(cat._id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                  parentFilter === cat._id 
                    ? 'bg-primary text-white shadow-md' 
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Liste des catégories */}
        {totalResults > 0 ? (
          <div className="space-y-3">
            {parents.map(parent => {
              const parentChildren = children.filter(c => {
                const catParent = c.parentCategory?._id || c.parentCategory;
                return catParent && (catParent.toString() === parent._id.toString());
              });
              const isExpanded = expandedParents[parent._id] !== false;
              
              return (
                <div key={parent._id} className="bg-white rounded-xl border border-stone-100 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                  <div 
                    className="flex items-center justify-between p-4 hover:bg-stone-50/50 transition cursor-pointer"
                    onClick={() => toggleParent(parent._id)}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 overflow-hidden flex-shrink-0">
                        {getImageUrl(parent.image) ? (
                          <img src={getImageUrl(parent.image)} alt={parent.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <span className="material-symbols-outlined text-xl text-primary/40">folder</span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-medium text-primary truncate">{parent.name}</h3>
                          {parent.featured && (
                            <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <span className="material-symbols-outlined text-xs">star</span>
                              Une
                            </span>
                          )}
                          {!parent.isActive && (
                            <span className="text-[10px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Inactive</span>
                          )}
                        </div>
                        <p className="text-xs text-stone-400 truncate">{parent.description || '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(parent);
                        }}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-blue-600 hover:bg-blue-50 transition"
                        title="Modifier"
                      >
                        <span className="material-symbols-outlined text-lg">edit</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(parent._id);
                        }}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Supprimer"
                      >
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                      {parentChildren.length > 0 && (
                        <span className={`material-symbols-outlined text-stone-400 transition-transform duration-200 ml-1 ${isExpanded ? 'rotate-180' : ''}`}>
                          expand_more
                        </span>
                      )}
                    </div>
                  </div>
                  
                  {isExpanded && parentChildren.length > 0 && (
                    <div className="border-t border-stone-100 bg-stone-50/30">
                      <div className="p-3 pl-14">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                          {parentChildren.map(child => (
                            <div key={child._id} className="bg-white rounded-lg border border-stone-100 p-3 hover:shadow-sm transition group">
                              <div className="flex items-start justify-between">
                                <div className="flex items-start gap-2">
                                  <div className="w-8 h-8 rounded-lg bg-stone-100 overflow-hidden flex-shrink-0">
                                    {getImageUrl(child.image) ? (
                                      <img src={getImageUrl(child.image)} alt={child.name} className="w-full h-full object-cover" />
                                    ) : (
                                      <div className="flex items-center justify-center h-full">
                                        <span className="material-symbols-outlined text-sm text-stone-400">subdirectory_arrow_right</span>
                                      </div>
                                    )}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1">
                                      <span className="text-sm font-medium text-primary">{child.name}</span>
                                      {child.featured && (
                                        <span className="material-symbols-outlined text-xs text-amber-500">star</span>
                                      )}
                                    </div>
                                    <p className="text-xs text-stone-400 line-clamp-1">{child.description || '—'}</p>
                                    {!child.isActive && (
                                      <span className="text-[9px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full inline-block mt-1">Inactif</span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => handleEdit(child)}
                                    className="p-1 rounded text-stone-400 hover:text-blue-600"
                                  >
                                    <span className="material-symbols-outlined text-sm">edit</span>
                                  </button>
                                  <button
                                    onClick={() => handleDelete(child._id)}
                                    className="p-1 rounded text-stone-400 hover:text-red-600"
                                  >
                                    <span className="material-symbols-outlined text-sm">delete</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 bg-stone-50 rounded-xl">
            <span className="material-symbols-outlined text-6xl text-stone-300">category</span>
            <p className="text-stone-400 mt-3">
              {searchTerm || parentFilter !== 'all' 
                ? `Aucune catégorie ne correspond à "${searchTerm || 'votre recherche'}"`
                : 'Aucune catégorie pour le moment'}
            </p>
            {(searchTerm || parentFilter !== 'all') && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setParentFilter('all');
                }}
                className="mt-4 text-primary hover:underline text-sm flex items-center gap-1 mx-auto"
              >
                <span className="material-symbols-outlined text-sm">refresh</span>
                Réinitialiser les filtres
              </button>
            )}
          </div>
        )}

        {/* Modal Catégorie */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowModal(false)}>
            <div className="bg-white rounded-2xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center p-5 border-b sticky top-0 bg-white">
                <h2 className="font-headline text-xl text-primary">
                  {editingCategory ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
                </h2>
                <button onClick={() => setShowModal(false)} className="text-stone-400 hover:text-stone-600">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Nom *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows="3"
                    className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-2">Image</label>
                  {formData.image && (
                    <div className="relative mb-3">
                      <img src={getImageUrl(formData.image)} alt="Aperçu" className="w-full h-32 object-cover rounded-xl border" />
                      <button type="button" onClick={() => setFormData({ ...formData, image: '' })} className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1">
                        <span className="material-symbols-outlined text-sm">close</span>
                      </button>
                    </div>
                  )}
                  <div onDrop={handleDrop} onDragOver={handleDragOver} onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-stone-300 rounded-xl p-6 text-center cursor-pointer hover:border-primary transition bg-stone-50">
                    <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*" className="hidden" />
                    <span className="material-symbols-outlined text-3xl text-stone-400">{uploading ? 'hourglass_empty' : 'cloud_upload'}</span>
                    <p className="text-sm text-stone-500 mt-1">{uploading ? 'Upload en cours...' : 'Cliquez ou glissez une image'}</p>
                    <p className="text-xs text-stone-400 mt-1">PNG, JPG, GIF max 2MB</p>
                  </div>
                  <div className="mt-3">
                    <label className="block text-xs text-stone-400 mb-1">Ou URL externe</label>
                    <input type="text" value={formData.image} onChange={(e) => setFormData({ ...formData, image: e.target.value })} placeholder="https://exemple.com/image.jpg" className="w-full border border-stone-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">Catégorie parente</label>
                  <select value={formData.parentCategory} onChange={(e) => setFormData({ ...formData, parentCategory: e.target.value })} disabled={!!editingCategory} className="w-full border border-stone-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/30 outline-none">
                    <option value="">Aucune (catégorie principale)</option>
                    {categories.filter(c => c._id !== editingCategory?._id && !c.parentCategory).map(cat => (
                      <option key={cat._id} value={cat._id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-3">
                  <input type="checkbox" id="featured" checked={formData.featured} onChange={(e) => setFormData({ ...formData, featured: e.target.checked })} className="rounded border-stone-300 text-primary focus:ring-primary w-4 h-4" />
                  <label htmlFor="featured" className="text-sm cursor-pointer">⭐ Mettre en avant (À la une)</label>
                </div>
                <div className="flex items-center gap-3">
                  <input type="checkbox" id="isActive" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} className="rounded border-stone-300 text-primary focus:ring-primary w-4 h-4" />
                  <label htmlFor="isActive" className="text-sm cursor-pointer">Catégorie active</label>
                </div>
                <button type="submit" disabled={uploading} className="w-full bg-primary text-white py-3 rounded-xl font-semibold hover:bg-stone-700 transition">
                  {editingCategory ? 'Mettre à jour' : 'Créer'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}