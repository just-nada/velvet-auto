import { useState } from 'react';
import { Settings, ArrowRight  } from 'lucide-react'; // Changé de SettingsInputComponent à Settings


export default function HeroSection() {
  const [query, setQuery] = useState('');

  const handleSearch = () => {
    alert(`Recherche : ${query || "V12 Cylinder Head, Ohlins Suspension"}`);
  };

  return (
    <section className="relative min-h-[85vh] flex items-center bg-[#f5f1ed] overflow-hidden pt-20">
      <div className="absolute inset-0 z-0">
        <img 
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuC1Ee1uAzkSu_7rL2mbBwkh4IwSR6vIYF920akQrcLJNK-mqLKPwHAdYerswlgwwU-qHCZ2Zbh2RH7AnST-KFcM9t99orzywQQwyZj2Q9J-YGZJVgz1eVfPCA0I0fvS6A-jowXQyZHCc86QFPCvTEk6YkIuxPyUc_5ejJ3gyjliEhIuTR0wgmF8Te6jbDH0-E1vvuYzrZDsqfsaDaIcArS5lA2z8a3aC0i8IsZykWaCrvENnaPwMuM6HIXKNw3mMSRY8qU8U4gvZWNf"
          className="w-full h-full object-cover opacity-60 mix-blend-multiply grayscale-[0.3]" 
          alt="engine block"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/40 to-transparent"></div>
      </div>

      <div className="container mx-auto px-8 relative z-10">
        <div className="max-w-4xl">
          <h1 className="text-primary text-6xl md:text-8xl font-headline font-light italic leading-none mb-8">
            Mechanical <br /><span className="font-bold not-italic">Grace.</span>
          </h1>
          <p className="text-on-surface-variant text-xl md:text-2xl mb-12 max-w-2xl font-light leading-relaxed">
            The elite atelier for high-performance automotive restoration. Source bespoke components with architectural precision.
          </p>

          <div className="glass-card p-2 rounded-full shadow-lg max-w-3xl flex items-center gap-2">
            <div className="flex-grow flex items-center px-6">
              <Settings className="text-primary mr-3" size={28} />
              <input 
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-primary w-full py-4 text-lg placeholder:text-stone-400 outline-none"
                placeholder="Discover parts (e.g. V12 Cylinder Head, Ohlins Suspension)..."
                type="text"
              />
            </div>
            <button 
              onClick={handleSearch}
              className="bg-primary text-accent px-10 py-4 rounded-full font-bold text-sm tracking-widest hover:bg-stone-800 transition-all flex items-center gap-2 uppercase"
            >
              Search <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}