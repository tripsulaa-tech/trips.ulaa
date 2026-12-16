import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AuthProvider } from '../context/AuthContext';
import { useAuth } from '../context/useAuth';
import { ConfirmDialogProvider } from '../components/ui/ConfirmDialog';
import { AlertDialogProvider } from '../components/ui/AlertDialog';
import { ToastProvider } from '../components/ui/ToastProvider';
import UpdateToast from '../components/ui/UpdateToast';
import InstallAppBanner from '../components/ui/InstallAppBanner';
import AdminLogin from '../admin/AdminLogin';
import Button from '../components/ui/Button';
import { JiniLogoMark } from './JustJiniLayout';

const JustJiniPage = lazy(() => import('./JustJiniPage'));

const PageLoader = () => (
  <div className="fixed inset-0 bg-background flex items-center justify-center z-50">
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
      className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full"
    />
  </div>
);

// Same sign-in rules as the admin panel (a password, the admin allowlist and
// a two-factor code), because Just Jini works with the same private data. The
// Supabase session lives in this browser's storage, so someone already signed
// in to /admin on this device is signed in here too.
function Gate() {
  const { user, role, loading, signOut } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) {
    return (
      <div className="jini-surface">
        <AdminLogin
          logo={<JiniLogoMark className="h-20 w-20 mx-auto mb-4" />}
          title="justjini_"
          subtitle="Sign in to manage invoices and creator rates."
        />
      </div>
    );
  }
  // Invoices and creator rates are owner-only: a sales login is signed in but
  // gets no access to them (the database refuses it as well).
  if (role !== 'admin') {
    return (
      <div className="jini-surface">
        <div className="min-h-screen bg-background flex items-center justify-center px-4">
          <div className="w-full max-w-md bg-white rounded-lg shadow-warm-lg p-8 text-center space-y-4">
            <JiniLogoMark className="h-16 w-16 mx-auto" />
            <h1 className="font-display text-2xl font-bold text-dark">No access</h1>
            <p className="text-dark-muted text-sm">This app is only for Ulaa admins. Your account can use the Ulaa admin panel for enquiries instead.</p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <a href="/admin/dashboard"><Button variant="primary" size="md">Go to admin panel</Button></a>
              <Button variant="outline" size="md" onClick={() => { void signOut(); }}>Sign out</Button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <Suspense fallback={<PageLoader />}>
      <JustJiniPage />
    </Suspense>
  );
}

export default function JustJiniApp() {
  return (
    <ConfirmDialogProvider>
      <AlertDialogProvider>
        <ToastProvider>
          {/* Everything lives under /justjini; the router sees paths relative to it. */}
          <BrowserRouter basename="/justjini">
            <AuthProvider>
              <Routes>
                <Route path="/" element={<Gate />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <InstallAppBanner variant="justjini" />
            </AuthProvider>
          </BrowserRouter>
          <UpdateToast />
        </ToastProvider>
      </AlertDialogProvider>
    </ConfirmDialogProvider>
  );
}
