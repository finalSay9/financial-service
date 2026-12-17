import { Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole, RequireSession } from './auth/guards';
import Layout from './components/Layout';
import Borrowers from './pages/Borrowers';
import ChangePassword from './pages/ChangePassword';
import Dashboard from './pages/Dashboard';
import Loans from './pages/Loans';
import Login from './pages/Login';
import Placeholder from './pages/Placeholder';
import StaffPage from './pages/Staff';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Signed in, but may still owe a password change */}
      <Route element={<RequireSession />}>
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>

      {/* Fully authenticated app */}
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="loans" element={<Loans />} />
          <Route path="borrowers" element={<Borrowers />} />
          <Route path="kyc" element={<Placeholder title="KYC review" hint="Verification attempts that need a compliance officer will appear here." />} />
          <Route path="products" element={<Placeholder title="Loan products" hint="Create and edit the terms borrowers can apply for." />} />
          <Route element={<RequireRole roles={['SUPER_ADMIN']} />}>
            <Route path="staff" element={<StaffPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
