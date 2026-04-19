import { useState } from 'react';

export default function PayoutModal({ seller, isOpen, onClose, onConfirm }) {
  const [amount, setAmount] = useState('');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!amount || parseFloat(amount) <= 0) {
      alert('Veuillez entrer un montant valide');
      return;
    }
    onConfirm(seller._id, parseFloat(amount));
    setAmount('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center p-5 border-b">
          <h2 className="font-headline text-2xl text-primary">Paiement vendeur</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <p className="text-sm text-stone-500 mb-1">Vendeur</p>
            <p className="font-medium">{seller.name}</p>
          </div>
          <div>
            <p className="text-sm text-stone-500 mb-1">Gains disponibles</p>
            <p className="font-headline text-2xl text-primary">{seller.sellerInfo?.totalEarnings?.toLocaleString() || 0}€</p>
          </div>
          <div>
            <label className="block text-sm text-stone-500 mb-1">Montant à payer (€)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
            />
          </div>
          <button
            onClick={handleSubmit}
            className="w-full py-3 bg-primary text-white rounded-xl font-bold hover:bg-stone-700 transition"
          >
            Effectuer le paiement
          </button>
        </div>
      </div>
    </div>
  );
}