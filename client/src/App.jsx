import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import SupportWidget from './components/SupportWidget';
import CompareBar from './components/CompareBar';

import HomePage from './pages/HomePage';
import ExploreDressesPage from './pages/ExploreDressesPage';

const CollectionPage = lazy(() => import('./pages/CollectionPage'));
const ProductDetailsPage = lazy(() => import('./pages/ProductDetailsPage'));
const VirtualTryOnPage = lazy(() => import('./pages/VirtualTryOnPage'));
const HowItWorksPage = lazy(() => import('./pages/HowItWorksPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const BookingsPage = lazy(() => import('./pages/BookingsPage'));
const TrackDeliveryPage = lazy(() => import('./pages/TrackDeliveryPage'));
const ReturnPickupPage = lazy(() => import('./pages/ReturnPickupPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const MakeupStylingPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.MakeupStylingPage })));
const OffersCouponsPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.OffersCouponsPage })));
const AboutPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.ContactPage })));
const FaqPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.FaqPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.TermsPage })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function PageFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-16">
      <div className="h-64 rounded-3xl bg-[#F2ECE4] animate-pulse" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
      <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">404 • Page Not Found</p>
      <h1 className="font-display text-4xl sm:text-5xl font-semibold">This Salon Page Was Not Found</h1>
      <p className="text-sm text-[#6C5D60]">Explore our curated bridal lehengas, wedding gowns, and couture occasion wear.</p>
      <div className="flex justify-center gap-3 pt-2">
        <Link to="/" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold">Go Home</Link>
        <Link to="/explore" className="btn-champagne px-6 py-2.5 rounded-full text-xs font-semibold">Explore Dresses</Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#23191B]">
              <Navbar />
              <main className="flex-1">
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/explore" element={<ExploreDressesPage />} />
                    <Route path="/bridal-collection" element={<CollectionPage mode="bridal" />} />
                    <Route path="/wedding-collection" element={<CollectionPage mode="wedding" />} />
                    <Route path="/dress/:idOrSlug" element={<ProductDetailsPage />} />
                    <Route path="/virtual-try-on" element={<VirtualTryOnPage />} />
                    <Route path="/makeup-styling" element={<MakeupStylingPage />} />
                    <Route path="/how-it-works" element={<HowItWorksPage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/auth" element={<AuthPage />} />
                    <Route path="/account" element={<AccountPage />} />
                    <Route path="/bookings" element={<BookingsPage />} />
                    <Route path="/track-delivery" element={<TrackDeliveryPage />} />
                    <Route path="/return-pickup" element={<ReturnPickupPage />} />
                    <Route path="/offers" element={<OffersCouponsPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/faq" element={<FaqPage />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/admin" element={<AdminDashboardPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </main>
              <Footer />
              <SupportWidget />
              <CompareBar />
            </div>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
