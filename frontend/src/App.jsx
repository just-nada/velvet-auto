// App.jsx
import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import ProductDetailPage from './pages/ProductDetailPage';
import AuthPage from './pages/AuthPage';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import ManifestoPage from './pages/ManifestoPage';
import ShippingPage from './pages/ShippingPage';
import AuthenticationPage from './pages/AuthenticationPage';
import CatalogPage from './pages/CatalogPage';
import CartPage from './pages/CartPage';  // ← Ajouter l'import du CartPage

// Client pages
import Dashboard from './pages/client/Dashboard';
import Orders from './pages/client/Orders';
import Favorites from './pages/client/Favorites';
import Msg from './pages/client/Msg';
import Shipping from './pages/client/Shipping';
import Settings from './pages/client/Settings';
import Notifications from './pages/client/Notifications';
import ClientProducts from './pages/client/ClientProducts';
import OrderConfirmation from './pages/client/OrderConfirmation';

// Seller pages
import SellerDashboard from './pages/seller/SellerDashboard';
import SellerProducts from './pages/seller/SellerProducts';
import SellerOrders from './pages/seller/SellerOrders';
import SellerPayouts from './pages/seller/SellerPayouts';
import SellerMessages from './pages/seller/SellerMessages';
import SellerSettings from './pages/seller/SellerSettings';
import SellerSales from './pages/seller/SellerSales';
import SellerNotifications from './pages/seller/SellerNotifications';


// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminProducts from './pages/admin/AdminProducts';
import AdminOrders from './pages/admin/AdminOrders';
import AdminUsers from './pages/admin/AdminUsers';
import AdminReports from './pages/admin/AdminReports';
import AdminSettings from './pages/admin/AdminSettings';
import AdminMessages from './pages/admin/AdminMessages';
import AdminAnnouncements from './pages/admin/AdminAnnouncements';
import AdminCategories from './pages/admin/AdminCategories';
import AdminMyProducts from './pages/admin/AdminMyProducts';
import AdminMyOrders from './pages/admin/AdminMyOrders';
import AdminSellersPayouts from './pages/admin/AdminSellersPayouts';
import AdminReportsReview from './pages/admin/AdminReportsReview';

export default function App() {
  return (
    <div className="max-w-[1600px] mx-auto">
      {/* Plus de CartProvider ici - il est déjà dans main.jsx */}
      <Routes>
        {/* Routes publiques */}
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/manifesto" element={<ManifestoPage />} />
          <Route path="/shipping" element={<ShippingPage />} />
          <Route path="/authentication" element={<AuthenticationPage />} />
        
        {/* Routes Vendeur */}
          <Route path="/seller/dashboard" element={<SellerDashboard />} />
          <Route path="/seller/products" element={<SellerProducts />} />
          <Route path="/seller/orders" element={<SellerOrders />} />
          <Route path="/seller/payouts" element={<SellerPayouts />} />
          <Route path="/seller/sales" element={<SellerSales />} />
          <Route path="/seller/messages" element={<SellerMessages />} />
          <Route path="/seller/settings" element={<SellerSettings />} />
          <Route path="/seller/notifications" element={<SellerNotifications />} />

        
        {/* Routes Client */}
          <Route path="/client/dashboard" element={<Dashboard />} />
          <Route path="/client/orders" element={<Orders />} />
          <Route path="/client/favorites" element={<Favorites />} />
          <Route path="/client/msg" element={<Msg />} />
          //<Route path="/client/shipping" element={<Shipping />} />
          <Route path="/client/settings" element={<Settings />} />
          <Route path="/client/notifications" element={<Notifications />} />
          <Route path="/client/products" element={<ClientProducts />} />
          <Route path="/client/order-confirmation/:orderId" element={<OrderConfirmation />} />

        {/* Routes Admin */}
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/products" element={<AdminProducts />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin/announcements" element={<AdminAnnouncements />} />
          <Route path="/admin/messages" element={<AdminMessages />} />
          <Route path="/admin/categories" element={<AdminCategories />} />
          <Route path="/admin/my-products" element={<AdminMyProducts />} />
          <Route path="/admin/my-orders" element={<AdminMyOrders />} />
          <Route path="/admin/sellers-payouts" element={<AdminSellersPayouts />} />
          <Route path="/admin/reports" element={<AdminReportsReview />} />

      </Routes>
    </div>
  );
}