import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { AccountsPage } from '@/pages/AccountsPage';
import { AiPage } from '@/pages/AiPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { LandingPage } from '@/pages/LandingPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { TransactionsPage } from '@/pages/TransactionsPage';

export function App() {
  return (
    <Routes>
      {/* Rutas públicas (si ya hay sesión, LandingPage redirige a /dashboard sin flasheo) */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LandingPage />} />

      {/* Rutas protegidas dentro del AppShell mobile-first */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/ai" element={<AiPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* Fallback limpio */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
