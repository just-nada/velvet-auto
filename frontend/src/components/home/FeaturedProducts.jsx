import ProductCard from './ProductCard';
// ✅ Bon chemin - de components/home vers hooks
import { useCart } from '../../hooks/useCart';

// Ajoutez les produits ici
const essentials = [
  {
    id: 1,
    name: "Master-T 450",
    category: "Turbocharger System",
    price: 1240,
    certified: true,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuB4n-WR-c3sRQRYC1qphM3AN-GaNFX6jF_THMDsTlrmbHE5MaFNWF4Y3toV42KU8MDQ32UjFQgR9vDN6QPBKNODBdsFiCAu88l_4eKyZ8fZUW77Q1fjASRnsl4RhmpGJktSX0G4xG12lGlyqyt95eGfgAQ04AUYPudWBG26qJWjKrbWMY3GrmQdKbbXKUpbfvDFQ3v_drLBcmlKFsN5CipP7AOh99JbDs4Mf8SmFc_FLatdea_mj4h9S561kIzsaIjuCZatwkQsv31s"
  },
  {
    id: 2,
    name: "Forged Alloy Pistons",
    category: "Engine Components",
    price: 850,
    certified: false,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBgF5sCP9LmrgBYQULRt5LqcV6c1EqzZEQEu24LSR6bHWO-hAHu6yJdhGPbw1nRgrX0GPD_Pk_23Y8ijT7lHN3HNxGIJwYOlu0IYNFvyznngguDBXxk3XGxxHnKBuN0ImbdZVU3efUmXUKIbaOCN8IXmVSdMLELcmbw5Yvv7lWwoJ3Y6xZdWtrkzCLzChpMSgN38r6DHXbNix2D29g_fhAah84QxPjsneVw0E-JxsheNtT20OFoAJ_4PQ2KRaxrHXjYCL4qPh71ruYa"
  },
  {
    id: 3,
    name: "Vortex Rotors",
    category: "Braking Solutions",
    price: 430,
    certified: true,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDmSmU7vnX10W2VpRQvHb4HwT1aS9PXqblSik8jWLhslhwk86JgJi0_ZBjK1zN3NbSpa-7bgki0iaZ7zf7FTcAbCgyMphF0po9uki4jxEUj5UonxgrUuukMedPcp4RC00IMXzjOl0hFmeMFTrYmGhMrXP6pGig14MIfArMN7jp00hPmEOjmDUA9wv4nzxAbLLAKWBLzZdnBQiizwNHOJ_hQyeXYeVm_OvKnHbfw9VBhEKSo-usu7f8u0PK9hPOf5xGD8bzsCSKm5kSu"
  },
  {
    id: 4,
    name: "Elite LED Assemblies",
    category: "Lighting Design",
    price: 1100,
    certified: true,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBxu8mUgoDGb_aPcIWsKiEapUHpWXRX8OFE-Og8sB10Y_671Bgl3--hRVkYdBMPhwIOn21EwZFnZiXD7N8t7-DAjdKHB9pXqTChIYuwGMcei_7ngvsoTa_CGzEjPAt-huYo35GDVY5o8hrxv1jvspyaIwT-N5knGeUnSTDTh1P5Jh8ppeEdgUV8ZtOzdO_TrCxDDg6p3bhqaAsA4hEuDZYClSwKNKRoGET64T1i6dgsZZ0gA4HWdwVvZGhX26Hpu5EeLYOaXBXpKM48"
  }
];

export default function FeaturedProducts() {
  const { addToCart } = useCart();

  return (
    <section className="py-24 bg-surface-container">
      <div className="container mx-auto px-8">
        <div className="flex items-center justify-between mb-16">
          <h2 className="text-primary text-4xl font-headline italic">The Essentials</h2>
          <button className="text-primary text-xs font-bold tracking-[0.2em] border-b border-primary/30 hover:border-primary pb-1 uppercase">
            Browse All
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {essentials.map((product) => (
            <ProductCard 
              key={product.id} 
              product={product} 
              onAdd={addToCart} 
            />
          ))}
        </div>
      </div>
    </section>
  );
}