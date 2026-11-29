import { HashRouter, Routes, Route } from 'react-router';
import AppShell from './components/layout/AppShell';
import DashboardPage from './pages/DashboardPage';
import AddLoanPage from './pages/AddLoanPage';
import EditLoanPage from './pages/EditLoanPage';
import LoanDetailPage from './pages/LoanDetailPage';
import StrategiesPage from './pages/StrategiesPage';
import SettingsPage from './pages/SettingsPage';
import InterestPage from './pages/InterestPage';
import LoginPage from './pages/LoginPage';
import RecoveryCodePage from './pages/RecoveryCodePage';
import { useAuthStore } from './store/auth-store';

export default function App() {
  const status = useAuthStore(s => s.status);
  const currentUser = useAuthStore(s => s.currentUser);
  const recoveryCode = useAuthStore(s => s.recoveryCode);

  if (!currentUser) return status === 'loading' ? null : <LoginPage />;
  if (recoveryCode) return <RecoveryCodePage code={recoveryCode} />;

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="add-loan" element={<AddLoanPage />} />
          <Route path="edit-loan/:id" element={<EditLoanPage />} />
          <Route path="loan/:id" element={<LoanDetailPage />} />
          <Route path="strategies" element={<StrategiesPage />} />
          <Route path="interest" element={<InterestPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
