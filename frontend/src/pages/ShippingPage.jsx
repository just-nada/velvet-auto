import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

export default function ShippingPage() {
  return (
    <>
      <Navbar />
      <main className="pt-32 pb-20 px-8 max-w-4xl mx-auto">
        <h1 className="font-headline text-5xl text-primary mb-8">Shipping &amp; Logistics</h1>
        
        <div className="space-y-12">
          {/* Introduction */}
          <div className="bg-stone-50 p-8 rounded-2xl">
            <p className="text-lg text-stone-600 italic">
              "La livraison de vos précieux composants est une étape que nous traitons avec le plus grand soin. Notre réseau logistique d'exception garantit l'arrivée de vos pièces en parfait état."
            </p>
          </div>

          {/* Delivery Options */}
          <div>
            <h2 className="font-headline text-3xl text-primary mb-6">Options de livraison</h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="border border-stone-200 rounded-xl p-6 hover:shadow-md transition">
                <div className="flex items-center gap-3 mb-4">
                  <span className="material-symbols-outlined text-3xl text-primary">local_shipping</span>
                  <h3 className="font-headline text-xl text-primary">Standard</h3>
                </div>
                <p className="text-stone-500 mb-2">Livraison sous 5 à 7 jours ouvrés</p>
                <p className="text-primary font-bold">À partir de 9,90 €</p>
                <p className="text-xs text-stone-400 mt-2">Gratuit dès 150€ d'achat</p>
              </div>
              
              <div className="border border-stone-200 rounded-xl p-6 hover:shadow-md transition">
                <div className="flex items-center gap-3 mb-4">
                  <span className="material-symbols-outlined text-3xl text-primary">rocket_launch</span>
                  <h3 className="font-headline text-xl text-primary">Express</h3>
                </div>
                <p className="text-stone-500 mb-2">Livraison sous 24h à 48h</p>
                <p className="text-primary font-bold">19,90 €</p>
                <p className="text-xs text-stone-400 mt-2">Pour toute commande passée avant 14h</p>
              </div>
            </div>
          </div>

          {/* International Shipping */}
          <div>
            <h2 className="font-headline text-3xl text-primary mb-6">Livraison internationale</h2>
            <div className="bg-stone-50 rounded-xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="material-symbols-outlined text-3xl text-primary">public</span>
                <h3 className="font-headline text-xl text-primary">Monde entier</h3>
              </div>
              <p className="text-stone-600 mb-4">
                Nous livrons dans plus de 50 pays à travers le monde. Les délais et tarifs varient selon la destination.
              </p>
              <div className="grid sm:grid-cols-2 gap-4 mt-4">
                <div className="flex justify-between border-b border-stone-200 py-2">
                  <span className="text-stone-500">Europe</span>
                  <span className="font-medium">3-5 jours</span>
                  <span className="text-primary">À partir de 19,90€</span>
                </div>
                <div className="flex justify-between border-b border-stone-200 py-2">
                  <span className="text-stone-500">Amérique du Nord</span>
                  <span className="font-medium">5-7 jours</span>
                  <span className="text-primary">À partir de 29,90€</span>
                </div>
                <div className="flex justify-between border-b border-stone-200 py-2">
                  <span className="text-stone-500">Asie</span>
                  <span className="font-medium">5-8 jours</span>
                  <span className="text-primary">À partir de 34,90€</span>
                </div>
                <div className="flex justify-between border-b border-stone-200 py-2">
                  <span className="text-stone-500">Autres destinations</span>
                  <span className="font-medium">7-12 jours</span>
                  <span className="text-primary">Nous contacter</span>
                </div>
              </div>
            </div>
          </div>

          {/* Packaging */}
          <div>
            <h2 className="font-headline text-3xl text-primary mb-6">Emballage Premium</h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-stone-50 rounded-xl p-6">
                <span className="material-symbols-outlined text-4xl text-primary mb-3">package</span>
                <h3 className="font-headline text-xl text-primary mb-2">Protection renforcée</h3>
                <p className="text-stone-500">
                  Chaque pièce est emballée dans un écrin de protection adapté à sa fragilité, avec des matériaux certifiés.
                </p>
              </div>
              <div className="bg-stone-50 rounded-xl p-6">
                <span className="material-symbols-outlined text-4xl text-primary mb-3">verified</span>
                <h3 className="font-headline text-xl text-primary mb-2">Assurance incluse</h3>
                <p className="text-stone-500">
                  Tous nos envois sont assurés contre la perte et les dommages pendant le transport.
                </p>
              </div>
            </div>
          </div>

          {/* Tracking */}
          <div className="bg-primary/5 rounded-2xl p-8 text-center">
            <span className="material-symbols-outlined text-5xl text-primary mb-4">track_changes</span>
            <h2 className="font-headline text-2xl text-primary mb-3">Suivi en temps réel</h2>
            <p className="text-stone-600 mb-4">
              Recevez un lien de suivi par email dès l'expédition de votre commande et suivez votre colis étape par étape.
            </p>
            <Link to="/" className="inline-block bg-primary text-white px-8 py-3 rounded-full font-bold text-sm uppercase tracking-wider hover:bg-stone-800 transition">
              Commander maintenant
            </Link>
          </div>

          {/* FAQ Shipping */}
          <div>
            <h2 className="font-headline text-2xl text-primary mb-6">Questions fréquentes</h2>
            <div className="space-y-4">
              <div className="border-b border-stone-200 pb-4">
                <h3 className="font-bold text-primary mb-2">Quels sont les délais de traitement ?</h3>
                <p className="text-stone-500">Les commandes sont traitées sous 24h ouvrées (hors week-end et jours fériés).</p>
              </div>
              <div className="border-b border-stone-200 pb-4">
                <h3 className="font-bold text-primary mb-2">Puis-je modifier mon adresse de livraison ?</h3>
                <p className="text-stone-500">Oui, contactez notre service client dans les 2h suivant votre commande.</p>
              </div>
              <div className="border-b border-stone-200 pb-4">
                <h3 className="font-bold text-primary mb-2">Que faire en cas de colis endommagé ?</h3>
                <p className="text-stone-500">Refusez le colis et contactez-nous immédiatement. Nous procéderons à un remplacement.</p>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}