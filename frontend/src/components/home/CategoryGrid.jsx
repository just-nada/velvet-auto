import { Building2, CircuitBoard } from 'lucide-react'; // Changé Architecture et Memory

export default function CategoryGrid() {
  return (
    <section className="py-24 bg-surface relative">
      <div className="silk-bg absolute inset-0"></div>
      <div className="container mx-auto px-8 relative z-10">
        <div className="flex items-end justify-between mb-12">
          <div>
            <span className="text-primary font-bold tracking-[0.2em] text-[10px] uppercase mb-4 block">System Architectures</span>
            <h2 className="text-primary text-4xl font-headline italic">The Collection</h2>
          </div>
          <div className="h-[1px] flex-grow mx-12 bg-outline/40 hidden md:block"></div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Power Units */}
          <div className="md:col-span-2 group relative overflow-hidden rounded-[10px] bg-stone-100 h-[450px]">
            <img 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuD7J2QtSwU0xfb_z0W_AR37VWGFju7qsnnbkM1HjV6ZyA0yXD06ULqnP-WLD2BFUYmI4ELzX7JNgH9L2jo2IPPCNf-j-LvgWBeIrL6gGQiCIlv2UpYLwSkNw2AeWR1L-dG45YE3LCYqByLgCrUtQ0JJZk10wrvSmc0IAriWBeXFbJ4IR5vT-BryyHcr3updDydI2vmcKVVBiGSykv9H2wpbAAGArRCv00PhLDk6TCdR5l9uVaCOkwEeZ2bghH7NmY6jlDDq_CS8G0Ar"
              className="absolute inset-0 w-full h-full object-cover grayscale opacity-70 group-hover:scale-105 transition-transform duration-1000" 
              alt="engines" 
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#fbf9f6] via-transparent to-transparent"></div>
            <div className="absolute bottom-10 left-10">
              <h3 className="text-primary text-4xl font-headline mb-2 italic">Power Units</h3>
              <p className="text-primary/60 text-[10px] uppercase tracking-[0.2em] mb-6">Core Propulsion Systems</p>
              <a href="#" className="text-primary font-bold flex items-center gap-2 hover:translate-x-2 transition-transform text-xs tracking-widest">
                DISCOVER →
              </a>
            </div>
          </div>

          {/* Chassis */}
          <div className="group relative overflow-hidden rounded-[10px] bg-accent/20 h-[450px]">
            <div className="absolute inset-0 p-10 flex flex-col justify-between">
              <div className="w-14 h-14 bg-surface rounded-full flex items-center justify-center text-primary shadow-sm">
                <Building2 size={32} />
              </div>
              <div>
                <h3 className="text-primary text-3xl font-headline mb-1">Chassis</h3>
                <p className="text-primary/60 text-[10px] uppercase tracking-[0.2em]">Dynamics & Poise</p>
              </div>
            </div>
            <img 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCmNJNMUHnxmlDwpilGa_hZabGszp0XI7-svx8RwWxVmtUG5utqBcMYlVDyYbQ_ODRKtFe7rGKyvpH96k1s6mIYgZrIKoTo0whMfgH8w4lxvz8fXRMJyt5sUocIBD0_mOybC1Q_xjgHG2cPkZN14yk4uZSC3-A0w9zGFiNQTa_psoZTabT22WB3gUhA7j5aF8UDHNpV1gqCQlGMfq2H5ER5ZZgbIyCtApTRuxsq9x24_ae5KscfLlUmfcJIa_B_EYYwFuDed0Ab-2YC"
              className="absolute bottom-[-10%] right-[-10%] w-3/4 h-3/4 object-contain opacity-30 group-hover:rotate-6 transition-transform duration-700" 
              alt="suspension" 
            />
          </div>

          {/* Intelligence */}
          <div className="group relative overflow-hidden rounded-[10px] bg-[#f5f1ed] h-[450px]">
            <div className="absolute inset-0 p-10 flex flex-col justify-between">
              <div className="w-14 h-14 bg-surface rounded-full flex items-center justify-center text-primary shadow-sm">
                <CircuitBoard size={32} />
              </div>
              <div>
                <h3 className="text-primary text-3xl font-headline mb-1">Intelligence</h3>
                <p className="text-primary/60 text-[10px] uppercase tracking-[0.2em]">ECU & Control</p>
              </div>
            </div>
            <img 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCnSrqoRozjVpRfMiJKtYJkgAXdniyVeYYf6dR3aSQQ0uqXtWDp5w_bxH0f7z27HbPzLswXAtizaTQpI4cofejAtGKhog31vgg8otSXpVKILXCy7ZY_PnGi1WJUJVmF_JaXq6QScX79YQA_KOQmfyYbVZlv4X7-jG8O5Cl5HOw5JWfYJxb7NsC45irpIDuRgnfOaCn158VMGm2yld8QTH4fspE9B27rPLBdmVFsACgnqUgrMQ8GJAYGP1LX1Uf5VYp6SX7cOc2RbOBf"
              className="absolute bottom-0 right-0 w-full h-1/2 object-cover opacity-10 group-hover:scale-110 transition-transform duration-700" 
              alt="electronics" 
            />
          </div>
        </div>
      </div>
    </section>
  );
}