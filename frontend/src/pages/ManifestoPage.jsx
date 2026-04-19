import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

export default function ManifestoPage() {
  return (
    <>
      <Navbar />
      <main className="pt-32 pb-20 px-8 max-w-4xl mx-auto">
        <h1 className="font-headline text-5xl text-primary mb-8">Le Manifeste</h1>
        <div className="prose prose-stone max-w-none">
          <p className="text-2xl text-primary italic mb-8">"L'excellence mécanique rencontre l'élégance du design."</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">Notre Vision</h2>
          <p className="text-stone-600 mb-4">Chez Velvet Workshop, nous croyons que chaque pièce automobile mérite d'être traitée avec le même soin qu'une œuvre d'art. Notre plateforme est née de la passion pour l'automobile et de l'exigence de la perfection.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">Notre Mission</h2>
          <p className="text-stone-600 mb-4">Offrir aux passionnés et professionnels un accès privilégié aux meilleures pièces automobiles, tout en garantissant authenticité, qualité et traçabilité.</p>
          
          <h2 className="font-headline text-2xl text-primary mt-8 mb-4">Nos Valeurs</h2>
          <ul className="list-disc pl-6 space-y-2 text-stone-600">
            <li>Authenticité : Chaque pièce est certifiée par nos experts</li>
            <li>Excellence : Une sélection rigoureuse des meilleurs composants</li>
            <li>Passion : Une communauté d'enthousiastes partageant la même exigence</li>
            <li>Innovation : Une plateforme à la pointe de la technologie</li>
          </ul>
        </div>
      </main>
      <Footer />
    </>
  );
}