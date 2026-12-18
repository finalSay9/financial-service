import { Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireBorrower, RequireRole, RequireSession } from './auth/guards';
import Layout from './components/Layout';
import Borrowers from './pages/Borrowers';
import ChangePassword from './pages/ChangePassword';
import Dashboard from './pages/Dashboard';
import Kyc from './pages/Kyc';
import Loans from './pages/Loans';
import Login from './pages/Login';
import Placeholder from './pages/Placeholder';
import PortalHome from './pages/portal/PortalHome';
import PortalKyc from './pages/portal/PortalKyc';
import PortalLayout from './pages/portal/PortalLayout';
import PortalLogin from './pages/portal/PortalLogin';
import PortalProfile from './pages/portal/PortalProfile';
import PortalRegister from './pages/portal/PortalRegister';
import StaffPage from './pages/Staff';

export default function App() {
  return (
    <Routes>
      {/* ---------- Borrower portal ---------- */}
      <Route path="/portal/login" element={<PortalLogin />} />
      <Route path="/portal/register" element={<PortalRegister />} />
      <Route path="/portal" element={<RequireBorrower />}>
        <Route element={<PortalLayout />}>
          <Route index element={<PortalHome />} />
          <Route path="kyc" element={<PortalKyc />} />
          <Route path="profile" element={<PortalProfile />} />
        </Route>
      </Route>

      {/* ---------- Staff ---------- */}
      <Route path="/login" element={<Login />} />
      <Route element={<RequireSession />}>
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="loans" element={<Loans />} />
          <Route element={<RequireRole roles={['LOAN_OFFICER', 'COMPLIANCE_OFFICER', 'SUPER_ADMIN']} />}>
            <Route path="borrowers" element={<Borrowers />} />
          </Route>
          <Route element={<RequireRole roles={['COMPLIANCE_OFFICER', 'SUPER_ADMIN']} />}>
            <Route path="kyc" element={<Kyc />} />
          </Route>
          <Route path="products" element={<Placeholder title="Loan products" hint="Create and edit the terms borrowers can apply for." />} />
          <Route element={<RequireRole roles={['SUPER_ADMIN']} />}>
            <Route path="staff" element={<StaffPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
