// components/ReportSellerModal.jsx
import { useState } from 'react';
import api from '../services/api';

export default function ReportSellerModal({ isOpen, onClose, sellerId, sellerName, orderId, onSuccess }) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason) {
      setError('Veuillez sélectionner un motif');
      return;
    }
    if (!description.trim()) {
      setError('Veuillez décrire le problème');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/reports/seller', {
        sellerId,
        sellerName,
        orderId,
        reason,
        description
      });
      onSuccess && onSuccess();
      onClose();
    } catch (err) {
      console.error('Erreur signalement:', err);
      setError(err.response?.data?.message || 'Erreur lors de l\'envoi du signalement');
    } finally {
      setSubmitting(false);
    }
  };

  const reasons = [
    'Produit non conforme',
    'Délai de livraison trop long',
    'Mauvaise communication',
    'Produit endommagé',
    'Service après-vente insatisfaisant',
    'Autre'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full mx-4 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-headline text-xl text-primary">Signaler le vendeur</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <p className="text-sm text-stone-500 mb-4">Vous signalez : <span className="font-medium">{sellerName}</span></p>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm text-stone-500 mb-2">Motif</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
              required
            >
              <option value="">Sélectionnez un motif</option>
              {reasons.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="mb-4">
            <label className="block text-sm text-stone-500 mb-2">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none resize-none"
              placeholder="Décrivez le problème en détail..."
              required
            />
          </div>
          {error && (
            <div className="mb-4 text-red-500 text-sm">{error}</div>
          )}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-stone-700 transition disabled:opacity-50"
            >
              {submitting ? 'Envoi...' : 'Envoyer le signalement'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-stone-200 py-2.5 rounded-xl hover:bg-stone-50 transition"
            >
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}