import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import { useCart } from '../hooks/useCart';  // ← Nouveau chemin

// Base de données des produits (à synchroniser avec FeaturedProducts)
const productsDatabase = {
  1: {
    id: 1,
    name: "Master-T 450",
    category: "Turbocharger System",
    price: 1240,
    certified: true,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuB4n-WR-c3sRQRYC1qphM3AN-GaNFX6jF_THMDsTlrmbHE5MaFNWF4Y3toV42KU8MDQ32UjFQgR9vDN6QPBKNODBdsFiCAu88l_4eKyZ8fZUW77Q1fjASRnsl4RhmpGJktSX0G4xG12lGlyqyt95eGfgAQ04AUYPudWBG26qJWjKrbWMY3GrmQdKbbXKUpbfvDFQ3v_drLBcmlKFsN5CipP7AOh99JbDs4Mf8SmFc_FLatdea_mj4h9S561kIzsaIjuCZatwkQsv31s",
    oemRef: "03L145701V",
    material: "Acier Inox & Titane",
    weight: "8.45 kg",
    cooling: "Huile & Eau",
    maxPressure: "2.2 Bar",
    stock: 12,
    rating: 4.8,
    reviews: 128,
    compatibility: [
      { brand: "Audi", models: "A3, A4, Q5 (2016 — 2023)", engines: "2.0 TDI, TFSI" },
      { brand: "Volkswagen", models: "Golf VIII, Passat, Tiguan (2017 — 2024)", engines: "2.0 TDI, TSI" },
      { brand: "Seat / Skoda", models: "Leon, Octavia, Superb", engines: "Vérification VIN requise" }
    ],
    description: "L'excellence mécanique dans les moindres détails. Le Turbo Master-T 450 offre des performances exceptionnelles avec une réponse instantanée et une durabilité incomparable."
  },
  2: {
    id: 2,
    name: "Forged Alloy Pistons",
    category: "Engine Components",
    price: 850,
    certified: false,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBgF5sCP9LmrgBYQULRt5LqcV6c1EqzZEQEu24LSR6bHWO-hAHu6yJdhGPbw1nRgrX0GPD_Pk_23Y8ijT7lHN3HNxGIJwYOlu0IYNFvyznngguDBXxk3XGxxHnKBuN0ImbdZVU3efUmXUKIbaOCN8IXmVSdMLELcmbw5Yvv7lWwoJ3Y6xZdWtrkzCLzChpMSgN38r6DHXbNix2D29g_fhAah84QxPjsneVw0E-JxsheNtT20OFoAJ_4PQ2KRaxrHXjYCL4qPh71ruYa",
    oemRef: "06K107066C",
    material: "Aluminium Forgé 2618",
    weight: "2.1 kg (set of 4)",
    cooling: "Huile",
    maxPressure: "N/A",
    stock: 8,
    rating: 4.9,
    reviews: 64
  },
  3: {
    id: 3,
    name: "Vortex Rotors",
    category: "Braking Solutions",
    price: 430,
    certified: true,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDmSmU7vnX10W2VpRQvHb4HwT1aS9PXqblSik8jWLhslhwk86JgJi0_ZBjK1zN3NbSpa-7bgki0iaZ7zf7FTcAbCgyMphF0po9uki4jxEUj5UonxgrUuukMedPcp4RC00IMXzjOl0hFmeMFTrYmGhMrXP6pGig14MIfArMN7jp00hPmEOjmDUA9wv4nzxAbLLAKWBLzZdnBQiizwNHOJ_hQyeXYeVm_OvKnHbfw9VBhEKSo-usu7f8u0PK9hPOf5xGD8bzsCSKm5kSu",
    oemRef: "8W0615301A",
    material: "Acier Haute-Carbone",
    weight: "9.2 kg (pair)",
    cooling: "Ventilation Directionnelle",
    maxPressure: "N/A",
    stock: 25,
    rating: 4.7,
    reviews: 92
  },
  4: {
    id: 4,
    name: "Elite LED Assemblies",
    category: "Lighting Design",
    price: 1100,
    certified: true,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBxu8mUgoDGb_aPcIWsKiEapUHpWXRX8OFE-Og8sB10Y_671Bgl3--hRVkYdBMPhwIOn21EwZFnZiXD7N8t7-DAjdKHB9pXqTChIYuwGMcei_7ngvsoTa_CGzEjPAt-huYo35GDVY5o8hrxv1jvspyaIwT-N5knGeUnSTDTh1P5Jh8ppeEdgUV8ZtOzdO_TrCxDDg6p3bhqaAsA4hEuDZYClSwKNKRoGET64T1i6dgsZZ0gA4HWdwVvZGhX26Hpu5EeLYOaXBXpKM48",
    oemRef: "4G0941773D",
    material: "Polycarbonate + Aluminium",
    weight: "1.8 kg (unit)",
    cooling: "Passif",
    maxPressure: "N/A",
    stock: 5,
    rating: 4.9,
    reviews: 45
  }
};

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [mainImage, setMainImage] = useState(null);
  
  const product = productsDatabase[Number(id)];
  
  if (!product) {
    return (
      <>
        <Navbar />
        <main className="pt-32 pb-20 px-6 max-w-screen-xl mx-auto min-h-[60vh] flex items-center justify-center">
          <div className="text-center">
            <h2 className="font-headline text-3xl text-primary mb-4">Product not found</h2>
            <button onClick={() => navigate('/')} className="bg-primary text-white px-8 py-3 rounded-full">
              Back to Shop
            </button>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const images = [product.img, product.img, product.img, product.img, product.img];
  const currentImage = mainImage || product.img;

  return (
    <>
      <Navbar />
      <main className="pt-32 pb-24 px-4 md:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
          {/* Gallery Section */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-xl overflow-hidden shadow-sm p-2">
              <img 
                alt={product.name} 
                className="w-full aspect-[4/5] object-cover rounded-lg" 
                src={currentImage}
              />
            </div>
            <div className="grid grid-cols-4 gap-4">
              {images.map((img, idx) => (
                <div 
                  key={idx}
                  onClick={() => setMainImage(img)}
                  className="bg-white p-1 rounded-xl cursor-pointer hover:ring-2 ring-accent-blush transition-all"
                >
                  <img 
                    alt={`${product.name} detail ${idx + 1}`} 
                    className="w-full aspect-square object-cover rounded-lg" 
                    src={img}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Product Info Section */}
          <div className="lg:col-span-5 space-y-10">
            <div>
              <div className="flex items-center gap-4 mb-6">
                <span className="bg-accent-blush/20 text-primary px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded-full">
                  {product.certified ? "Certifié" : "Neuf"}
                </span>
                <span className="text-stone-400 text-[10px] font-bold tracking-widest uppercase">
                  REF: {product.oemRef}
                </span>
              </div>
              <h1 className="serif text-5xl md:text-6xl text-primary font-normal leading-[1.1] mb-6">
                {product.name}
              </h1>
              <div className="flex items-center gap-4 mb-8">
                <div className="flex text-secondary">
                  {[...Array(5)].map((_, i) => (
                    <span key={i} className="material-symbols-outlined text-lg" style={{ fontVariationSettings: i < Math.floor(product.rating) ? "'FILL' 1" : "" }}>
                      {i < Math.floor(product.rating) ? "star" : i < product.rating ? "star_half" : "star"}
                    </span>
                  ))}
                </div>
                <span className="text-stone-500 text-xs font-medium tracking-wide">
                  {product.rating} ({product.reviews} avis clients)
                </span>
              </div>
              <div className="flex items-baseline gap-4 mb-10">
                <span className="serif text-5xl text-primary">${product.price.toLocaleString()}</span>
              </div>
            </div>

            {/* Bento Info Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/50 border border-outline/30 p-5 rounded-xl">
                <p className="text-[9px] font-bold text-stone-400 uppercase tracking-[0.2em] mb-2">Disponibilité</p>
                <p className="text-primary font-bold text-sm flex items-center gap-2 italic">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span> 
                  {product.stock} Unités en stock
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
              <button 
                onClick={() => addToCart(product)}
                className="w-full bg-primary text-white py-5 rounded-xl font-bold text-sm uppercase tracking-[0.2em] shadow-lg shadow-primary/10 hover:bg-[#5a4343] transition-all active:scale-[0.98]"
              >
                Ajouter au panier
              </button>
              <button className="w-full border border-primary/20 py-4 rounded-xl font-bold text-primary text-[10px] uppercase tracking-[0.2em] hover:bg-white transition-all flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-base">favorite</span>
                Conserver dans mes favoris
              </button>
            </div>
          </div>
        </div>

        {/* Technical Specs Section */}
        <div className="mt-32 space-y-32">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-20">
            <div className="space-y-12">
              <div className="space-y-4">
                <h2 className="serif text-4xl text-primary flex items-center gap-4">
                  <span className="w-8 h-[1px] bg-secondary"></span>
                  Spécifications
                </h2>
                <p className="text-stone-500 text-sm italic font-light">L'excellence mécanique dans les moindres détails.</p>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between py-6 border-b border-outline/20 group hover:border-accent-blush transition-colors">
                  <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Référence OEM</span>
                  <span className="text-primary font-medium serif">{product.oemRef}</span>
                </div>
                <div className="flex justify-between py-6 border-b border-outline/20 group hover:border-accent-blush transition-colors">
                  <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Matériau</span>
                  <span className="text-primary font-medium serif">{product.material}</span>
                </div>
                <div className="flex justify-between py-6 border-b border-outline/20 group hover:border-accent-blush transition-colors">
                  <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Poids Net</span>
                  <span className="text-primary font-medium serif">{product.weight}</span>
                </div>
                {product.cooling && (
                  <div className="flex justify-between py-6 border-b border-outline/20 group hover:border-accent-blush transition-colors">
                    <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Refroidissement</span>
                    <span className="text-primary font-medium serif">{product.cooling}</span>
                  </div>
                )}
                {product.maxPressure && product.maxPressure !== "N/A" && (
                  <div className="flex justify-between py-6 border-b border-outline/20 group hover:border-accent-blush transition-colors">
                    <span className="text-stone-400 font-bold uppercase text-[9px] tracking-[0.2em]">Pression Max</span>
                    <span className="text-primary font-medium serif">{product.maxPressure}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Compatibility Section */}
            <div className="glass p-12 rounded-[2rem] relative overflow-hidden shadow-sm border border-white/50">
              <div className="absolute -top-12 -right-12 p-8 opacity-[0.03] pointer-events-none">
                <span className="material-symbols-outlined text-[200px]">directions_car</span>
              </div>
              <h2 className="serif text-3xl text-primary mb-12">Compatibilité</h2>
              <div className="space-y-10">
                {product.compatibility ? (
                  product.compatibility.map((comp, idx) => (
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
                  ))
                ) : (
                  <p className="text-stone-500 italic">Consultez notre équipe pour la compatibilité avec votre véhicule.</p>
                )}
              </div>
              <div className="mt-12 p-6 bg-white/30 rounded-xl border border-white/50 text-[11px] text-primary italic leading-relaxed">
                <p><strong>Note Technique :</strong> L'installation requiert l'expertise d'un atelier certifié Velvet.</p>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}