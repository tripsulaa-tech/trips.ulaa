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
  const { user, loading } = useAuth();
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
