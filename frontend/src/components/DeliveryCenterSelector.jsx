// components/DeliveryCenterSelector.jsx - Version corrigée
import { useState, useEffect, useCallback } from 'react';
import { getCentersByCommune } from '../data/deliveryCenters';

export default function DeliveryCenterSelector({ commune, onSelect, selectedCenter }) {
  const [centers, setCenters] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadCenters = useCallback(async () => {
    if (!commune) {
      setCenters([]);
      return;
    }
    
    setIsLoading(true);
    // Simulation d'un chargement asynchrone
    await new Promise(resolve => setTimeout(resolve, 300));
    const availableCenters = getCentersByCommune(commune);
    setCenters(availableCenters);
    setIsLoading(false);
  }, [commune]);

  useEffect(() => {
    let isMounted = true;
    
    const load = async () => {
      if (!isMounted) return;
      await loadCenters();
    };
    
    load();
    
    return () => {
      isMounted = false;
    };
  }, [loadCenters]);

  if (!commune) {
    return (
      <div className="bg-amber-50 rounded-xl p-4 text-center">
        <p className="text-sm text-amber-700">Veuillez d'abord sélectionner votre commune</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-stone-50 rounded-xl p-4 text-center">
        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary mx-auto"></div>
        <p className="text-xs text-stone-500 mt-2">Chargement des centres...</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
        Centre de livraison *
      </label>
      <div className="space-y-2">
        {centers.map((center) => (
          <label
            key={center.id}
            className={`flex items-start p-4 rounded-xl border-2 cursor-pointer transition ${
              selectedCenter?.id === center.id
                ? 'border-primary bg-primary/5'
                : 'border-stone-200 hover:border-primary/30'
            }`}
          >
            <input
              type="radio"
              name="deliveryCenter"
              checked={selectedCenter?.id === center.id}
              onChange={() => onSelect(center)}
              className="mt-1 mr-3"
            />
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <p className="font-medium text-primary">{center.name}</p>
                <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                  Certifié
                </span>
              </div>
              <p className="text-sm text-stone-500 mt-1">{center.address}</p>
              <p className="text-xs text-stone-400 mt-1">📞 {center.phone}</p>
            </div>
          </label>
        ))}
      </div>
      <p className="text-[10px] text-stone-400 mt-2">
        ⚡ Retrait dans les centres certifiés Velvet Auto
      </p>
    </div>
  );
}