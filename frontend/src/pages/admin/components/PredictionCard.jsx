export default function PredictionCard({ prediction }) {
  return (
    <div className="bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 shadow-sm border border-primary/10">
      <h3 className="font-headline text-lg text-primary mb-4">Prédictions IA</h3>
      <div className="space-y-4">
        <div>
          <p className="text-xs text-stone-500 uppercase tracking-wider">CA prévu</p>
          <p className="font-headline text-3xl text-primary">{prediction.nextQuarter?.toLocaleString()}€</p>
          <div className="flex items-center gap-2 mt-2 text-emerald-600 text-sm">
            <span className="material-symbols-outlined text-base">trending_up</span>
            +{prediction.growth || 12.4}% vs période précédente
          </div>
        </div>
        <div className="pt-4 border-t border-stone-100">
          <p className="text-xs text-stone-500 uppercase tracking-wider">Top catégorie</p>
          <p className="font-medium">{prediction.topCategory || 'Pièces moteur'}</p>
          <p className="text-xs text-stone-400 mt-1">Croissance estimée: +{prediction.categoryGrowth || 22}%</p>
        </div>
      </div>
    </div>
  );
}