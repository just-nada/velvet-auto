// pages/HomePage.jsx
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Footer from '../components/layout/Footer';
import api from '../services/api';

export default function HomePage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [categories, setCategories] = useState([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  // Helper pour l'URL des images
  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'https://placehold.co/400x400/eee/ccc?text=No+Image';
    if (imagePath.startsWith('http')) return imagePath;
    if (imagePath.startsWith('/uploads/')) return `http://localhost:5000${imagePath}`;
    return `http://localhost:5000/uploads/products/${imagePath}`;
  };

  // Chargement des produits (public)
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await api.get('/products');
        let data = res.data;
        if (data.products) data = data.products;
        setProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Erreur chargement produits:", err);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();

    const fetchCategories = async () => {
      try {
        const res = await api.get('/categories');
        let cats = res.data;
        if (cats.categories) cats = cats.categories;
        setCategories(Array.isArray(cats) ? cats : []);
      } catch (err) {
        console.error("Erreur chargement catégories:", err);
        setCategories([]);
      }
    };
    fetchCategories();
  }, []);

  // Filtrage
  const filteredProducts = products.filter(product => {
    const matchesSearch = !search || product.name.toLowerCase().includes(search.toLowerCase());
    const productCategory = typeof product.category === 'object' ? product.category?._id : product.category;
    const matchesCategory = categoryFilter === 'all' || productCategory === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const isLoggedIn = () => !!localStorage.getItem('token');

  // Action à exécuter après connexion
  const triggerAuthenticatedAction = (action) => {
    if (isLoggedIn()) {
      if (action.type === 'addToCart' && action.product) {
        addToCart(action.product, 1);
      } else if (action.type === 'viewCatalog') {
        navigate('/client/products');
      }
    } else {
      setPendingAction(action);
      setShowAuthModal(true);
    }
  };

  // Ajout au panier (nécessite connexion)
  const addToCart = (product, quantity = 1) => {
    if (!isLoggedIn()) {
      triggerAuthenticatedAction({ type: 'addToCart', product });
      return;
    }
    api.post('/cart/add', {
      productId: product._id,
      quantity,
      name: product.name,
      price: product.price,
      image: product.images?.[0] || '',
      sellerId: product.sellerId,
      sellerName: product.sellerName || 'Velvet Officiel'
    }).then(() => {
      alert("✓ Produit ajouté au panier");
    }).catch(err => {
      console.error(err);
      alert("Erreur lors de l'ajout");
    });
  };

  // Redirection après connexion (si action en attente)
  useEffect(() => {
    if (isLoggedIn() && pendingAction) {
      setShowAuthModal(false);
      if (pendingAction.type === 'addToCart' && pendingAction.product) {
        addToCart(pendingAction.product);
      } else if (pendingAction.type === 'viewCatalog') {
        navigate('/client/products');
      }
      setPendingAction(null);
    }
  }, [pendingAction]);

  // Modal de demande de connexion
  const AuthModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowAuthModal(false)}>
      <div className="bg-white rounded-2xl max-w-md w-full mx-4 p-6 text-center" onClick={(e) => e.stopPropagation()}>
        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="material-symbols-outlined text-3xl text-primary">person_add</span>
        </div>
        <h2 className="font-headline text-xl text-primary mb-2">Connexion requise</h2>
        <p className="text-stone-600 mb-6">Pour ajouter au panier ou accéder au catalogue complet, vous devez créer un compte ou vous connecter.</p>
        <div className="flex gap-3">
          <button onClick={() => { setShowAuthModal(false); navigate('/auth'); }} className="flex-1 bg-primary text-white py-2 rounded-lg hover:bg-stone-700 transition">
            Se connecter / S'inscrire
          </button>
          <button onClick={() => setShowAuthModal(false)} className="flex-1 border border-stone-200 py-2 rounded-lg hover:bg-stone-50 transition">
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <>
        <main className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <main className="pt-8 pb-12 px-4 md:px-8 max-w-7xl mx-auto">
        {/* Header minimal (logo + bouton connexion) */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Velvet Workshop</h1>
            <p className="text-sm text-stone-500">Pièces automobiles d'exception</p>
          </div>
          <button
            onClick={() => triggerAuthenticatedAction({ type: 'viewCatalog' })}
            className="px-4 py-2 bg-primary text-white rounded-full text-sm font-medium hover:bg-primary/90 transition flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-base">login</span>
            Connexion
          </button>
        </div>

        {/* Filtres et recherche */}
        <div className="flex flex-col md:flex-row justify-between gap-4 mb-8">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setCategoryFilter('all')} className={`px-4 py-2 rounded-full text-sm font-medium transition ${categoryFilter === 'all' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>Tous</button>
            {categories.slice(0, 5).map(cat => (
              <button key={cat._id} onClick={() => setCategoryFilter(cat._id)} className={`px-4 py-2 rounded-full text-sm font-medium transition ${categoryFilter === cat._id ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>{cat.name}</button>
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
          <div className="text-center py-12"><p className="text-stone-500">Aucun produit trouvé.</p></div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredProducts.slice(0, 12).map(product => (
              <div key={product._id} className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden hover:shadow-md transition">
                <Link to={`/product/${product._id}`} className="block aspect-square overflow-hidden bg-stone-100">
                  <img
                    src={getImageUrl(product.images?.[0])}
                    alt={product.name}
                    className="w-full h-full object-cover hover:scale-105 transition duration-300"
                    onError={(e) => e.target.src = 'https://placehold.co/400x400/eee/ccc?text=No+Image'}
                  />
                </Link>
                <div className="p-4">
                  <Link to={`/product/${product._id}`} className="hover:underline"><h3 className="font-headline text-lg text-primary line-clamp-1">{product.name}</h3></Link>
                  <p className="text-sm text-stone-500 mt-1">{product.sellerName || 'Velvet Officiel'}</p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <p className="text-2xl font-bold text-primary">{product.price.toLocaleString()} DA</p>
                    {product.comparePrice && product.comparePrice > product.price && <p className="text-sm text-stone-400 line-through">{product.comparePrice.toLocaleString()} DA</p>}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={() => triggerAuthenticatedAction({ type: 'addToCart', product })}
                      className="flex-1 py-2 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition flex items-center justify-center gap-1"
                    >
                      <span className="material-symbols-outlined text-sm">shopping_cart</span> Ajouter
                    </button>
                    <Link to={`/product/${product._id}`} className="py-2 px-3 bg-stone-100 text-stone-700 rounded-xl text-sm hover:bg-stone-200 transition">Détails</Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Lien "Voir tout le catalogue" déclenche la modale si non connecté */}
        <div className="text-center mt-8">
          <button
            onClick={() => triggerAuthenticatedAction({ type: 'viewCatalog' })}
            className="inline-block text-primary underline hover:no-underline"
          >
            Voir tout le catalogue →
          </button>
        </div>
      </main>
      <Footer />

      {/* Modal d'authentification */}
      {showAuthModal && <AuthModal />}
    </>
  );
}