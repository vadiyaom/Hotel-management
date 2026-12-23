import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AiChatbotWidget from './components/AiChatbotWidget.jsx';

// Public Pages
import LandingPage from './pages/LandingPage.jsx';
import RoomsPage from './pages/RoomsPage.jsx';
import RoomDetailPage from './pages/RoomDetailPage.jsx';
import OffersPage from './pages/OffersPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';

// Guest Portal Pages
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import BookingCheckoutPage from './pages/BookingCheckoutPage.jsx';
import PaymentResultPage from './pages/PaymentResultPage.jsx';
import MyReviewsPage from './pages/MyReviewsPage.jsx';
import MySupportTicketsPage from './pages/MySupportTicketsPage.jsx';
import GuestProfilePage from './pages/GuestProfilePage.jsx';

// Staff & Admin Portal Pages
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import ManageRoomsPage from './pages/ManageRoomsPage.jsx';
import ManageBookingsPage from './pages/ManageBookingsPage.jsx';
import ManageCouponsPage from './pages/ManageCouponsPage.jsx';
import ManageReviewsPage from './pages/ManageReviewsPage.jsx';
import ManageSupportTicketsPage from './pages/ManageSupportTicketsPage.jsx';
import HousekeepingPage from './pages/HousekeepingPage.jsx';
import InvoicesPage from './pages/InvoicesPage.jsx';
import ChatLogsPage from './pages/ChatLogsPage.jsx';
import ManageUsersPage from './pages/ManageUsersPage.jsx';

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <div className="card p-10">
        <p className="text-sm font-bold uppercase tracking-widest text-indigo-600">404</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">
          The page you are looking for doesn&apos;t exist or may have been moved.
        </p>
        <Link to="/" className="btn-primary mt-6 inline-flex">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Standalone Auth Pages */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Public Pages */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/rooms" element={<RoomsPage />} />
            <Route path="/rooms/:id" element={<RoomDetailPage />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Guest Portal */}
          <Route
            path="/guest"
            element={
              <ProtectedRoute allowedRoles={['guest', 'staff', 'admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="bookings" element={<MyBookingsPage />} />
            <Route path="my-bookings" element={<MyBookingsPage />} />
            <Route path="checkout/:bookingId" element={<BookingCheckoutPage />} />
            <Route path="payment-result" element={<PaymentResultPage />} />
            <Route path="reviews" element={<MyReviewsPage />} />
            <Route path="support" element={<MySupportTicketsPage />} />
            <Route path="profile" element={<GuestProfilePage />} />
          </Route>

          {/* Staff & Admin Portal */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'staff']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="rooms" element={<ManageRoomsPage />} />
            <Route path="bookings" element={<ManageBookingsPage />} />
            <Route path="housekeeping" element={<HousekeepingPage />} />
            <Route path="invoices" element={<InvoicesPage />} />
            <Route path="reviews" element={<ManageReviewsPage />} />
            <Route path="support" element={<ManageSupportTicketsPage />} />
            <Route
              path="coupons"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageCouponsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="chat-logs"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ChatLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageUsersPage />
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
        <AiChatbotWidget />
      </BrowserRouter>
    </AuthProvider>
  );
}
