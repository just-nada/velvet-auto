import { useState } from 'react';
import api from '../../services/api';

export default function ProductForm({ product, onSuccess }) {
  const [formData, setFormData] = useState({
    name: product?.name || '',
    category: product?.category || '',
    price: product?.price || '',
    description: product?.description || '',
    stock: product?.stock || 0,
    condition: product?.condition || 'new',
    oemRef: product?.oemRef || '',
    brand: product?.brand || '',
    images: product?.images || []
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (product) {
        await api.put(`/products/${product._id}`, formData);
      } else {
        await api.post('/products', formData);
      }
      onSuccess();
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert('Erreur lors de la sauvegarde');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      <div>
        <label className="block text-xs uppercase tracking-wider mb-2">Nom du produit</label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          className="w-full bg-surface-container-low rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary"
          required
        />
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs uppercase tracking-wider mb-2">Catégorie</label>
          <select
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3"
            required
          >
            <option value="">Sélectionner</option>
            <option value="Engine Components">Moteur</option>
            <option value="Turbocharger System">Turbo</option>
            <option value="Braking Solutions">Freinage</option>
            <option value="Lighting Design">Éclairage</option>
          </select>
        </div>
        
        <div>
          <label className="block text-xs uppercase tracking-wider mb-2">Prix (€)</label>
          <input
            type="number"
            value={formData.price}
            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3"
            required
          />
        </div>
      </div>
      
      <div>
        <label className="block text-xs uppercase tracking-wider mb-2">Description</label>
        <textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={5}
          className="w-full bg-surface-container-low rounded-xl px-4 py-3"
          required
        />
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs uppercase tracking-wider mb-2">Stock</label>
          <input
            type="number"
            value={formData.stock}
            onChange={(e) => setFormData({ ...formData, stock: parseInt(e.target.value) })}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3"
            required
          />
        </div>
        
        <div>
          <label className="block text-xs uppercase tracking-wider mb-2">État</label>
          <select
            value={formData.condition}
            onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3"
          >
            <option value="new">Neuf</option>
            <option value="like-new">Comme neuf</option>
            <option value="good">Bon état</option>
            <option value="refurbished">Reconditionné</option>
          </select>
        </div>
      </div>
      
      <button
        type="submit"
        disabled={loading}
        className="w-full bg-primary text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-stone-800 transition"
      >
        {loading ? 'Enregistrement...' : product ? 'Modifier le produit' : 'Ajouter le produit'}
      </button>
    </form>
  );
}