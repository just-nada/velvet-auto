// components/CheckoutModal.jsx - Version avec centres de livraison et paiement simulé
import { useState, useEffect } from 'react';
import api from '../services/api';
import { wilayas, getCommunesByWilaya } from '../data/algeriaData';
import { getCentersByCommune } from '../data/deliveryCenters';
import ReceiptModal from './ReceiptModal';

export default function CheckoutModal({ isOpen, onClose, cart, onSuccess }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [orderData, setOrderData] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [showReceipt, setShowReceipt] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  
  // Formulaire adresse (simplifié)
  const [address, setAddress] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    wilaya: '',
    commune: '',
  });
  
  // Centre de livraison sélectionné
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [availableCenters, setAvailableCenters] = useState([]);
  const [loadingCenters, setLoadingCenters] = useState(false);
  const [communes, setCommunes] = useState([]);
  
  // Méthode de paiement
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [cardDetails, setCardDetails] = useState({
    cardNumber: '',
    cardName: '',
    expiry: '',
    cvv: ''
  });

  // Mettre à jour les centres quand la commune change
  useEffect(() => {
    if (address.commune) {
      setLoadingCenters(true);
      const centers = getCentersByCommune(address.commune);
      setAvailableCenters(centers);
      setSelectedCenter(centers.length > 0 ? centers[0] : null);
      setLoadingCenters(false);
    } else {
      setAvailableCenters([]);
      setSelectedCenter(null);
    }
  }, [address.commune]);

  const formatPhoneNumber = (value) => {
    if (value.startsWith('+213')) {
      let cleaned = value.replace(/\D/g, '');
      if (cleaned.length > 12) cleaned = cleaned.slice(0, 12);
      
      if (cleaned.length <= 4) return '+' + cleaned;
      if (cleaned.length <= 6) return '+' + cleaned.slice(0, 4) + ' ' + cleaned.slice(4);
      if (cleaned.length <= 8) return '+' + cleaned.slice(0, 4) + ' ' + cleaned.slice(4, 6) + ' ' + cleaned.slice(6);
      if (cleaned.length <= 10) return '+' + cleaned.slice(0, 4) + ' ' + cleaned.slice(4, 6) + ' ' + cleaned.slice(6, 8) + ' ' + cleaned.slice(8);
      return '+' + cleaned.slice(0, 4) + ' ' + cleaned.slice(4, 6) + ' ' + cleaned.slice(6, 8) + ' ' + cleaned.slice(8, 10) + ' ' + cleaned.slice(10, 12);
    }
    
    let cleaned = value.replace(/\D/g, '');
    if (cleaned.length > 10) cleaned = cleaned.slice(0, 10);
    
    if (cleaned.length <= 2) return cleaned;
    if (cleaned.length <= 4) return cleaned.slice(0, 2) + ' ' + cleaned.slice(2);
    if (cleaned.length <= 6) return cleaned.slice(0, 2) + ' ' + cleaned.slice(2, 4) + ' ' + cleaned.slice(4);
    if (cleaned.length <= 8) return cleaned.slice(0, 2) + ' ' + cleaned.slice(2, 4) + ' ' + cleaned.slice(4, 6) + ' ' + cleaned.slice(6);
    return cleaned.slice(0, 2) + ' ' + cleaned.slice(2, 4) + ' ' + cleaned.slice(4, 6) + ' ' + cleaned.slice(6, 8) + ' ' + cleaned.slice(8, 10);
  };

  const validateAlgerianPhone = (phone) => {
    const cleanPhone = phone.replace(/\s/g, '');
    
    if (cleanPhone.startsWith('+213')) {
      const afterCode = cleanPhone.slice(4);
      if (afterCode.length === 9 && /^\d+$/.test(afterCode)) {
        const firstDigit = afterCode[0];
        if (firstDigit === '5' || firstDigit === '6' || firstDigit === '7') return true;
      }
      return false;
    }
    
    const localPhone = cleanPhone.replace(/\D/g, '');
    if (localPhone.length === 10) {
      if (localPhone[0] === '0' && (localPhone[1] === '5' || localPhone[1] === '6' || localPhone[1] === '7')) return true;
    }
    return false;
  };

  const normalizePhone = (phone) => {
    return phone.replace(/\s/g, '');
  };

  const validations = {
    firstName: {
      regex: /^[A-Za-z\u0600-\u06FF\u00C0-\u00FF\s]{2,50}$/,
      message: 'Prénom doit contenir 2-50 lettres'
    },
    lastName: {
      regex: /^[A-Za-z\u0600-\u06FF\u00C0-\u00FF\s]{2,50}$/,
      message: 'Nom doit contenir 2-50 lettres'
    },
    phone: {
      message: 'Téléphone invalide (05XXXXXXXX ou +2135XXXXXXXX)',
      validate: validateAlgerianPhone
    },
    wilaya: { required: true, message: 'Veuillez sélectionner une wilaya' },
    commune: { required: true, message: 'Veuillez sélectionner une commune' }
  };

  const handleWilayaChange = (e) => {
    const wilayaCode = parseInt(e.target.value);
    const selectedWilaya = wilayas.find(w => w.code === wilayaCode);
    
    setAddress({ 
      ...address, 
      wilaya: selectedWilaya?.name || '', 
      commune: '' 
    });
    
    if (wilayaCode) {
      const communesList = getCommunesByWilaya(wilayaCode);
      setCommunes(communesList);
    } else {
      setCommunes([]);
    }
  };

  const handleCommuneChange = (e) => {
    const communeName = e.target.value;
    setAddress({ ...address, commune: communeName });
  };

  const handleAddressChange = (e) => {
    const { name, value } = e.target;
    setAddress({ ...address, [name]: value });
  };

  const handleCardChange = (e) => {
    let value = e.target.value;
    const name = e.target.name;
    
    if (name === 'cardNumber') {
      value = value.replace(/\s/g, '').replace(/(\d{4})/g, '$1 ').trim();
      if (value.length > 19) value = value.slice(0, 19);
    }
    if (name === 'expiry') {
      value = value.replace(/\//g, '').replace(/(\d{2})(\d{2})/, '$1/$2');
      if (value.length > 5) value = value.slice(0, 5);
    }
    if (name === 'cvv') {
      if (value.length > 3) value = value.slice(0, 3);
    }
    
    setCardDetails({ ...cardDetails, [name]: value });
  };

  const validateAddress = () => {
    const errors = {};
    let isValid = true;
    
    if (!address.firstName || !validations.firstName.regex.test(address.firstName)) {
      errors.firstName = validations.firstName.message;
      isValid = false;
    }
    if (!address.lastName || !validations.lastName.regex.test(address.lastName)) {
      errors.lastName = validations.lastName.message;
      isValid = false;
    }
    if (!address.phone || !validateAlgerianPhone(address.phone)) {
      errors.phone = validations.phone.message;
      isValid = false;
    }
    if (!address.wilaya) {
      errors.wilaya = validations.wilaya.message;
      isValid = false;
    }
    if (!address.commune) {
      errors.commune = validations.commune.message;
      isValid = false;
    }
    if (!selectedCenter) {
      errors.center = 'Veuillez sélectionner un centre de livraison';
      isValid = false;
    }
    
    setFieldErrors(errors);
    return isValid;
  };

  const validatePayment = () => {
    if (paymentMethod === 'card') {
      const cardNum = cardDetails.cardNumber.replace(/\s/g, '');
      if (cardNum.length !== 16 && cardNum.length !== 0) {
        alert('Numéro de carte invalide (16 chiffres)');
        return false;
      }
      if (!cardDetails.cardName && cardNum.length > 0) {
        alert('Nom sur la carte requis');
        return false;
      }
      if (cardDetails.expiry && cardDetails.expiry.length !== 5 && cardDetails.expiry.length > 0) {
        alert("Date d'expiration invalide (MM/YY)");
        return false;
      }
      if (cardDetails.cvv && cardDetails.cvv.length !== 3 && cardDetails.cvv.length > 0) {
        alert('CVV invalide (3 chiffres)');
        return false;
      }
    }
    return true;
  };

  const simulatePayment = async () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          transactionId: 'SIM-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6),
          cardLast4: cardDetails.cardNumber ? cardDetails.cardNumber.slice(-4) : '0000',
          cardBrand: cardDetails.cardNumber?.startsWith('4') ? 'Visa' : 
                     cardDetails.cardNumber?.startsWith('5') ? 'Mastercard' : 'Carte bancaire',
          date: new Date().toISOString()
        });
      }, 1500);
    });
  };

  const handleSubmitAddress = (e) => {
    e.preventDefault();
    if (validateAddress()) {
      setStep(2);
    }
  };

  // components/CheckoutModal.jsx - Modifiez la fonction handleSubmitPayment

const handleSubmitPayment = async (e) => {
  e.preventDefault();
  if (!validatePayment()) return;
  
  setLoading(true);
  
  try {
    const paymentResult = await simulatePayment();
    
    if (!paymentResult.success) {
      throw new Error('Paiement simulé échoué');
    }
    
    const orderPayload = {
      shippingAddress: {
        firstName: address.firstName,
        lastName: address.lastName,
        phone: normalizePhone(address.phone),
        wilaya: address.wilaya,
        commune: address.commune,
        deliveryCenter: selectedCenter.name,
        deliveryCenterAddress: selectedCenter.address,
        deliveryCenterPhone: selectedCenter.phone,
        deliveryCenterLat: selectedCenter.lat,
        deliveryCenterLng: selectedCenter.lng
      },
      deliveryMethod: 'standard',
      paymentMethod: paymentMethod,
      paymentStatus: 'paid', // ✅ AJOUTER CE CHAMP
      items: cart.items.map(item => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image || '',
        sellerId: item.sellerId,
        sellerName: item.sellerName
      })),
      totalAmount: cart.total,
      paymentDetails: {
        isSimulated: true,
        transactionId: paymentResult.transactionId,
        cardLast4: paymentResult.cardLast4,
        cardBrand: paymentResult.cardBrand,
        paymentDate: paymentResult.date
      }
    };
    
    console.log('📦 Envoi commande:', orderPayload);
    const response = await api.post('/orders/create', orderPayload);
    
    if (response.data) {
      setCompletedOrder(response.data);
      setOrderData(response.data);
      setStep(3);
      setShowReceipt(true);
      
      await api.delete('/cart/clear');
      localStorage.setItem('cartCount', '0');
      window.dispatchEvent(new Event('cartUpdated'));
      
      if (onSuccess) onSuccess(response.data);
    }
  } catch (error) {
    console.error('❌ Erreur création commande:', error);
    alert(error.response?.data?.message || 'Erreur lors de la création de la commande');
  } finally {
    setLoading(false);
  }
};

  const handleClose = () => {
    setStep(1);
    setAddress({ firstName: '', lastName: '', phone: '', wilaya: '', commune: '' });
    setSelectedCenter(null);
    setCardDetails({ cardNumber: '', cardName: '', expiry: '', cvv: '' });
    setFieldErrors({});
    onClose();
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={handleClose}>
      <div className="bg-white rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-stone-100 px-6 py-4 flex justify-between items-center">
          <div>
            <h2 className="font-headline text-xl text-primary">
              {step === 1 && 'Centre de livraison'}
              {step === 2 && 'Paiement sécurisé'}
              {step === 3 && 'Commande confirmée'}
            </h2>
            <p className="text-xs text-stone-400 mt-1">
              {step === 1 && 'Étape 1/3'}
              {step === 2 && 'Étape 2/3'}
              {step === 3 && 'Étape 3/3'}
            </p>
          </div>
          <button onClick={handleClose} className="w-8 h-8 rounded-full hover:bg-stone-100 transition flex items-center justify-center">
            <span className="material-symbols-outlined text-stone-400">close</span>
          </button>
        </div>

        <div className="p-6">
          {/* Étape 1: Centre de livraison */}
          {step === 1 && (
            <form onSubmit={handleSubmitAddress} className="space-y-5">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-amber-600">info</span>
                  <div>
                    <p className="text-sm font-medium text-amber-800">Livraison en point relais</p>
                    <p className="text-xs text-amber-700 mt-1">
                      Retirez votre commande dans l'un de nos centres certifiés Velvet Auto
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Prénom *</label>
                  <input
                    type="text"
                    name="firstName"
                    value={address.firstName}
                    onChange={handleAddressChange}
                    className={`w-full bg-stone-50 rounded-lg p-3 border focus:ring-2 focus:ring-primary/40 outline-none ${
                      fieldErrors.firstName ? 'border-red-500 bg-red-50' : 'border-stone-200'
                    }`}
                    placeholder="Ex: Mohamed"
                  />
                  {fieldErrors.firstName && <p className="text-red-500 text-xs mt-1">{fieldErrors.firstName}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Nom *</label>
                  <input
                    type="text"
                    name="lastName"
                    value={address.lastName}
                    onChange={handleAddressChange}
                    className={`w-full bg-stone-50 rounded-lg p-3 border focus:ring-2 focus:ring-primary/40 outline-none ${
                      fieldErrors.lastName ? 'border-red-500 bg-red-50' : 'border-stone-200'
                    }`}
                    placeholder="Ex: Benali"
                  />
                  {fieldErrors.lastName && <p className="text-red-500 text-xs mt-1">{fieldErrors.lastName}</p>}
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Téléphone *</label>
                <input
                  type="tel"
                  name="phone"
                  value={address.phone}
                  onChange={(e) => {
                    const formatted = formatPhoneNumber(e.target.value);
                    handleAddressChange({ target: { name: 'phone', value: formatted } });
                  }}
                  placeholder="05 XX XX XX XX"
                  className={`w-full bg-stone-50 rounded-lg p-3 border focus:ring-2 focus:ring-primary/40 outline-none ${
                    fieldErrors.phone ? 'border-red-500 bg-red-50' : 'border-stone-200'
                  }`}
                />
                {fieldErrors.phone && <p className="text-red-500 text-xs mt-1">{fieldErrors.phone}</p>}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Wilaya *</label>
                  <select
                    value={address.wilaya}
                    onChange={handleWilayaChange}
                    className={`w-full bg-stone-50 rounded-lg p-3 border focus:ring-2 focus:ring-primary/40 outline-none ${
                      fieldErrors.wilaya ? 'border-red-500 bg-red-50' : 'border-stone-200'
                    }`}
                  >
                    <option value="">Sélectionnez une wilaya</option>
                    {wilayas.map(w => <option key={w.code} value={w.code}>{w.name}</option>)}
                  </select>
                  {fieldErrors.wilaya && <p className="text-red-500 text-xs mt-1">{fieldErrors.wilaya}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Commune *</label>
                  <select
                    value={address.commune}
                    onChange={handleCommuneChange}
                    disabled={!address.wilaya}
                    className={`w-full bg-stone-50 rounded-lg p-3 border focus:ring-2 focus:ring-primary/40 outline-none ${
                      fieldErrors.commune ? 'border-red-500 bg-red-50' : 'border-stone-200'
                    } ${!address.wilaya ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <option value="">Sélectionnez une commune</option>
                    {communes.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {fieldErrors.commune && <p className="text-red-500 text-xs mt-1">{fieldErrors.commune}</p>}
                </div>
              </div>

              {/* Centres de livraison disponibles */}
              {address.commune && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                    Centre de livraison *
                  </label>
                  {loadingCenters ? (
                    <div className="bg-stone-50 rounded-xl p-4 text-center">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary mx-auto"></div>
                      <p className="text-xs text-stone-500 mt-2">Chargement des centres...</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {availableCenters.map((center) => (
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
                            onChange={() => setSelectedCenter(center)}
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
                      {availableCenters.length === 0 && (
                        <div className="bg-red-50 rounded-xl p-4 text-center">
                          <p className="text-sm text-red-600">
                            Aucun centre de livraison disponible dans cette commune
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  {fieldErrors.center && <p className="text-red-500 text-xs mt-1">{fieldErrors.center}</p>}
                  <p className="text-[10px] text-stone-400 mt-2">
                    ⚡ Retrait dans les centres certifiés Velvet Auto
                  </p>
                </div>
              )}
              
              <button
                type="submit"
                disabled={!address.commune || availableCenters.length === 0}
                className="w-full bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition disabled:opacity-50"
              >
                Continuer vers le paiement
              </button>
            </form>
          )}

          {/* Étape 2: Paiement avec simulation */}
          {step === 2 && (
            <form onSubmit={handleSubmitPayment} className="space-y-5">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-blue-600">credit_card</span>
                  <div>
                    <p className="text-sm font-medium text-blue-800">Paiement simulé</p>
                    <p className="text-xs text-blue-700 mt-1">Utilisez 4242 4242 4242 4242 comme numéro de test</p>
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">Moyen de paiement</label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 transition ${
                      paymentMethod === 'card' ? 'border-primary bg-primary/5' : 'border-stone-200'
                    }`}
                  >
                    <span className="material-symbols-outlined">credit_card</span>
                    <span className="text-sm">Carte</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('edahabia')}
                    className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 transition ${
                      paymentMethod === 'edahabia' ? 'border-primary bg-primary/5' : 'border-stone-200'
                    }`}
                  >
                    <span className="material-symbols-outlined">account_balance_wallet</span>
                    <span className="text-sm">Edahabia</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('baridimob')}
                    className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 transition ${
                      paymentMethod === 'baridimob' ? 'border-primary bg-primary/5' : 'border-stone-200'
                    }`}
                  >
                    <span className="material-symbols-outlined">smartphone</span>
                    <span className="text-sm">BaridiMob</span>
                  </button>
                </div>
              </div>
              
              {paymentMethod === 'card' && (
                <div className="space-y-4 bg-stone-50 p-5 rounded-xl">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Numéro de carte</label>
                    <input
                      type="text"
                      name="cardNumber"
                      value={cardDetails.cardNumber}
                      onChange={handleCardChange}
                      placeholder="4242 4242 4242 4242"
                      className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Nom sur la carte</label>
                    <input
                      type="text"
                      name="cardName"
                      value={cardDetails.cardName}
                      onChange={handleCardChange}
                      placeholder="MOHAMED BENALI"
                      className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Date d'expiration</label>
                      <input
                        type="text"
                        name="expiry"
                        value={cardDetails.expiry}
                        onChange={handleCardChange}
                        placeholder="MM/YY"
                        className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">CVV</label>
                      <input
                        type="password"
                        name="cvv"
                        value={cardDetails.cvv}
                        onChange={handleCardChange}
                        placeholder="123"
                        className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
              
              {paymentMethod === 'edahabia' && (
                <div className="bg-stone-50 p-5 rounded-xl space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Numéro de compte Edahabia</label>
                    <input
                      type="text"
                      placeholder="1234 5678 9012 3456"
                      className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Code secret</label>
                    <input
                      type="password"
                      placeholder="••••"
                      className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                    />
                  </div>
                  <p className="text-xs text-stone-400 text-center">Paiement sécurisé par Algérie Poste (simulé)</p>
                </div>
              )}
              
              {paymentMethod === 'baridimob' && (
                <div className="bg-stone-50 p-5 rounded-xl space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Numéro de téléphone</label>
                    <input
                      type="tel"
                      placeholder="05 XX XX XX XX"
                      className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Code de confirmation</label>
                    <input
                      type="password"
                      placeholder="••••"
                      className="w-full bg-white rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none"
                    />
                  </div>
                  <p className="text-xs text-stone-400 text-center">Un code de validation sera envoyé par SMS (simulé)</p>
                </div>
              )}
              
              <div className="bg-primary/5 rounded-xl p-4">
                <div className="flex justify-between items-center">
                  <span className="text-stone-600">Total à payer</span>
                  <span className="text-2xl font-bold text-primary">{formatPrice(cart.total)} DA</span>
                </div>
              </div>
              
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Traitement en cours...
                  </>
                ) : (
                  `Payer ${formatPrice(cart.total)} DA`
                )}
              </button>
              
              <p className="text-[10px] text-stone-400 text-center mt-4">
                Mode simulation - Aucun débit réel n'est effectué
              </p>
            </form>
          )}

          {/* Étape 3: Confirmation */}
          {step === 3 && orderData && (
            <div className="text-center space-y-6">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-3xl text-green-600">check_circle</span>
              </div>
              
              <div>
                <h3 className="text-2xl font-headline text-primary">Commande confirmée !</h3>
                <p className="text-stone-500 mt-2">Merci pour votre confiance</p>
              </div>
              
              <div className="bg-stone-50 rounded-xl p-4 text-left space-y-2">
                <div className="flex justify-between">
                  <span className="text-stone-500">Numéro de commande</span>
                  <span className="font-mono font-medium">#{orderData.orderNumber || orderData._id?.slice(-8)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Montant total</span>
                  <span className="font-bold text-primary">{formatPrice(orderData.totalAmount)} DA</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Mode de paiement</span>
                  <span className="capitalize">
                    {paymentMethod === 'card' ? 'Carte bancaire' : 
                     paymentMethod === 'edahabia' ? 'Edahabia' : 'BaridiMob'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Centre de retrait</span>
                  <span className="font-medium text-primary">{selectedCenter?.name}</span>
                </div>
                <div className="mt-2 pt-2 border-t">
                  <p className="text-xs text-stone-500">{selectedCenter?.address}</p>
                  <p className="text-xs text-stone-500">📞 {selectedCenter?.phone}</p>
                </div>
              </div>
              
              <div className="bg-amber-50 rounded-xl p-4">
                <p className="text-sm text-amber-700">
                  📦 Votre commande sera disponible au centre de retrait sous 24-48h
                </p>
              </div>
              
              <div className="flex gap-3">
                <button onClick={handleClose} className="flex-1 py-3 border border-primary text-primary rounded-xl font-medium hover:bg-primary/5 transition">
                  Fermer
                </button>
                <button
                  onClick={() => {
                    handleClose();
                    window.location.href = '/client/orders';
                  }}
                  className="flex-1 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition"
                >
                  Voir mes commandes
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showReceipt && completedOrder && (
        <ReceiptModal isOpen={showReceipt} onClose={() => setShowReceipt(false)} order={completedOrder} />
      )}
    </div>
  );
}