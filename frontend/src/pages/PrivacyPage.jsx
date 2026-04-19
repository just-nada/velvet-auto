import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

export default function PrivacyPage() {
  return (
    <>
      <Navbar />
      <main className="pt-32 pb-20 px-8 max-w-4xl mx-auto">
        <h1 className="font-headline text-5xl text-primary mb-8">Politique de Confidentialité</h1>
        <div className="prose prose-stone max-w-none">
          <p className="text-stone-600 mb-6">Dernière mise à jour : 1er janvier 2024</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">1. Collecte des données</h2>
          <p className="text-stone-600 mb-4">Nous collectons les informations que vous nous fournissez lors de votre inscription, de vos commandes et de vos interactions avec la plateforme.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">2. Utilisation des données</h2>
          <p className="text-stone-600 mb-4">Vos données sont utilisées pour traiter vos commandes, améliorer nos services et vous informer des actualités de la plateforme.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">3. Protection des données</h2>
          <p className="text-stone-600 mb-4">Nous mettons en œuvre des mesures de sécurité pour protéger vos informations personnelles.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">4. Cookies</h2>
          <p className="text-stone-600 mb-4">Notre site utilise des cookies pour améliorer votre expérience de navigation.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">5. Vos droits</h2>
          <p className="text-stone-600 mb-4">Conformément au RGPD, vous disposez d'un droit d'accès, de rectification et de suppression de vos données.</p>
        </div>
      </main>
      <Footer />
    </>
  );
}