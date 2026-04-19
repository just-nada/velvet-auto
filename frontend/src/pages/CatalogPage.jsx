// pages/CatalogPage.jsx
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import api from '../services/api';
import ProductCard from '../components/home/ProductCard';
import { useCart } from '../hooks/useCart';  // ← Nouveau chemin

export default function CatalogPage() {
  const { addItem } = useCart();  // ← Changement ici : addItem au lieu de addToCart
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await api.get('/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Erreur chargement produits:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(product => {
    if (filter !== 'all' && product.category !== filter) return false;
    if (search && !product.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const categories = ['all', 'Engine Components', 'Turbocharger System', 'Braking Solutions', 'Lighting Design'];

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="pt-20 min-h-screen">
          <div className="text-center py-20">Chargement...</div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen">
        <div className="px-4 md:px-8 py-6 md:py-8 max-w-7xl mx-auto">
          <header className="mb-8">
            <h1 className="text-3xl md:text-4xl font-headline italic text-primary">Catalogue</h1>
            <p className="text-sm text-stone-500 mt-1">Découvrez notre collection de pièces d'exception</p>
          </header>

          {/* Filtres et recherche */}
          <div className="flex flex-col md:flex-row justify-between gap-4 mb-8">
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setFilter(cat)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition ${
                    filter === cat 
                      ? 'bg-primary text-white' 
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cat === 'all' ? 'Tous' : cat}
                </button>
              ))}
            </div>
            <div className="relative">
              <input
                type="text"
                placeholder="Rechercher..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2 border border-stone-200 rounded-full w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">search</span>
            </div>
          </div>

          {/* Grille des produits */}
          {filteredProducts.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-stone-500">Aucun produit trouvé</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map(product => (
                <ProductCard key={product._id} product={product} onAdd={addItem} />
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}