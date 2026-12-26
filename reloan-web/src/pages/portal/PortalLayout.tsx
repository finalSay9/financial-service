import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, LogOut, ShieldCheck, User, Wallet } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import NotificationBell from '../../components/NotificationBell';

const links = [
  { to: '/portal', label: 'Home', icon: Home, end: true },
  { to: '/portal/loans', label: 'Loans', icon: Wallet },
  { to: '/portal/kyc', label: 'Identity', icon: ShieldCheck },
  { to: '/portal/profile', label: 'Profile', icon: User },
];

export default function PortalLayout() {
  const { borrower, logout } = useBorrowerAuth();
  const navigate = useNavigate();
  const initials = (borrower?.name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-brand-600 text-white shadow-sm print:hidden">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5">
          <span className="grid size-9 place-items-center rounded-xl bg-white font-display font-bold text-brand-700">R</span>
          <span className="font-display text-lg font-bold md:hidden">Reloan</span>

          {/* Tablet and up: links in the header. Phones use the bottom bar. */}
          <nav className="hidden flex-1 gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end}
                className={({ isActive }) => `rounded-full px-4 py-1.5 text-sm font-medium transition ${isActive ? 'bg-white text-brand-700 shadow-sm' : 'text-white/90 hover:bg-white/10'}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <NotificationBell />
            <span title={borrower?.name} className="grid size-9 place-items-center rounded-xl bg-white/10 text-sm font-semibold">{initials}</span>
            <button aria-label="Sign out" onClick={async () => { await logout(); navigate('/portal/login'); }}
              className="grid size-9 place-items-center rounded-xl text-white/90 hover:bg-white/10"><LogOut size={18} /></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 pb-28 sm:px-5 md:py-8 md:pb-8 print:max-w-none print:p-0"><Outlet /></main>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-brand-100 bg-white px-2 pt-1.5 md:hidden print:hidden"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}>
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex min-w-16 flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium ${isActive ? 'bg-brand-600 text-white' : 'text-ink-soft'}`}>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
