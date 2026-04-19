import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function ProductCard({ product, onAdd }) {
  const navigate = useNavigate();

  return (
    <div 
      className="glass-card group rounded-[10px] overflow-hidden transition-all hover:shadow-2xl hover:-translate-y-2 cursor-pointer"
      onClick={() => navigate(`/product/${product.id}`)}
    >
      <div className="aspect-square relative overflow-hidden bg-white/40 p-8">
        <img 
          src={product.img} 
          className="w-full h-full object-contain grayscale group-hover:grayscale-0 group-hover:scale-110 transition-all duration-500" 
          alt={product.name} 
        />
        {product.certified && (
          <span className="absolute top-4 right-4 bg-primary text-accent text-[8px] font-bold px-3 py-1 uppercase tracking-widest rounded-full">Certified</span>
        )}
      </div>
      <div className="p-8">
        <h4 className="text-primary font-headline text-lg mb-1 italic">{product.name}</h4>
        <p className="text-primary/50 text-[10px] uppercase tracking-widest mb-4">{product.category}</p>
        <div className="flex justify-between items-center">
          <span className="text-primary font-light text-xl">${product.price}</span>
          <button 
            onClick={(e) => {
              e.stopPropagation(); // Empêche la navigation
              onAdd(product);
            }}
            className="bg-primary text-accent w-10 h-10 rounded-full flex items-center justify-center hover:scale-110 transition-transform"
          >
            <Plus size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}