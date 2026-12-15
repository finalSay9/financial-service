import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Loans from './pages/Loans';
import Borrowers from './pages/Borrowers';
import Placeholder from './pages/Placeholder';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="loans" element={<Loans />} />
        <Route path="borrowers" element={<Borrowers />} />
        <Route path="kyc" element={<Placeholder title="KYC review" hint="Verification attempts that need a compliance officer will appear here." />} />
        <Route path="products" element={<Placeholder title="Loan products" hint="Create and edit the terms borrowers can apply for." />} />
        <Route path="staff" element={<Placeholder title="Staff" hint="Super admins register staff and assign roles here." />} />
      </Route>
    </Routes>
  );
}
