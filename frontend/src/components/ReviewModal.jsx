// components/ReviewModal.jsx
import { useState } from 'react';
import api from '../services/api';

export default function ReviewModal({ isOpen, onClose, product, orderId, onSuccess }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');   // ✅ correction ici
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating) {
      setError('Veuillez sélectionner une note');
      return;
    }
    if (!comment.trim()) {
      setError('Veuillez écrire un commentaire');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/reviews', {
        productId: product.productId || product._id,
        orderId,
        rating,
        comment
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Erreur envoi avis:', err);
      setError(err.response?.data?.message || 'Erreur lors de l\'envoi de l\'avis');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full mx-4 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-headline text-xl text-primary">Laisser un avis</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="mb-4">
          <p className="text-sm font-medium">{product.name}</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm text-stone-500 mb-2">Note</label>
            <div className="flex gap-2">
              {[1,2,3,4,5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="focus:outline-none"
                >
                  <span className={`text-2xl ${star <= rating ? 'text-yellow-400' : 'text-stone-300'}`}>★</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-sm text-stone-500 mb-2">Commentaire</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none resize-none"
              placeholder="Partagez votre expérience..."
              required
            />
          </div>
          {error && <div className="mb-4 text-red-500 text-sm">{error}</div>}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-primary text-white py-2.5 rounded-xl font-medium hover:bg-stone-700 transition disabled:opacity-50"
            >
              {submitting ? 'Envoi...' : 'Envoyer l\'avis'}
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