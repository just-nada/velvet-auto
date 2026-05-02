// pages/ProductDetailPage.jsx
import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import { useCart } from '../hooks/useCart';
import api from '../services/api';

export default function ProductDetailPage() {
  const { id } = useParams(); // id est un ObjectId (ex: 69eabd7ac645a680994c0977)
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [product, setProduct] = useState(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [mainImage, setMainImage] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(true);
  
  const currentUser = JSON.parse(localStorage.getItem('velvetUser') || '{}');
  const currentUserId = currentUser.id;

  // Récupérer le produit depuis l'API
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await api.get(`/products/${id}`);
        // ✅ Correction : extraire le produit si la réponse contient un champ 'product'
        setProduct(res.data.product || res.data);
      } catch (err) {
        console.error('Erreur chargement produit:', err);
        setProduct(null);
      } finally {
        setLoadingProduct(false);
      }
    };
    fetchProduct();
  }, [id]);

  // Récupérer les avis du produit
  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await api.get(`/reviews/product/${id}`);
        setReviews(res.data);
        setTotalReviews(res.data.length);
        if (res.data.length > 0) {
          const avg = res.data.reduce((sum, r) => sum + r.rating, 0) / res.data.length;
          setAverageRating(avg);
        }
      } catch (err) {
        console.error('Erreur chargement avis:', err);
      } finally {
        setLoadingReviews(false);
      }
    };
    if (id) fetchReviews();
  }, [id]);

  const deleteReview = async (reviewId) => {
    if (!window.confirm('Supprimer cet avis ?')) return;
    try {
      await api.delete(`/reviews/${reviewId}`);
      const newReviews = reviews.filter(r => r._id !== reviewId);
      setReviews(newReviews);
      setTotalReviews(newReviews.length);
      if (newReviews.length > 0) {
        const avg = newReviews.reduce((s, r) => s + r.rating, 0) / newReviews.length;
        setAverageRating(avg);
      } else {
        setAverageRating(0);
      }
    } catch (error) {
      console.error('Erreur suppression:', error);
      alert('Erreur lors de la suppression');
    }
  };

  if (loadingProduct) {
    return (
      <>
        <Navbar />
        <main className="pt-32 pb-20 px-6 max-w-screen-xl mx-auto min-h-[60vh] flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </main>
        <Footer />
      </>
    );
  }

  if (!product) {
    return (
      <>
        <Navbar />
        <main className="pt-32 pb-20 px-6 max-w-screen-xl mx-auto min-h-[60vh] flex items-center justify-center">
          <div className="text-center">
            <h2 className="font-headline text-3xl text-primary mb-4">Produit non trouvé</h2>
            <button onClick={() => navigate('/catalog')} className="bg-primary text-white px-8 py-3 rounded-full">
              Retour au catalogue
            </button>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const images = product.images?.length ? product.images : [product.img || 'https://placehold.co/600x800/eee/ccc?text=No+Image'];
  const currentImage = mainImage || images[0];

  return (
    <>
      <Navbar />
      <main className="pt-32 pb-24 px-4 md:px-8 max-w-7xl mx-auto">
        {/* Galerie */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-xl overflow-hidden shadow-sm p-2">
              <img alt={product.name} className="w-full aspect-[4/5] object-cover rounded-lg" src={currentImage} />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-4">
                {images.map((img, idx) => (
                  <div key={idx} onClick={() => setMainImage(img)} className="bg-white p-1 rounded-xl cursor-pointer hover:ring-2 ring-accent-blush transition-all">
                    <img alt={`${product.name} ${idx+1}`} className="w-full aspect-square object-cover rounded-lg" src={img} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Infos produit */}
          <div className="lg:col-span-5 space-y-10">
            <div>
              <div className="flex items-center gap-4 mb-6">
                <span className="bg-accent-blush/20 text-primary px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded-full">
                  {product.certified ? "Certifié" : "Neuf"}
                </span>
                {product.oemRef && (
                  <span className="text-stone-400 text-[10px] font-bold tracking-widest uppercase">REF: {product.oemRef}</span>
                )}
              </div>
              <h1 className="serif text-5xl md:text-6xl text-primary font-normal leading-[1.1] mb-6">{product.name}</h1>
              <div className="flex items-center gap-4 mb-8">
                <div className="flex text-secondary">
                  {[1,2,3,4,5].map(star => (
                    <span key={star} className="material-symbols-outlined text-lg">
                      {star <= Math.floor(averageRating) ? "star" : star <= averageRating ? "star_half" : "star"}
                    </span>
                  ))}
                </div>
                <span className="text-stone-500 text-xs font-medium tracking-wide">
                  {averageRating.toFixed(1)} ({totalReviews} avis clients)
                </span>
              </div>
              <div className="flex items-baseline gap-4 mb-10">
                <span className="serif text-5xl text-primary">{product.price.toLocaleString()} DA</span>
              </div>
            </div>

            {/* Bento grid (adapté aux champs réels) */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/50 border border-outline/30 p-5 rounded-xl">
                <p className="text-[9px] font-bold text-stone-400 uppercase tracking-[0.2em] mb-2">Disponibilité</p>
                <p className="text-primary font-bold text-sm flex items-center gap-2 italic">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span> 
                  {(product.stock > 0) ? `${product.stock} Unités en stock` : 'Rupture de stock'}
                </p>
              </div>
              <div className="bg-white/50 border border-outline/30 p-5 rounded-xl">
                <p className="text-[9px] font-bold text-stone-400 uppercase tracking-[0.2em] mb-2">Expédition</p>
                <p className="text-primary font-bold text-sm italic">Livraison 48-72h</p>
              </div>
              <div className="bg-[#f2eee9] p-6 rounded-xl col-span-2 flex items-center justify-between border border-primary/5">
                <div>
                  <p className="text-[9px] font-bold text-stone-400 uppercase tracking-[0.2em] mb-1">Expert Curateur</p>
                  <p className="text-primary font-bold serif italic">Velvet Workshop Atelier</p>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1 text-secondary font-bold text-xs uppercase tracking-tighter">
                    <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                    99% Satisfaction
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <button onClick={() => addToCart(product)} className="w-full bg-primary text-white py-5 rounded-xl font-bold text-sm uppercase tracking-[0.2em] shadow-lg shadow-primary/10 hover:bg-[#5a4343] transition-all active:scale-[0.98]">
                Ajouter au panier
              </button>
              <button className="w-full border border-primary/20 py-4 rounded-xl font-bold text-primary text-[10px] uppercase tracking-[0.2em] hover:bg-white transition-all flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-base">favorite</span>
                Conserver dans mes favoris
              </button>
            </div>
          </div>
        </div>

        {/* Spécifications techniques (si présentes) */}
        {product.material && (
          <div className="mt-32 space-y-32">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-20">
              <div className="space-y-12">
                <div className="space-y-4">
                  <h2 className="serif text-4xl text-primary flex items-center gap-4">
                    <span className="w-8 h-[1px] bg-secondary"></span> Spécifications
                  </h2>
                  <p className="text-stone-500 text-sm italic font-light">Détails techniques du produit.</p>
                </div>
                <div className="space-y-2">
                  {product.oemRef && (
                    <div className="flex justify-between py-6 border-b border-outline/20">
                      <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Référence OEM</span>
                      <span className="text-primary font-medium serif">{product.oemRef}</span>
                    </div>
                  )}
                  {product.material && (
                    <div className="flex justify-between py-6 border-b border-outline/20">
                      <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Matériau</span>
                      <span className="text-primary font-medium serif">{product.material}</span>
                    </div>
                  )}
                  {product.weight && (
                    <div className="flex justify-between py-6 border-b border-outline/20">
                      <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Poids Net</span>
                      <span className="text-primary font-medium serif">{product.weight}</span>
                    </div>
                  )}
                  {product.cooling && (
                    <div className="flex justify-between py-6 border-b border-outline/20">
                      <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Refroidissement</span>
                      <span className="text-primary font-medium serif">{product.cooling}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="glass p-12 rounded-[2rem] relative overflow-hidden shadow-sm border border-white/50">
                <div className="absolute -top-12 -right-12 p-8 opacity-[0.03] pointer-events-none">
                  <span className="material-symbols-outlined text-[200px]">directions_car</span>
                </div>
                <h2 className="serif text-3xl text-primary mb-12">Compatibilité</h2>
                {product.compatibility ? (
                  <div className="space-y-10">
                    {product.compatibility.map((comp, idx) => (
                      <div key={idx} className="flex gap-6 items-start">
                        <div className="w-10 h-10 bg-accent-blush/30 rounded-full flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-primary text-lg">check</span>
                        </div>
                        <div>
                          <h3 className="serif text-xl text-primary mb-1 italic">{comp.brand}</h3>
                          <p className="text-stone-500 text-sm font-light">{comp.models}</p>
                          <p className="text-[9px] text-secondary font-bold uppercase tracking-widest mt-2">
                            Motorisation: {comp.engines}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-stone-500 italic">Consultez notre équipe pour la compatibilité avec votre véhicule.</p>
                )}
                <div className="mt-12 p-6 bg-white/30 rounded-xl border border-white/50 text-[11px] text-primary italic leading-relaxed">
                  <p><strong>Note Technique :</strong> L'installation requiert l'expertise d'un atelier certifié Velvet.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION AVIS CLIENTS */}
        <div className="mt-16 pt-8 border-t border-stone-100">
          <h2 className="font-headline text-2xl text-primary mb-6">Avis clients</h2>
          {loadingReviews ? (
            <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>
          ) : reviews.length === 0 ? (
            <div className="text-center py-10 bg-stone-50 rounded-xl">
              <span className="material-symbols-outlined text-4xl text-stone-400">chat</span>
              <p className="text-stone-500 mt-2">Aucun avis pour le moment.</p>
              <p className="text-xs text-stone-400 mt-1">Soyez le premier à donner votre avis après achat.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {reviews.map(rev => (
                <div key={rev._id} className="bg-white p-5 rounded-xl shadow-sm border border-stone-100">
                  <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                        <span className="material-symbols-outlined text-primary">person</span>
                      </div>
                      <div>
                        <p className="font-medium">{rev.userName}</p>
                        <div className="flex gap-1">
                          {[1,2,3,4,5].map(star => (
                            <span key={star} className={`text-sm ${star <= rev.rating ? 'text-yellow-400' : 'text-stone-300'}`}>★</span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-stone-400">{new Date(rev.createdAt).toLocaleDateString('fr-FR')}</span>
                      {rev.userId === currentUserId && (
                        <button onClick={() => deleteReview(rev._id)} className="text-red-500 text-xs hover:underline flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm">delete</span>
                          Supprimer
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-stone-600 text-sm leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}