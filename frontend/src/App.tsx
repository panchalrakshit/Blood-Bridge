import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth';
import { RequestsBoard, RequestDetail } from './pages/Requests';
import { lazy, Suspense } from 'react';
const Organizations = lazy(() => import('./pages/Organizations'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
import Profile from './pages/Profile';
import { useAuth } from './context/AuthContext';
import { Spinner } from './components/ui';
import type { Role } from './lib/types';
import { Link } from 'react-router-dom';
import { Droplet } from 'lucide-react';

export function ProtectedRoute({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <Droplet className="mx-auto text-blood" size={52} fill="currentColor" />
      <h1 className="mt-4 text-4xl font-extrabold">404 — page not found</h1>
      <p className="mt-2 text-slate-500">This drop went missing. Head back to safety.</p>
      <Link to="/" className="btn-primary mt-6">Back home</Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="requests" element={<RequestsBoard />} />
        <Route path="requests/:id" element={<RequestDetail />} />
        <Route path="organizations" element={<Suspense fallback={<Spinner label="Loading map…" />}><Organizations /></Suspense>} />
        <Route path="dashboard" element={<ProtectedRoute><Suspense fallback={<Spinner label="Loading dashboard…" />}><Dashboard /></Suspense></ProtectedRoute>} />
        <Route path="profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
