// components/ReceiptModal.jsx
import { useRef } from 'react';
import { wilayas } from '../data/algeriaData';

export default function ReceiptModal({ isOpen, onClose, order }) {
  const receiptRef = useRef(null);

  if (!isOpen || !order) return null;

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('fr-DZ', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);
  };

  const getWilayaName = (wilayaCode) => {
    if (!wilayaCode) return '';
    const wilaya = wilayas.find(w => w.code === parseInt(wilayaCode));
    return wilaya ? wilaya.name : wilayaCode;
  };

  const handlePrint = () => {
    const printContent = receiptRef.current.innerHTML;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Reçu de commande #${order.orderNumber}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            .receipt { max-width: 800px; margin: 0 auto; border: 1px solid #ddd; padding: 20px; }
            .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
            .logo { font-size: 24px; font-weight: bold; color: #745757; }
            .title { text-align: center; font-size: 18px; font-weight: bold; margin: 20px 0; }
            .info-row { display: flex; justify-content: space-between; margin-bottom: 10px; }
            .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .table th { background-color: #f2f2f2; }
            .total { text-align: right; font-size: 18px; font-weight: bold; margin-top: 20px; }
            .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="receipt">
            ${printContent}
          </div>
          <script>
            window.onload = function() { window.print(); setTimeout(function() { window.close(); }, 500); }
          <\/script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleDownload = () => {
    const content = receiptRef.current.innerHTML;
    const blob = new Blob([`
      <html>
        <head>
          <title>Reçu de commande #${order.orderNumber}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            .receipt { max-width: 800px; margin: 0 auto; border: 1px solid #ddd; padding: 20px; }
            .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
            .logo { font-size: 24px; font-weight: bold; color: #745757; }
            .title { text-align: center; font-size: 18px; font-weight: bold; margin: 20px 0; }
            .info-row { display: flex; justify-content: space-between; margin-bottom: 10px; }
            .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .table th { background-color: #f2f2f2; }
            .total { text-align: right; font-size: 18px; font-weight: bold; margin-top: 20px; }
            .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="receipt">
            ${content}
          </div>
        </body>
      </html>
    `], { type: 'text/html' });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recu_commande_${order.orderNumber}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-3xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-stone-100 px-6 py-4 flex justify-between items-center">
          <h2 className="font-headline text-xl text-primary">Reçu de commande</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-stone-100 transition flex items-center justify-center">
            <span className="material-symbols-outlined text-stone-400">close</span>
          </button>
        </div>

        <div className="p-6" ref={receiptRef}>
          {/* En-tête du reçu */}
          <div className="text-center border-b border-stone-200 pb-6 mb-6">
            <div className="text-3xl font-headline italic text-primary mb-2">VELVET WORKSHOP</div>
            <p className="text-sm text-stone-500">Pièces automobiles d'exception</p>
            <p className="text-xs text-stone-400 mt-2">N° RC: 123456789 - NIF: 00123456789</p>
            <p className="text-xs text-stone-400">Adresse: 123, Rue des Ateliers, Alger, Algérie</p>
            <p className="text-xs text-stone-400">Tel: +213 5XX XX XX XX - Email: contact@velvetworkshop.com</p>
          </div>

          {/* Titre */}
          <div className="text-center mb-6">
            <h1 className="text-xl font-bold text-primary">REÇU DE COMMANDE</h1>
            <p className="text-sm text-stone-500">Facture proforma / Acompte</p>
          </div>

          {/* Infos commande */}
          <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-stone-50 rounded-lg">
            <div>
              <p className="text-xs text-stone-400">Numéro de commande</p>
              <p className="font-mono font-bold">#{order.orderNumber}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400">Date</p>
              <p className="font-medium">{formatDate(order.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400">Statut</p>
              <p className="font-medium text-green-600">Payée / Confirmée</p>
            </div>
            <div>
              <p className="text-xs text-stone-400">Mode de paiement</p>
              <p className="font-medium capitalize">{order.paymentMethod || 'Carte bancaire'}</p>
            </div>
          </div>

          {/* Infos client */}
          {order.shippingAddress && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg">
              <h3 className="font-semibold text-primary mb-2">Informations client</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-stone-400">Nom complet</p>
                  <p>{order.shippingAddress.firstName} {order.shippingAddress.lastName}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-400">Téléphone</p>
                  <p>{order.shippingAddress.phone}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-stone-400">Adresse de livraison</p>
                  <p>{order.shippingAddress.street}, {order.shippingAddress.commune}, {getWilayaName(order.shippingAddress.wilayaCode)}</p>
                </div>
              </div>
            </div>
          )}

          {/* Articles commandés */}
          <table className="w-full border-collapse mb-6">
            <thead>
              <tr className="bg-stone-100">
                <th className="border border-stone-200 p-2 text-left text-xs font-bold">Désignation</th>
                <th className="border border-stone-200 p-2 text-center text-xs font-bold">Qté</th>
                <th className="border border-stone-200 p-2 text-right text-xs font-bold">Prix unitaire</th>
                <th className="border border-stone-200 p-2 text-right text-xs font-bold">Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items?.map((item, idx) => (
                <tr key={idx}>
                  <td className="border border-stone-200 p-2 text-sm">{item.name}</td>
                  <td className="border border-stone-200 p-2 text-center text-sm">{item.quantity}</td>
                  <td className="border border-stone-200 p-2 text-right text-sm">{formatPrice(item.price)} DA</td>
                  <td className="border border-stone-200 p-2 text-right text-sm font-medium">{formatPrice(item.price * item.quantity)} DA</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totaux */}
          <div className="flex justify-end mb-6">
            <div className="w-64">
              <div className="flex justify-between py-2">
                <span className="text-stone-600">Sous-total</span>
                <span>{formatPrice(order.totalAmount)} DA</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-stone-600">Livraison</span>
                <span className="text-green-600">Offerte</span>
              </div>
              <div className="flex justify-between py-2 border-t border-stone-200 font-bold text-lg">
                <span>Total TTC</span>
                <span className="text-primary">{formatPrice(order.totalAmount)} DA</span>
              </div>
            </div>
          </div>

          {/* Mentions légales */}
          <div className="text-center text-[10px] text-stone-400 border-t border-stone-200 pt-4 mt-4">
            <p>Merci de votre confiance !</p>
            <p>Ce document fait office de reçu et de preuve d'achat.</p>
            <p>Garantie légale de conformité de 2 ans - Droit de rétractation de 14 jours</p>
            <p className="mt-2">Reçu généré le {formatDate(new Date())}</p>
          </div>
        </div>

        {/* Boutons d'action */}
        <div className="sticky bottom-0 bg-white border-t border-stone-100 px-6 py-4 flex gap-3">
          <button
            onClick={handlePrint}
            className="flex-1 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined">print</span>
            Imprimer
          </button>
          <button
            onClick={handleDownload}
            className="flex-1 py-2.5 border border-stone-200 text-stone-600 rounded-xl font-medium hover:bg-stone-50 transition flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined">download</span>
            Télécharger
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 border border-stone-200 text-stone-600 rounded-xl font-medium hover:bg-stone-50 transition"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}