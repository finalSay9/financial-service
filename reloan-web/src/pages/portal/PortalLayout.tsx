import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import NotificationBell from '../../components/NotificationBell';

const links = [
  { to: '/portal', label: 'Home', end: true },
  { to: '/portal/loans', label: 'Loans' },
  { to: '/portal/kyc', label: 'Identity' },
  { to: '/portal/profile', label: 'Profile' },
];

export default function PortalLayout() {
  const { borrower, logout } = useBorrowerAuth();
  const navigate = useNavigate();
  const initials = (borrower?.name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-brand-600 text-white shadow-sm print:hidden">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-5 py-3">
          <span className="grid size-9 place-items-center rounded-xl bg-white font-display font-bold text-brand-700">R</span>
          <nav className="flex flex-1 gap-1">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end}
                className={({ isActive }) => `rounded-full px-4 py-1.5 text-sm font-medium transition ${isActive ? 'bg-white text-brand-700 shadow-sm' : 'text-white/90 hover:bg-white/10'}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <NotificationBell />
          <span title={borrower?.name} className="grid size-9 place-items-center rounded-xl bg-white/10 text-sm font-semibold">{initials}</span>
          <button aria-label="Sign out" onClick={async () => { await logout(); navigate('/portal/login'); }}
            className="grid size-9 place-items-center rounded-xl text-white/90 hover:bg-white/10"><LogOut size={18} /></button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-8 print:max-w-none print:p-0"><Outlet /></main>
    </div>
  );
}
