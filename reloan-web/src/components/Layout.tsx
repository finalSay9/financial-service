import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, LayoutDashboard, LogOut, Menu, MoreHorizontal, Package, Search, ShieldCheck, UserCog, Users, Wallet, X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import type { StaffRole } from '../types';

const nav = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/loans', label: 'Loans', icon: Wallet },
  { to: '/borrowers', label: 'Borrowers', icon: Users, roles: ['LOAN_OFFICER', 'COMPLIANCE_OFFICER', 'SUPER_ADMIN'] as StaffRole[] },
  { to: '/kyc', label: 'KYC review', icon: ShieldCheck, roles: ['COMPLIANCE_OFFICER', 'SUPER_ADMIN'] as StaffRole[] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['LOAN_OFFICER', 'ACCOUNTANT', 'SUPER_ADMIN'] as StaffRole[] },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/staff', label: 'Staff', icon: UserCog, roles: ['SUPER_ADMIN'] as StaffRole[] },
];

const sideLink = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition lg:py-2.5 ${
    isActive ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30' : 'text-ink-soft hover:bg-brand-50 hover:text-brand-700'
  }`;

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { staff, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const items = nav.filter((n) => !n.roles || (staff !== null && n.roles.includes(staff.role)));
  const initials = (staff?.name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  // The bottom bar has room for four slots. With more pages than that, the last slot becomes "More".
  const bottom = items.length > 4 ? items.slice(0, 3) : items;
  const signOut = async () => { await logout(); navigate('/login'); };

  useEffect(() => { setMenuOpen(false); }, [location.pathname]); // close the menu after choosing a page

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [menuOpen]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-brand-100 bg-gradient-to-b from-white via-brand-50 to-brand-200 p-5 text-ink lg:flex">
        <div className="flex items-center gap-3 px-2 py-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-brand-600 font-display text-lg font-bold text-white">R</span>
          <span className="font-display text-xl font-bold text-brand-800">Reloan</span>
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={sideLink}><Icon size={18} /> {label}</NavLink>
          ))}
        </nav>
        <button onClick={() => void signOut()} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-soft hover:bg-brand-50 hover:text-brand-700">
          <LogOut size={18} /> Sign out
        </button>
      </aside>

      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="sticky top-0 z-10 flex items-center gap-2 bg-mist/80 px-4 py-3 backdrop-blur sm:gap-3 lg:px-8 lg:py-4">
          <button onClick={() => setMenuOpen(true)} aria-label="Open menu" className="grid size-10 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-brand-200/60 lg:hidden">
            <Menu size={20} />
          </button>
          <span className="font-display text-lg font-bold text-brand-800 lg:hidden">Reloan</span>

          <label className="ml-0 hidden max-w-md flex-1 items-center gap-2 rounded-2xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-brand-200/60 lg:flex">
            <Search size={16} className="text-ink-soft" />
            <input className="w-full bg-transparent text-sm outline-none placeholder:text-ink-soft" placeholder="Search loans or borrowers" />
          </label>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button aria-label="Notifications" className="relative grid size-10 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-brand-200/60">
              <Bell size={18} />
              <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-coral-500" />
            </button>
            <span title={staff ? `${staff.name} (${staff.email})` : undefined} className="grid size-10 place-items-center rounded-2xl bg-brand-600 text-sm font-semibold text-white">{initials}</span>
          </div>
        </header>

        <main className="px-4 pb-8 pt-2 sm:px-5 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Phone: bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-brand-100 bg-white px-2 pt-1.5 lg:hidden"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}>
        {bottom.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex min-w-16 flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium ${isActive ? 'bg-brand-600 text-white' : 'text-ink-soft'}`}>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
        {items.length > 4 && (
          <button onClick={() => setMenuOpen(true)} className="flex min-w-16 flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium text-ink-soft">
            <MoreHorizontal size={20} /> More
          </button>
        )}
      </nav>

      {/* Phone: slide-in menu with every page */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-brand-950/50 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-2xl bg-brand-600 font-display text-lg font-bold text-white">R</span>
                <span className="font-display text-xl font-bold text-brand-800">Reloan</span>
              </div>
              <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="grid size-10 place-items-center rounded-xl hover:bg-mist"><X size={20} /></button>
            </div>
            <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto">
              {items.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={sideLink}><Icon size={18} /> {label}</NavLink>
              ))}
            </nav>
            <div className="mt-4 border-t border-brand-100 pt-4">
              <p className="truncate text-sm font-semibold">{staff?.name}</p>
              <p className="truncate text-xs text-ink-soft">{staff?.email}</p>
              <button onClick={() => void signOut()} className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-coral-600 hover:bg-coral-100">
                <LogOut size={18} /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
