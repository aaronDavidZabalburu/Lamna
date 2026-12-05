import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/pages/DashboardPage';
import { LandingPage } from '@/pages/LandingPage';

const TransactionsPage = lazy(() =>
  import('@/pages/TransactionsPage').then((m) => ({ default: m.TransactionsPage })),
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const AiPage = lazy(() =>
  import('@/pages/AiPage').then((m) => ({ default: m.AiPage })),
);
const AccountsPage = lazy(() =>
  import('@/pages/AccountsPage').then((m) => ({ default: m.AccountsPage })),
);
const ProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

function RouteSkeletonFallback() {
  return (
    <div className="flex flex-col gap-4 animate-pulse" aria-busy="true" aria-label="Cargando sección">
      <div className="h-9 w-48 rounded-full bg-surface-container-high" />
      <div className="h-36 w-full rounded-[24px] bg-surface-container-high" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-24 rounded-[20px] bg-surface-container-high" />
        <div className="h-24 rounded-[20px] bg-surface-container-high" />
      </div>
      <div className="h-52 w-full rounded-[24px] bg-surface-container-high" />
    </div>
  );
}

export function App() {
  return (
    <Routes>
      {/* Rutas públicas (LandingPage redirige a /dashboard si ya existe sesión) */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LandingPage />} />

      {/* Rutas protegidas dentro del AppShell mobile-first */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route
            path="/transactions"
            element={
              <Suspense fallback={<RouteSkeletonFallback />}>
                <TransactionsPage />
              </Suspense>
            }
          />
          <Route
            path="/analytics"
            element={
              <Suspense fallback={<RouteSkeletonFallback />}>
                <AnalyticsPage />
              </Suspense>
            }
          />
          <Route
            path="/ai"
            element={
              <Suspense fallback={<RouteSkeletonFallback />}>
                <AiPage />
              </Suspense>
            }
          />
          <Route
            path="/accounts"
            element={
              <Suspense fallback={<RouteSkeletonFallback />}>
                <AccountsPage />
              </Suspense>
            }
          />
          <Route
            path="/profile"
            element={
              <Suspense fallback={<RouteSkeletonFallback />}>
                <ProfilePage />
              </Suspense>
            }
          />
        </Route>
      </Route>

      {/* Fallback limpio */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
