// pages/client/Shipping.jsx - Version complète avec intégration commande
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ClientLayout from './ClientLayout';
import api from '../../services/api';
import { wilayas, getCommunesByWilaya, getPostalCodeByCommune } from '../../data/algeriaData';

export default function Shipping() {
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deliveryMethod, setDeliveryMethod] = useState('standard');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [cartItems, setCartItems] = useState([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [communes, setCommunes] = useState([]);
  const [shippingFees, setShippingFees] = useState({ total: 0, estimatedDays: '5-7 jours' });
  const [processingOrder, setProcessingOrder] = useState(false);
  
  const [newAddress, setNewAddress] = useState({
    name: '',
    firstName: '',
    lastName: '',
    phone: '',
    street: '',
    wilaya: '',
    commune: '',
    postalCode: '',
    isDefault: false
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/auth');
      return;
    }
    fetchAddresses();
    fetchCart();
  }, [navigate]);

  useEffect(() => {
    if (selectedAddress?.wilaya) {
      calculateShippingFees();
    }
  }, [deliveryMethod, selectedAddress]);

  const fetchCart = async () => {
    try {
      const response = await api.get('/cart');
      setCartItems(response.data.items || []);
      const total = response.data.items?.reduce((sum, item) => sum + (item.price * item.quantity), 0) || 0;
      setCartTotal(total);
    } catch (error) {
      console.error('Erreur chargement panier:', error);
    }
  };

  const fetchAddresses = async () => {
    try {
      const addrRes = await api.get('/shipping/addresses');
      setAddresses(addrRes.data);
      const defaultAddr = addrRes.data.find(a => a.isDefault);
      setSelectedAddress(defaultAddr || addrRes.data[0]);
    } catch (err) {
      console.error('Erreur chargement adresses:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateShippingFees = async () => {
    if (!selectedAddress?.wilaya) return;
    
    try {
      const response = await api.post('/shipping/calculate', {
        wilaya: selectedAddress.wilaya,
        deliveryMethod
      });
      setShippingFees(response.data);
    } catch (error) {
      console.error('Erreur calcul frais:', error);
    }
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

  const handleWilayaChange = (e) => {
    const wilayaCode = parseInt(e.target.value);
    setNewAddress({ ...newAddress, wilaya: wilayaCode, commune: '', postalCode: '' });
    
    if (wilayaCode) {
      const communesList = getCommunesByWilaya(wilayaCode);
      setCommunes(communesList);
    } else {
      setCommunes([]);
    }
  };

  const handleCommuneChange = (e) => {
    const communeName = e.target.value;
    const wilayaCode = newAddress.wilaya;
    const postalCode = getPostalCodeByCommune(wilayaCode, communeName);
    
    setNewAddress({ ...newAddress, commune: communeName, postalCode: postalCode || '' });
  };

  const validateAddress = () => {
    const errors = {};
    let isValid = true;
    
    if (!newAddress.name) { errors.name = 'Nom de l\'adresse requis'; isValid = false; }
    if (!newAddress.firstName) { errors.firstName = 'Prénom requis'; isValid = false; }
    if (!newAddress.lastName) { errors.lastName = 'Nom requis'; isValid = false; }
    if (!newAddress.phone || !validateAlgerianPhone(newAddress.phone)) {
      errors.phone = 'Téléphone invalide (05XXXXXXXX ou +2135XXXXXXXX)';
      isValid = false;
    }
    if (!newAddress.street || newAddress.street.length < 5) {
      errors.street = 'Adresse requise (minimum 5 caractères)';
      isValid = false;
    }
    if (!newAddress.wilaya) { errors.wilaya = 'Wilaya requise'; isValid = false; }
    if (!newAddress.commune) { errors.commune = 'Commune requise'; isValid = false; }
    
    setFieldErrors(errors);
    return isValid;
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!validateAddress()) return;
    
    setSaving(true);
    try {
      const selectedWilaya = wilayas.find(w => w.code === parseInt(newAddress.wilaya));
      const addressToSend = {
        ...newAddress,
        wilaya: selectedWilaya?.name || newAddress.wilaya,
        wilayaCode: newAddress.wilaya
      };
      const response = await api.post('/shipping/addresses', addressToSend);
      setAddresses([...addresses, response.data]);
      setSelectedAddress(response.data);
      setShowAddressForm(false);
      setNewAddress({
        name: '', firstName: '', lastName: '', phone: '', street: '', wilaya: '', commune: '', postalCode: '', isDefault: false
      });
      setCommunes([]);
    } catch (err) {
      console.error('Erreur ajout adresse:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addressId) => {
    try {
      await api.put(`/shipping/addresses/${addressId}/default`);
      setAddresses(addresses.map(addr => ({ ...addr, isDefault: addr._id === addressId })));
      setSelectedAddress(addresses.find(a => a._id === addressId));
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    if (window.confirm('Supprimer cette adresse ?')) {
      try {
        await api.delete(`/shipping/addresses/${addressId}`);
        const newAddresses = addresses.filter(a => a._id !== addressId);
        setAddresses(newAddresses);
        if (selectedAddress?._id === addressId) {
          setSelectedAddress(newAddresses[0]);
        }
      } catch (err) {
        console.error('Erreur suppression:', err);
      }
    }
  };

  // Dans Shipping.jsx, modifiez handlePlaceOrder :

const handlePlaceOrder = async () => {
  if (!selectedAddress) {
    alert('Veuillez sélectionner une adresse de livraison');
    return;
  }
  
  if (cartItems.length === 0) {
    alert('Votre panier est vide');
    return;
  }
  
  setProcessingOrder(true);
  
  try {
    const orderData = {
      shippingAddress: {
        name: selectedAddress.name,
        firstName: selectedAddress.firstName,
        lastName: selectedAddress.lastName,
        phone: selectedAddress.phone,
        street: selectedAddress.street,
        commune: selectedAddress.commune,
        wilaya: selectedAddress.wilaya,
        postalCode: selectedAddress.postalCode
      },
      deliveryMethod,
      paymentMethod,
      items: cartItems.map(item => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
        sellerId: item.sellerId,
        sellerName: item.sellerName
      })),
      totalAmount: cartTotal + shippingFees.total
    };
    
    console.log('📦 Création commande:', orderData);
    const response = await api.post('/orders/create', orderData);
    
    console.log('✅ Réponse:', response.data);
    
    if (response.data && response.data._id) {
      // ✅ Rediriger vers la page de confirmation
      navigate(`/client/order-confirmation/${response.data._id}`);
    } else {
      throw new Error('ID commande non reçu');
    }
  } catch (error) {
    console.error('❌ Erreur création commande:', error);
    alert(error.response?.data?.message || 'Erreur lors de la création de la commande');
  } finally {
    setProcessingOrder(false);
  }
};

  const deliveryMethods = [
    { id: 'standard', name: 'Livraison Standard', description: 'Livraison sous 5-7 jours ouvrés', price: 0, icon: 'package', estimated: '5-7 jours' },
    { id: 'express', name: 'Livraison Express', description: 'Livraison prioritaire sous 24-48h', price: 450, icon: 'bolt', estimated: '24-48h', premium: true },
    { id: 'concierge', name: 'Service Concierge', description: 'Livraison personnalisée avec assistance', price: 1200, icon: 'concierge', estimated: '24h', premium: true }
  ];

  const formatPrice = (price) => new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);

  if (loading) {
    return (
      <ClientLayout>
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <p className="text-stone-500 mt-4">Chargement de vos adresses...</p>
        </div>
      </ClientLayout>
    );
  }

  return (
    <ClientLayout>
      <div>
        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-headline italic text-primary">Livraison</h1>
          <div className="flex items-center gap-2 mt-2">
            <div className="w-8 h-px bg-primary/30"></div>
            <p className="text-sm text-stone-400">Gérez vos adresses et choisissez votre mode de livraison</p>
            <div className="w-8 h-px bg-primary/30"></div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column - Addresses */}
          <div className="lg:col-span-7 space-y-6">
            <section>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-headline text-primary">Mes adresses</h2>
                <button onClick={() => setShowAddressForm(!showAddressForm)} className="text-sm text-primary font-medium flex items-center gap-1 hover:underline">
                  <span className="material-symbols-outlined text-base">add</span>
                  {showAddressForm ? 'Annuler' : 'Nouvelle adresse'}
                </button>
              </div>

              {showAddressForm && (
                <form onSubmit={handleAddAddress} className="bg-white rounded-xl p-6 mb-6 border border-stone-200 shadow-sm">
                  <h3 className="font-headline text-lg text-primary mb-4">Nouvelle adresse</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Nom de l'adresse *</label>
                      <input type="text" value={newAddress.name} onChange={(e) => setNewAddress({...newAddress, name: e.target.value})} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Maison, Atelier, Bureau..." />
                      {fieldErrors.name && <p className="text-red-500 text-xs mt-1">{fieldErrors.name}</p>}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Prénom *</label>
                        <input type="text" value={newAddress.firstName} onChange={(e) => setNewAddress({...newAddress, firstName: e.target.value})} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Mohamed" />
                        {fieldErrors.firstName && <p className="text-red-500 text-xs mt-1">{fieldErrors.firstName}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Nom *</label>
                        <input type="text" value={newAddress.lastName} onChange={(e) => setNewAddress({...newAddress, lastName: e.target.value})} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Benali" />
                        {fieldErrors.lastName && <p className="text-red-500 text-xs mt-1">{fieldErrors.lastName}</p>}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Téléphone *</label>
                      <input type="tel" value={newAddress.phone} onChange={(e) => setNewAddress({...newAddress, phone: formatPhoneNumber(e.target.value)})} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="05 XX XX XX XX" />
                      {fieldErrors.phone && <p className="text-red-500 text-xs mt-1">{fieldErrors.phone}</p>}
                    </div>
                    
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Adresse *</label>
                      <input type="text" value={newAddress.street} onChange={(e) => setNewAddress({...newAddress, street: e.target.value})} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none" placeholder="Numéro, rue, cité..." />
                      {fieldErrors.street && <p className="text-red-500 text-xs mt-1">{fieldErrors.street}</p>}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Wilaya *</label>
                        <select value={newAddress.wilaya} onChange={handleWilayaChange} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none">
                          <option value="">Sélectionnez une wilaya</option>
                          {wilayas.map(w => <option key={w.code} value={w.code}>{w.name}</option>)}
                        </select>
                        {fieldErrors.wilaya && <p className="text-red-500 text-xs mt-1">{fieldErrors.wilaya}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Commune *</label>
                        <select value={newAddress.commune} onChange={handleCommuneChange} disabled={!newAddress.wilaya} className="w-full bg-stone-50 rounded-lg p-3 border border-stone-200 focus:ring-2 focus:ring-primary/40 outline-none disabled:opacity-50">
                          <option value="">Sélectionnez une commune</option>
                          {communes.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                        {fieldErrors.commune && <p className="text-red-500 text-xs mt-1">{fieldErrors.commune}</p>}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Code postal</label>
                      <input type="text" value={newAddress.postalCode} readOnly className="w-full bg-stone-100 rounded-lg p-3 border border-stone-200 text-stone-500 cursor-not-allowed" />
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={newAddress.isDefault} onChange={(e) => setNewAddress({...newAddress, isDefault: e.target.checked})} className="w-4 h-4 rounded border-stone-300 text-primary focus:ring-primary" />
                      <label className="text-sm text-stone-600">Utiliser comme adresse par défaut</label>
                    </div>
                    
                    <button type="submit" disabled={saving} className="w-full bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition disabled:opacity-50">
                      {saving ? 'Ajout en cours...' : 'Ajouter l\'adresse'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-4">
                {addresses.length === 0 && !showAddressForm ? (
                  <div className="text-center py-12 bg-stone-50 rounded-xl">
                    <p className="text-stone-500">Aucune adresse enregistrée</p>
                    <button onClick={() => setShowAddressForm(true)} className="mt-4 text-primary text-sm">Ajouter une adresse</button>
                  </div>
                ) : (
                  addresses.map(address => (
                    <div 
                      key={address._id} 
                      onClick={() => setSelectedAddress(address)}
                      className={`bg-white rounded-xl p-5 border-2 transition-all cursor-pointer ${selectedAddress?._id === address._id ? 'border-primary bg-primary/5' : 'border-stone-200 hover:border-primary/30'}`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-headline text-lg text-primary">{address.name}</h3>
                            {address.isDefault && <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded-full uppercase tracking-wider">Par défaut</span>}
                            {selectedAddress?._id === address._id && (
                              <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                                <span className="material-symbols-outlined text-xs">check_circle</span>
                                Sélectionnée
                              </span>
                            )}
                          </div>
                          <p className="text-stone-600 text-sm">
                            {address.firstName} {address.lastName}<br />
                            {address.phone && <span>Tél: {address.phone}<br /></span>}
                            {address.street}<br />
                            {address.commune}, {address.wilaya}<br />
                            {address.postalCode && `Code postal: ${address.postalCode}`}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {!address.isDefault && (
                            <button onClick={(e) => { e.stopPropagation(); handleSetDefault(address._id); }} className="text-xs text-primary hover:underline">
                              Définir par défaut
                            </button>
                          )}
                          <button onClick={(e) => { e.stopPropagation(); handleDeleteAddress(address._id); }} className="text-xs text-red-500 hover:underline">
                            Supprimer
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Right Column - Delivery & Payment */}
          <div className="lg:col-span-5">
            <div className="sticky top-28 space-y-6">
              {/* Delivery Methods */}
              <section className="bg-white rounded-xl p-6 border border-stone-200 shadow-sm">
                <h2 className="text-2xl font-headline text-primary mb-6">Mode de livraison</h2>
                <div className="space-y-4">
                  {deliveryMethods.map(method => (
                    <label key={method.id} className={`relative flex items-start p-5 rounded-xl cursor-pointer transition-all border-2 ${deliveryMethod === method.id ? 'border-primary bg-primary/5' : 'border-stone-200 hover:border-primary/30'}`}>
                      <input type="radio" name="deliveryMethod" value={method.id} checked={deliveryMethod === method.id} onChange={(e) => setDeliveryMethod(e.target.value)} className="sr-only" />
                      <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-stone-100 flex items-center justify-center text-primary mr-4">
                        <span className="material-symbols-outlined">{method.icon}</span>
                      </div>
                      <div className="flex-grow">
                        <div className="flex justify-between items-start mb-1">
                          <span className="font-headline text-lg text-primary">{method.name}</span>
                          {method.price === 0 ? <span className="text-primary font-bold">Gratuit</span> : <span className="text-primary font-bold">{formatPrice(method.price)} DA</span>}
                        </div>
                        <p className="text-sm text-stone-500 mb-2">{method.description}</p>
                        <div className="flex items-center gap-2 text-[10px] text-stone-400 uppercase tracking-wider">
                          <span className="material-symbols-outlined text-sm">calendar_today</span>
                          Livraison: {method.estimated}
                        </div>
                        {method.premium && (
                          <div className="mt-2 flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs text-amber-600">workspace_premium</span>
                            <span className="text-[10px] text-amber-600 uppercase tracking-wider">Service Premium</span>
                          </div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </section>

              {/* Payment Methods */}
              <section className="bg-white rounded-xl p-6 border border-stone-200 shadow-sm">
                <h2 className="text-2xl font-headline text-primary mb-6">Mode de paiement</h2>
                <div className="space-y-3">
                  <label className={`relative flex items-center p-4 rounded-xl cursor-pointer transition-all border-2 ${paymentMethod === 'cash' ? 'border-primary bg-primary/5' : 'border-stone-200 hover:border-primary/30'}`}>
                    <input type="radio" name="paymentMethod" value="cash" checked={paymentMethod === 'cash'} onChange={(e) => setPaymentMethod(e.target.value)} className="sr-only" />
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-stone-100 flex items-center justify-center text-primary mr-3">
                      <span className="material-symbols-outlined">payments</span>
                    </div>
                    <div className="flex-grow">
                      <span className="font-medium">Paiement à la livraison</span>
                      <p className="text-xs text-stone-400">Payez en espèces à la réception de votre colis</p>
                    </div>
                  </label>
                  
                  <label className={`relative flex items-center p-4 rounded-xl cursor-pointer transition-all border-2 ${paymentMethod === 'card' ? 'border-primary bg-primary/5' : 'border-stone-200 hover:border-primary/30'}`}>
                    <input type="radio" name="paymentMethod" value="card" checked={paymentMethod === 'card'} onChange={(e) => setPaymentMethod(e.target.value)} className="sr-only" />
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-stone-100 flex items-center justify-center text-primary mr-3">
                      <span className="material-symbols-outlined">credit_card</span>
                    </div>
                    <div className="flex-grow">
                      <span className="font-medium">Carte bancaire</span>
                      <p className="text-xs text-stone-400">Paiement sécurisé en ligne</p>
                    </div>
                  </label>
                  
                  <label className={`relative flex items-center p-4 rounded-xl cursor-pointer transition-all border-2 ${paymentMethod === 'bank_transfer' ? 'border-primary bg-primary/5' : 'border-stone-200 hover:border-primary/30'}`}>
                    <input type="radio" name="paymentMethod" value="bank_transfer" checked={paymentMethod === 'bank_transfer'} onChange={(e) => setPaymentMethod(e.target.value)} className="sr-only" />
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-stone-100 flex items-center justify-center text-primary mr-3">
                      <span className="material-symbols-outlined">account_balance</span>
                    </div>
                    <div className="flex-grow">
                      <span className="font-medium">Virement bancaire</span>
                      <p className="text-xs text-stone-400">Transfert direct depuis votre compte</p>
                    </div>
                  </label>
                </div>
              </section>

              {/* Order Summary */}
              <section className="bg-gradient-to-br from-primary/5 to-white rounded-xl p-6 border border-primary/10">
                <h3 className="font-headline text-lg text-primary mb-4">Récapitulatif de la commande</h3>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500">Sous-total</span>
                    <span className="font-medium">{formatPrice(cartTotal)} DA</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500">Livraison ({deliveryMethods.find(m => m.id === deliveryMethod)?.name})</span>
                    <span className="font-medium">{shippingFees.total === 0 ? 'Gratuit' : formatPrice(shippingFees.total) + ' DA'}</span>
                  </div>
                  <div className="flex justify-between text-sm pt-3 border-t">
                    <span className="font-headline text-primary">Total</span>
                    <span className="font-headline text-xl text-primary">{formatPrice(cartTotal + shippingFees.total)} DA</span>
                  </div>
                  <p className="text-xs text-stone-400 text-center mt-2">
                    {shippingFees.estimatedDays && `Livraison estimée: ${shippingFees.estimatedDays}`}
                  </p>
                </div>
                
                {!selectedAddress ? (
                  <div className="mt-4 p-3 bg-amber-50 rounded-lg">
                    <p className="text-xs text-amber-700">Veuillez sélectionner ou ajouter une adresse de livraison</p>
                  </div>
                ) : (
                  <button 
                    onClick={handlePlaceOrder}
                    disabled={processingOrder}
                    className="w-full mt-6 bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {processingOrder ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                        Traitement en cours...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined">shopping_cart_checkout</span>
                        Confirmer la commande
                      </>
                    )}
                  </button>
                )}
              </section>

              <div className="flex justify-center gap-6 text-stone-400">
                <div className="flex items-center gap-1"><span className="material-symbols-outlined text-sm">verified</span><span className="text-[10px] uppercase tracking-wider">Livraison assurée</span></div>
                <div className="w-px h-4 bg-stone-200"></div>
                <div className="flex items-center gap-1"><span className="material-symbols-outlined text-sm">lock</span><span className="text-[10px] uppercase tracking-wider">Paiement sécurisé</span></div>
                <div className="w-px h-4 bg-stone-200"></div>
                <div className="flex items-center gap-1"><span className="material-symbols-outlined text-sm">history</span><span className="text-[10px] uppercase tracking-wider">Retour 14 jours</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ClientLayout>
  );
}