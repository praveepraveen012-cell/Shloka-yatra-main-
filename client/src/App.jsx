import React from 'react';
import { Routes, Route, Outlet, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import FloatingWhatsApp from './components/FloatingWhatsApp';
import ProtectedRoute from './components/ProtectedRoute';
import StaticHostingBanner from './components/StaticHostingBanner';

// Public Pages
import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import PackagesPage from './pages/PackagesPage';
import RetreatsPage from './pages/RetreatsPage';
import DeparturesPage from './pages/DeparturesPage';
import ItineraryPage from './pages/ItineraryPage';
import BookingPage from './pages/BookingPage';
import BookingSuccessPage from './pages/BookingSuccessPage';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import PaymentPendingPage from './pages/PaymentPendingPage';
import PaymentFailedPage from './pages/PaymentFailedPage';
import InclusionsPage from './pages/InclusionsPage';
import PreparationPage from './pages/PreparationPage';
import ContactPage from './pages/ContactPage';
import CancellationPolicyPage from './pages/CancellationPolicyPage';
import Landing2027Page from './pages/Landing2027Page';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import TermsPage from './pages/TermsPage';
import FaqsPage from './pages/FaqsPage';
import KailashPage from './pages/KailashPage';
import RiskAcknowledgementPage from './pages/RiskAcknowledgementPage';
import ServiceSchedulePage from './pages/ServiceSchedulePage';

// Route & Journey Pages
import YatrasPage from './pages/YatrasPage';
import RoutesComparePage from './pages/RoutesComparePage';
import RouteBusPage from './pages/RouteBusPage';
import RouteFlightLhasaPage from './pages/RouteFlightLhasaPage';
import RouteLhasaAliPage from './pages/RouteLhasaAliPage';

// Membership & Auth Pages
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import MembershipRegisterPage from './pages/MembershipRegisterPage';
import MembershipSuccessPage from './pages/MembershipSuccessPage';
import MemberAccountPage from './pages/MemberAccountPage';
import SsoCallbackPage from './pages/SsoCallbackPage';

// Admin Pages
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDivisionsPage from './pages/admin/AdminDivisionsPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import DivisionBookingsPage from './pages/admin/DivisionBookingsPage';
import DivisionPaymentsPage from './pages/admin/DivisionPaymentsPage';
import DivisionDeparturesPage from './pages/admin/DivisionDeparturesPage';
import AdminMembersPage from './pages/admin/AdminMembersPage';
import AdminDeparturesPage from './pages/admin/AdminDeparturesPage';
import AdminBookingsPage from './pages/admin/AdminBookingsPage';
import AdminBookingDetailPage from './pages/admin/AdminBookingDetailPage';
import AdminCustomersPage from './pages/admin/AdminCustomersPage';
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage';
import AdminEnquiriesPage from './pages/admin/AdminEnquiriesPage';
import AdminWhatsAppPage from './pages/admin/AdminWhatsAppPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminPricingPage from './pages/admin/AdminPricingPage';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage';
import AdminDocumentsPage from './pages/admin/AdminDocumentsPage';
import AdminRefundsPage from './pages/admin/AdminRefundsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';

function PublicLayout() {
  return (
    <>
      <StaticHostingBanner />
      <Navbar />
      <main>
        <Outlet />
      </main>
      <Footer />
      <FloatingWhatsApp />
    </>
  );
}

function RedirectWithQuery({ to }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}`} replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Public Pages with Shared Header and Footer */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/packages" element={<PackagesPage divisionMode="ALL" />} />
        <Route path="/kailash-yatra" element={<PackagesPage divisionMode="KAILASH" />} />
        <Route path="/new-yatras" element={<PackagesPage divisionMode="NEW_YATRAS" />} />
        <Route path="/retreats" element={<RetreatsPage />} />
        <Route path="/departures" element={<DeparturesPage />} />
        <Route path="/itinerary" element={<ItineraryPage />} />
        <Route path="/book" element={<BookingPage />} />
        <Route path="/inclusions-exclusions" element={<InclusionsPage />} />
        <Route path="/preparation-safety" element={<PreparationPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/cancellation-policy" element={<CancellationPolicyPage />} />
        <Route path="/kailash-mansarovar-yatra-2027" element={<Landing2027Page />} />

        {/* Dedicated Route and Journey Pages */}
        <Route path="/yatras" element={<YatrasPage />} />
        <Route path="/routes" element={<RoutesComparePage />} />
        <Route path="/routes/bus-both-ways" element={<RouteBusPage />} />
        <Route path="/routes/flight-to-lhasa" element={<RouteFlightLhasaPage />} />
        <Route path="/routes/flight-lhasa" element={<RouteFlightLhasaPage />} />
        <Route path="/routes/lhasa-ali-pulan" element={<RouteLhasaAliPage />} />
        <Route path="/routes/lhasa-ali" element={<RouteLhasaAliPage />} />

        {/* Membership & Authentication */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/member/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/membership/register" element={<MembershipRegisterPage />} />
        <Route path="/register" element={<MembershipRegisterPage />} />
        <Route path="/become-member" element={<MembershipRegisterPage />} />
        <Route path="/membership/success" element={<MembershipSuccessPage />} />
        <Route path="/account" element={<MemberAccountPage />} />
        <Route path="/member/dashboard" element={<MemberAccountPage />} />
        <Route path="/sso-callback" element={<SsoCallbackPage />} />

        {/* Supporting Pages & Policy Routes */}
        <Route path="/payment-success" element={<PaymentSuccessPage />} />
        <Route path="/payment-pending" element={<PaymentPendingPage />} />
        <Route path="/payment-failed" element={<PaymentFailedPage />} />
        <Route path="/booking-success" element={<PaymentSuccessPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/terms-and-conditions" element={<TermsPage />} />
        <Route path="/risk-acknowledgement" element={<RiskAcknowledgementPage />} />
        <Route path="/high-altitude-risk" element={<RiskAcknowledgementPage />} />
        <Route path="/service-schedule" element={<ServiceSchedulePage />} />
        <Route path="/package-service-schedule" element={<ServiceSchedulePage />} />
        <Route path="/faqs" element={<FaqsPage />} />
        <Route path="/kailash-mansarovar" element={<KailashPage />} />

        {/* Backward Compatibility Aliases */}
        <Route path="/about-us" element={<Navigate to="/about" replace />} />
        <Route path="/departures-2027" element={<RedirectWithQuery to="/departures" />} />
        <Route path="/book-now" element={<RedirectWithQuery to="/book" />} />
        <Route path="/booking" element={<RedirectWithQuery to="/book" />} />
        <Route path="/preparation-guide" element={<Navigate to="/preparation-safety" replace />} />
        <Route path="/pricing" element={<Navigate to="/packages" replace />} />
        <Route path="/kailash-2027" element={<Navigate to="/kailash-mansarovar-yatra-2027" replace />} />
        <Route path="/yatra-2027" element={<Navigate to="/kailash-mansarovar-yatra-2027" replace />} />
        <Route path="/gallery" element={<Navigate to="/kailash-mansarovar" replace />} />
      </Route>

      {/* Admin Portal Authentication */}
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Protected Administrative Division Selection & Dashboard Routes */}
      <Route path="/admin" element={<Navigate to="/admin/divisions" replace />} />
      <Route
        path="/admin/divisions"
        element={
          <ProtectedRoute>
            <AdminDivisionsPage />
          </ProtectedRoute>
        }
      />

      {/* New Yatras Simplified Admin Panel (3 Modules) */}
      <Route path="/admin/new-yatras" element={<Navigate to="/admin/new-yatras/bookings" replace />} />
      <Route
        path="/admin/new-yatras/bookings"
        element={
          <ProtectedRoute>
            <DivisionBookingsPage division="NEW_YATRAS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/new-yatras/bookings/:id"
        element={
          <ProtectedRoute>
            <AdminBookingDetailPage division="NEW_YATRAS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/new-yatras/payments"
        element={
          <ProtectedRoute>
            <DivisionPaymentsPage division="NEW_YATRAS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/new-yatras/departures"
        element={
          <ProtectedRoute>
            <DivisionDeparturesPage division="NEW_YATRAS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/new-yatras/refunds"
        element={
          <ProtectedRoute>
            <AdminRefundsPage division="NEW_YATRAS" />
          </ProtectedRoute>
        }
      />

      {/* Retreats Simplified Admin Panel (4 Modules) */}
      <Route path="/admin/retreats" element={<Navigate to="/admin/retreats/bookings" replace />} />
      <Route
        path="/admin/retreats/bookings"
        element={
          <ProtectedRoute>
            <DivisionBookingsPage division="RETREATS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/retreats/bookings/:id"
        element={
          <ProtectedRoute>
            <AdminBookingDetailPage division="RETREATS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/retreats/payments"
        element={
          <ProtectedRoute>
            <DivisionPaymentsPage division="RETREATS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/retreats/departures"
        element={
          <ProtectedRoute>
            <DivisionDeparturesPage division="RETREATS" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/retreats/refunds"
        element={
          <ProtectedRoute>
            <AdminRefundsPage division="RETREATS" />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/members"
        element={
          <ProtectedRoute>
            <AdminMembersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/departures"
        element={
          <ProtectedRoute>
            <AdminDeparturesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/bookings"
        element={
          <ProtectedRoute>
            <AdminBookingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/bookings/:id"
        element={
          <ProtectedRoute>
            <AdminBookingDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/customers"
        element={
          <ProtectedRoute>
            <AdminCustomersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/payments"
        element={
          <ProtectedRoute>
            <AdminPaymentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/whatsapp"
        element={
          <ProtectedRoute>
            <Navigate to="/admin/bookings" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reports"
        element={
          <ProtectedRoute>
            <AdminReportsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={<Navigate to="/admin/dashboard" replace />}
      />
      <Route
        path="/admin/settings"
        element={
          <ProtectedRoute>
            <AdminSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/documents"
        element={
          <ProtectedRoute>
            <AdminDocumentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/refunds"
        element={
          <ProtectedRoute>
            <AdminRefundsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/enquiries"
        element={
          <ProtectedRoute>
            <AdminEnquiriesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/pricing"
        element={
          <ProtectedRoute>
            <Navigate to="/admin/dashboard" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit-logs"
        element={
          <ProtectedRoute>
            <Navigate to="/admin/dashboard" replace />
          </ProtectedRoute>
        }
      />

      {/* Catch-all redirect */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
