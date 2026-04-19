import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

export default function TermsPage() {
  return (
    <>
      <Navbar />
      <main className="pt-32 pb-20 px-8 max-w-4xl mx-auto">
        <h1 className="font-headline text-5xl text-primary mb-8">Conditions Générales</h1>
        <div className="prose prose-stone max-w-none">
          <p className="text-stone-600 mb-6">Dernière mise à jour : 1er janvier 2024</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">1. Présentation du site</h2>
          <p className="text-stone-600 mb-4">Bienvenue sur Velvet Workshop, la plateforme de commerce électronique dédiée aux pièces automobiles d'exception.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">2. Conditions générales d'utilisation</h2>
          <p className="text-stone-600 mb-4">En utilisant notre site, vous acceptez pleinement les présentes conditions générales.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">3. Produits et services</h2>
          <p className="text-stone-600 mb-4">Velvet Workshop propose une marketplace où les professionnels et particuliers peuvent acheter et vendre des pièces automobiles.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">4. Commandes et paiements</h2>
          <p className="text-stone-600 mb-4">Les paiements sont sécurisés via Stripe. Les commandes sont traitées dans un délai de 48h.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">5. Livraison</h2>
          <p className="text-stone-600 mb-4">La livraison est assurée par nos partenaires logistiques. Les délais varient selon la destination.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">6. Retours et garanties</h2>
          <p className="text-stone-600 mb-4">Vous disposez de 14 jours pour exercer votre droit de rétractation. Les pièces doivent être retournées dans leur emballage d'origine.</p>
        </div>
      </main>
      <Footer />
    </>
  );
}