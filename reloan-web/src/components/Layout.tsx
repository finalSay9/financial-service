import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  Bell, LayoutDashboard, LogOut, Package, Search, ShieldCheck, UserCog, Users, Wallet,
} from 'lucide-react';

const nav = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/loans', label: 'Loans', icon: Wallet },
  { to: '/borrowers', label: 'Borrowers', icon: Users },
  { to: '/kyc', label: 'KYC review', icon: ShieldCheck },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/staff', label: 'Staff', icon: UserCog, superOnly: true },
];

export default function Layout() {
  const navigate = useNavigate();
  const { staff, logout } = useAuth();
  const items = nav.filter((n) => !n.superOnly || staff?.role === 'SUPER_ADMIN');
  const initials = (staff?.name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col bg-pine-900 p-5 text-pine-100 lg:flex">
        <div className="flex items-center gap-3 px-2 py-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-sun-400 font-display text-lg font-bold text-pine-950">R</span>
          <span className="font-display text-xl font-bold text-white">Reloan</span>
        </div>

        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-white/10 text-white shadow-[inset_3px_0_0_var(--color-sun-400)]' : 'text-pine-200 hover:bg-white/5'
                }`
              }
            >
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>

        <button
          onClick={async () => { await logout(); navigate('/login'); }}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-pine-200 hover:bg-white/5"
        >
          <LogOut size={18} /> Sign out
        </button>
      </aside>

      {/* Main */}
      <div className="min-w-0 pb-20 lg:pb-0">
        <header className="sticky top-0 z-10 flex items-center gap-3 bg-mist/80 px-5 py-4 backdrop-blur lg:px-8">
          <label className="flex max-w-md flex-1 items-center gap-2 rounded-2xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-black/5">
            <Search size={16} className="text-ink-soft" />
            <input className="w-full bg-transparent text-sm outline-none placeholder:text-ink-soft" placeholder="Search loans or borrowers" />
          </label>
          <button aria-label="Notifications" className="relative grid size-10 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
            <Bell size={18} />
            <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-coral-500" />
          </button>
          <span title={staff ? `${staff.name} (${staff.email})` : undefined} className="grid size-10 place-items-center rounded-2xl bg-pine-800 text-sm font-semibold text-white">{initials}</span>
        </header>

        <main className="px-5 pb-8 pt-2 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around bg-pine-900 py-2 lg:hidden">
        {items.slice(0, 4).map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] ${isActive ? 'text-sun-400' : 'text-pine-200'}`}>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
