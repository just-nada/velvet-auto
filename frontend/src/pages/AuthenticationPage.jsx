import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

export default function AuthenticationPage() {
  return (
    <>
      <Navbar />
      <main className="pt-32 pb-20 px-8 max-w-4xl mx-auto">
        <h1 className="font-headline text-5xl text-primary mb-8">Authentication Services</h1>
        
        <div className="space-y-12">
          {/* Hero Section */}
          <div className="bg-stone-50 p-8 rounded-2xl text-center">
            <span className="material-symbols-outlined text-6xl text-primary mb-4">verified_user</span>
            <p className="text-lg text-stone-600 italic max-w-2xl mx-auto">
              "L'authenticité est au cœur de notre engagement. Chaque pièce proposée sur Velvet Workshop est rigoureusement certifiée par nos experts."
            </p>
          </div>

          {/* Process */}
          <div>
            <h2 className="font-headline text-3xl text-primary mb-6">Notre processus d'authentification</h2>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-3xl text-primary">search</span>
                </div>
                <h3 className="font-headline text-xl text-primary mb-2">1. Inspection visuelle</h3>
                <p className="text-stone-500 text-sm">Analyse détaillée de chaque composant par nos experts certifiés.</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-3xl text-primary">lab_profile</span>
                </div>
                <h3 className="font-headline text-xl text-primary mb-2">2. Tests techniques</h3>
                <p className="text-stone-500 text-sm">Vérification des spécifications et performances en laboratoire.</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-3xl text-primary">verified</span>
                </div>
                <h3 className="font-headline text-xl text-primary mb-2">3. Certification</h3>
                <p className="text-stone-500 text-sm">Délivrance d'un certificat d'authenticité numérique infalsifiable.</p>
              </div>
            </div>
          </div>

          {/* Certification Levels */}
          <div>
            <h2 className="font-headline text-3xl text-primary mb-6">Niveaux de certification</h2>
            <div className="space-y-4">
              <div className="border border-stone-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="w-12 h-12 bg-stone-100 rounded-full flex items-center justify-center text-xl font-bold text-primary">A</span>
                  <div>
                    <h3 className="font-headline text-xl text-primary">Certification Standard</h3>
                    <p className="text-stone-500 text-sm">Authentification visuelle + traçabilité</p>
                  </div>
                </div>
                <span className="text-primary font-bold">Incluse</span>
              </div>
              
              <div className="border border-primary/30 bg-primary/5 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="w-12 h-12 bg-primary rounded-full flex items-center justify-center text-xl font-bold text-white">B</span>
                  <div>
                    <h3 className="font-headline text-xl text-primary">Certification Premium</h3>
                    <p className="text-stone-500 text-sm">Tests techniques + rapport détaillé + garantie 2 ans</p>
                  </div>
                </div>
                <span className="text-primary font-bold">+49€</span>
              </div>
              
              <div className="border border-stone-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="w-12 h-12 bg-stone-100 rounded-full flex items-center justify-center text-xl font-bold text-primary">C</span>
                  <div>
                    <h3 className="font-headline text-xl text-primary">Certification Expert</h3>
                    <p className="text-stone-500 text-sm">Analyse complète + certification blockchain + traçabilité totale</p>
                  </div>
                </div>
                <span className="text-primary font-bold">+99€</span>
              </div>
            </div>
          </div>

          {/* Blockchain Technology */}
          <div className="bg-gradient-to-r from-primary/10 to-transparent rounded-2xl p-8">
            <div className="flex items-center gap-4 mb-4">
              <span className="material-symbols-outlined text-4xl text-primary">blockchain</span>
              <h2 className="font-headline text-2xl text-primary">Certification Blockchain</h2>
            </div>
            <p className="text-stone-600 mb-4">
              Notre technologie de certification blockchain garantit l'immutabilité et la traçabilité de chaque pièce authentifiée. 
              Chaque certificat est horodaté et enregistré sur la blockchain, accessible à tout moment via un QR code unique.
            </p>
            <div className="flex flex-wrap gap-4 mt-6">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-green-500">check_circle</span>
                <span className="text-sm">Traçabilité garantie</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-green-500">check_circle</span>
                <span className="text-sm">Infalsifiable</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-green-500">check_circle</span>
                <span className="text-sm">Accès permanent</span>
              </div>
            </div>
          </div>

          {/* Expert Team */}
          <div>
            <h2 className="font-headline text-3xl text-primary mb-6">Notre équipe d'experts</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="w-24 h-24 bg-stone-100 rounded-full mx-auto mb-3 flex items-center justify-center">
                  <span className="material-symbols-outlined text-4xl text-primary">engineering</span>
                </div>
                <h3 className="font-bold text-primary">Jean Dupont</h3>
                <p className="text-stone-400 text-sm">Expert moteur - 15 ans d'expérience</p>
              </div>
              <div className="text-center">
                <div className="w-24 h-24 bg-stone-100 rounded-full mx-auto mb-3 flex items-center justify-center">
                  <span className="material-symbols-outlined text-4xl text-primary">handyman</span>
                </div>
                <h3 className="font-bold text-primary">Sophie Martin</h3>
                <p className="text-stone-400 text-sm">Spécialiste transmission - 12 ans</p>
              </div>
              <div className="text-center">
                <div className="w-24 h-24 bg-stone-100 rounded-full mx-auto mb-3 flex items-center justify-center">
                  <span className="material-symbols-outlined text-4xl text-primary">science</span>
                </div>
                <h3 className="font-bold text-primary">Pierre Laurent</h3>
                <p className="text-stone-400 text-sm">Ingénieur certification - 10 ans</p>
              </div>
            </div>
          </div>

          {/* CTA */}
          <div className="bg-primary text-white rounded-2xl p-8 text-center">
            <h2 className="font-headline text-2xl mb-3">Vous souhaitez faire certifier une pièce ?</h2>
            <p className="text-white/80 mb-6">Contactez notre équipe d'experts pour un devis personnalisé.</p>
            <Link to="/contact" className="inline-block bg-white text-primary px-8 py-3 rounded-full font-bold text-sm uppercase tracking-wider hover:bg-stone-100 transition">
              Contacter un expert
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}