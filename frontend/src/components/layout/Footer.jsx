import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-[#fbf9f6] w-full py-12 mt-auto border-t border-[#d3c3c2]/20 font-body text-[10px] tracking-widest uppercase">
      <div className="flex flex-col items-center justify-center text-center space-y-6 px-4">
        <Link to="/" className="font-headline text-xl mb-4 block text-primary italic hover:opacity-80 transition">
          VELVET WORKSHOP
        </Link>
        
        <div className="flex flex-wrap justify-center gap-8 text-primary">
          <Link to="/manifesto" className="text-stone-400 hover:text-primary transition-colors">The Manifesto</Link>
          <Link to="/shipping" className="text-stone-400 hover:text-primary transition-colors">Shipping & Logistics</Link>
          <Link to="/authentication" className="text-stone-400 hover:text-primary transition-colors">Authentication Services</Link>
          <Link to="/privacy" className="text-stone-400 hover:text-primary transition-colors">Privacy</Link>
        </div>

        <div className="w-full max-w-sm mt-8">
          <div className="flex border-b border-primary/20 pb-2">
            <input 
              className="bg-transparent border-none text-[10px] w-full focus:ring-0 placeholder:text-stone-300 text-primary outline-none" 
              placeholder="SUBSCRIBE TO THE JOURNAL" 
              type="email"
            />
            <button className="text-primary hover:scale-110 transition-transform">
              →
            </button>
          </div>
        </div>

        <p className="text-stone-400 mt-12">© 2026 VELVET WORKSHOP AUTOMOTIVE. ENGINEERED WITH GRACE.</p>
      </div>
    </footer>
  );
}