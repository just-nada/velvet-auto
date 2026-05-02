// data/deliveryCenters.js - Version corrigée
export const deliveryCenters = {
  'Alger Centre': [
    { id: 'alg1', name: 'Centre Alger Centre', address: '1 Rue Didouche Mourad, Alger Centre', phone: '021 63 00 01', lat: 36.776, lng: 3.058 },
    { id: 'alg2', name: 'Agence Bab El Oued', address: 'Rue Hassiba Ben Bouali, Bab El Oued', phone: '021 62 00 02', lat: 36.791, lng: 3.050 },
    { id: 'alg3', name: 'Agence Hydra', address: '12 Boulevard Colonel Bougara, Hydra', phone: '021 69 00 03', lat: 36.746, lng: 3.025 }
  ],
  'Oran': [
    { id: 'orn1', name: 'Centre Oran Centre', address: 'Boulevard de la Soummam, Oran', phone: '041 33 00 01', lat: 35.697, lng: -0.631 },
    { id: 'orn2', name: 'Agence Sidi El Houari', address: 'Rue du 19 Juin, Sidi El Houari', phone: '041 34 00 02', lat: 35.706, lng: -0.651 }
  ],
  'Constantine': [
    { id: 'cns1', name: 'Centre Constantine', address: 'Rue Larbi Ben M\'hidi, Constantine', phone: '031 33 00 01', lat: 36.365, lng: 6.614 }
  ],
  'Annaba': [
    { id: 'ann1', name: 'Centre Annaba', address: 'Boulevard du 1er Novembre, Annaba', phone: '038 23 00 01', lat: 36.900, lng: 7.750 }
  ],
  'Blida': [
    { id: 'bli1', name: 'Centre Blida', address: 'Rue Frères Aouni, Blida', phone: '025 43 00 01', lat: 36.470, lng: 2.828 }
  ],
  'Sétif': [
    { id: 'set1', name: 'Centre Sétif', address: 'Boulevard de l\'ALN, Sétif', phone: '036 53 00 01', lat: 36.191, lng: 5.409 }
  ],
  'Tizi Ouzou': [
    { id: 'tiz1', name: 'Centre Tizi Ouzou', address: 'Rue Colonel Oufella, Tizi Ouzou', phone: '026 21 00 01', lat: 36.715, lng: 4.053 }
  ],
  'Béjaïa': [
    { id: 'bja1', name: 'Centre Béjaïa', address: 'Boulevard Amirouche, Béjaïa', phone: '034 21 00 01', lat: 36.750, lng: 5.083 }
  ]
};

// Centre par défaut (supprimé getDefaultCenter qui n'était pas utilisé)
export const getCentersByCommune = (commune) => {
  // Chercher la commune dans les données
  for (const [key, centers] of Object.entries(deliveryCenters)) {
    if (commune.includes(key) || key.includes(commune)) {
      return centers;
    }
  }
  
  // Retourner un centre générique si non trouvé
  return [{
    id: `default_${commune.replace(/\s/g, '_')}`,
    name: `Centre ${commune}`,
    address: `${commune}, Wilaya correspondante`,
    phone: 'A contacter',
    lat: 0,
    lng: 0
  }];
};