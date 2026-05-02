// components/RefundRequestModal.jsx
import { useState, useEffect } from 'react';
import api from '../services/api';

export default function RefundRequestModal({ order, isOpen, onClose, onSuccess }) {
  const [reason, setReason] = useState('');
  const [reasonDescription, setReasonDescription] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [proofImage, setProofImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [existingRequest, setExistingRequest] = useState(null);
  const [checkingRequest, setCheckingRequest] = useState(true);

  useEffect(() => {
    if (isOpen && order?._id) {
      checkExistingRequest();
    }
  }, [isOpen, order]);

  const checkExistingRequest = async () => {
    setCheckingRequest(true);
    try {
      const response = await api.get(`/refunds/check/${order._id}`);
      if (response.data.hasRequest) {
        setExistingRequest(response.data.request);
      }
    } catch (error) {
      console.error('Erreur vérification demande:', error);
    } finally {
      setCheckingRequest(false);
    }
  };

  const reasons = [
    { value: 'defective', label: 'Produit défectueux', icon: 'build' },
    { value: 'wrong_item', label: 'Produit non conforme', icon: 'info' },
    { value: 'damaged', label: 'Produit endommagé', icon: 'warning' },
    { value: 'not_as_described', label: 'Description non conforme', icon: 'description' },
    { value: 'other', label: 'Autre raison', icon: 'help' }
  ];

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProofImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason || !reasonDescription) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }
    
    setLoading(true);
    
    try {
      let proofImageUrl = null;
      
      if (proofImage) {
  const formData = new FormData();
  formData.append('image', proofImage);
  const uploadRes = await api.post('/upload/refund-proof', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  proofImageUrl = uploadRes.data.url;
  console.log('Image uploadée:', proofImageUrl); // Ajoutez ce log pour vérifier
}
      
      const response = await api.post('/refunds/request', {
        orderId: order._id,
        reason,
        reasonDescription,
        proofImage: proofImageUrl,
        additionalInfo
      });
      
      if (response.data.success) {
        onSuccess();
        onClose();
      }
    } catch (error) {
      console.error('Erreur:', error);
      if (error.response?.data?.existingRequest) {
        setExistingRequest(error.response.data.existingRequest);
        alert('Une demande de remboursement est déjà en cours pour cette commande');
      } else {
        alert(error.response?.data?.message || 'Erreur lors de la demande');
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  // Si une demande existe déjà
  if (existingRequest && !checkingRequest) {
    // Fonctions de style directement dans le JSX
    const getStatusStyle = (status) => {
      switch(status) {
        case 'pending': return 'text-yellow-600 bg-yellow-100';
        case 'approved': return 'text-green-600 bg-green-100';
        case 'rejected': return 'text-red-600 bg-red-100';
        case 'completed': return 'text-blue-600 bg-blue-100';
        default: return 'text-stone-600 bg-stone-100';
      }
    };

    const getStatusIcon = (status) => {
      switch(status) {
        case 'pending': return 'hourglass_empty';
        case 'approved': return 'check_circle';
        case 'rejected': return 'cancel';
        case 'completed': return 'receipt';
        default: return 'info';
      }
    };

    const getStatusTitle = (status) => {
      switch(status) {
        case 'pending': return 'Demande en cours';
        case 'approved': return 'Demande approuvée';
        case 'rejected': return 'Demande refusée';
        case 'completed': return 'Demande traitée';
        default: return 'Demande';
      }
    };

    const getStatusMessage = (status, sellerResponse) => {
      switch(status) {
        case 'pending': return 'Votre demande est en cours d\'examen par le vendeur.';
        case 'approved': return 'Votre remboursement a été approuvé et sera traité sous 48h.';
        case 'rejected': return `Votre demande a été refusée. Raison: ${sellerResponse || 'Non conforme aux conditions'}`;
        default: return '';
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
        <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
          <div className="sticky top-0 bg-white p-5 border-b">
            <div className="flex justify-between items-center">
              <h2 className="font-headline text-xl text-primary">Demande déjà existante</h2>
              <button onClick={onClose} className="text-stone-400">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
          </div>
          <div className="p-6 text-center">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${getStatusStyle(existingRequest.status)}`}>
              <span className="material-symbols-outlined text-2xl">{getStatusIcon(existingRequest.status)}</span>
            </div>
            <h3 className="text-lg font-medium text-primary mb-2">{getStatusTitle(existingRequest.status)}</h3>
            <p className="text-stone-500 text-sm mb-4">{getStatusMessage(existingRequest.status, existingRequest.sellerResponse)}</p>
            {existingRequest.sellerResponse && existingRequest.status === 'rejected' && (
              <div className="bg-red-50 rounded-xl p-3 mb-4">
                <p className="text-sm text-red-600">{existingRequest.sellerResponse}</p>
              </div>
            )}
            <button
              onClick={onClose}
              className="w-full bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-primary/90 transition"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white p-5 border-b">
          <div className="flex justify-between items-center">
            <h2 className="font-headline text-xl text-primary">Demande de remboursement</h2>
            <button onClick={onClose} className="text-stone-400">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <p className="text-sm text-stone-500 mt-1">Commande #{order.orderNumber?.slice(-8)}</p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-stone-50 rounded-xl p-3">
            <p className="text-xs text-stone-400">Montant à rembourser</p>
            <p className="text-xl font-bold text-primary">{order.totalAmount} DA</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-2">
              Raison du remboursement *
            </label>
            <div className="space-y-2">
              {reasons.map(r => (
                <label
                  key={r.value}
                  className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition ${
                    reason === r.value ? 'border-primary bg-primary/5' : 'border-stone-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-4 h-4"
                  />
                  <span className="material-symbols-outlined text-primary text-lg">{r.icon}</span>
                  <span className="flex-1">{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-2">
              Description détaillée *
            </label>
            <textarea
              value={reasonDescription}
              onChange={(e) => setReasonDescription(e.target.value)}
              rows={3}
              className="w-full p-3 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              placeholder="Décrivez précisément le problème..."
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-2">
              Photo justificative
            </label>
            <div className="border-2 border-dashed border-stone-200 rounded-xl p-4 text-center">
              {imagePreview ? (
                <div className="relative">
                  <img src={imagePreview} alt="Preview" className="max-h-48 mx-auto rounded-lg" />
                  <button
                    type="button"
                    onClick={() => {
                      setProofImage(null);
                      setImagePreview(null);
                    }}
                    className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1"
                  >
                    <span className="material-symbols-outlined text-sm">close</span>
                  </button>
                </div>
              ) : (
                <label className="cursor-pointer block">
                  <span className="material-symbols-outlined text-4xl text-stone-400">add_photo_alternate</span>
                  <p className="text-sm text-stone-500 mt-1">Cliquez pour ajouter une photo</p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-2">
              Informations supplémentaires (optionnel)
            </label>
            <textarea
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              rows={2}
              className="w-full p-3 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              placeholder="Numéro de commande, date d'achat, etc."
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-primary text-white py-3 rounded-xl font-medium hover:bg-primary/90 transition disabled:opacity-50"
            >
              {loading ? 'Envoi en cours...' : 'Envoyer la demande'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-stone-200 py-3 rounded-xl hover:bg-stone-50 transition"
            >
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}