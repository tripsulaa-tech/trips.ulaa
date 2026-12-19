import { Link, Navigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import Button from '../components/ui/Button';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle } from '../constants/site';

/** The signed-in customer's home. For now it only proves sign-in works; trips, bookings and payments are added next. */
export default function MyAccountPage() {
  usePageMeta({ title: pageTitle('My account'), path: '/me' });
  const { user, loading, signOut } = useCustomerAuth();

  if (loading) {
    return (
      <Layout>
        <section className="flex min-h-[70vh] items-center justify-center bg-background px-4 pt-28">
          <p className="text-sm text-dark-muted" role="status">Loading your account…</p>
        </section>
      </Layout>
    );
  }
  if (!user) return <Navigate to="/sign-in?next=/me" replace />;

  return (
    <Layout>
      <section className="flex min-h-[70vh] items-start justify-center bg-background px-4 pb-16 pt-28 sm:pt-32">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-warm sm:p-8">
          <h1 className="font-display text-2xl font-bold text-dark sm:text-3xl">Your account</h1>
          <p className="mt-2 text-sm text-dark-muted">Signed in as <span className="font-medium text-dark">{user.email}</span></p>
          <p className="mt-4 text-sm text-dark">Your trips, bookings and payments will appear here soon.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/trips"><Button variant="primary" size="md">See upcoming trips</Button></Link>
            <Button variant="outline" size="md" onClick={() => { void signOut(); }}>Sign out</Button>
          </div>
        </div>
      </section>
    </Layout>
  );
}
