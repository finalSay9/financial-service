import { AlertTriangle, ArrowUpRight, Banknote, Percent, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { loans, weeklyCollections } from '../data/mock';
import { money, shortDate } from '../lib/format';

export default function Dashboard() {
  const { staff } = useAuth();
  const max = Math.max(...weeklyCollections.map((w) => w.value));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Welcome back{staff ? `, ${staff.name.split(' ')[0]}` : ''}</h1>
        <p className="text-ink-soft">Here is where the portfolio stands today.</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Outstanding portfolio" value={money(48250)} note="Across 62 active loans" icon={Banknote} tone="brand" />
        <StatCard label="Disbursed this month" value={money(12400)} note="18 loans released" icon={TrendingUp} tone="cyan" />
        <StatCard label="Collection rate" value="94.2%" note="Due vs. paid, last 30 days" icon={Percent} tone="emerald" />
        <StatCard label="Overdue" value={money(3180)} note="7 installments past grace period" icon={AlertTriangle} tone="coral" />
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        {/* Hero card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 p-6 text-white xl:col-span-1">
          <div className="absolute -right-10 -top-10 size-44 rounded-full bg-white/25 blur-2xl" />
          <p className="text-sm text-brand-100">Expected this week</p>
          <p className="num mt-2 font-display text-4xl font-bold">{money(6820)}</p>
          <div className="mt-6 flex items-center gap-4">
            <div
              className="grid size-20 place-items-center rounded-full"
              style={{ background: 'conic-gradient(white 72%, rgba(255,255,255,.12) 0)' }}
            >
              <span className="num grid size-14 place-items-center rounded-full bg-brand-700 font-display text-lg font-bold">72%</span>
            </div>
            <p className="text-sm text-brand-100">of this week's installments are already collected.</p>
          </div>
          <Link to="/loans" className="mt-6 inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
            Review collections <ArrowUpRight size={16} />
          </Link>
        </div>

        {/* Bars */}
        <div className="card-sky rounded-3xl p-6 shadow-sm ring-1 ring-brand-200/60 xl:col-span-2">
          <h2 className="font-display text-lg font-bold">Weekly collections</h2>
          <p className="text-sm text-ink-soft">Share of due amount collected</p>
          <div className="mt-6 flex h-44 items-end gap-3">
            {weeklyCollections.map((w) => (
              <div key={w.label} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-xl bg-gradient-to-t from-brand-600 to-brand-500"
                    style={{ height: `${(w.value / max) * 100}%` }}
                    title={`${w.value}%`}
                  />
                </div>
                <span className="text-xs text-ink-soft">{w.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent loans */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-200/60">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Recent loans</h2>
          <Link to="/loans" className="text-sm font-semibold text-brand-600 hover:underline">View all</Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-brand-50 text-brand-700">
              <tr>
                <th className="px-3 py-2.5 font-medium">Borrower</th>
                <th className="px-3 py-2.5 font-medium">Amount</th>
                <th className="px-3 py-2.5 font-medium">Next due</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {loans.slice(0, 5).map((l) => (
                <tr key={l.id} className="border-t border-mist">
                  <td className="px-3 py-3">
                    <p className="font-semibold">{l.borrower}</p>
                    <p className="num text-xs text-ink-soft">{l.loanNumber}</p>
                  </td>
                  <td className="num px-3 py-3">{money(l.amount)}</td>
                  <td className="px-3 py-3">{shortDate(l.nextDue)}</td>
                  <td className="px-3 py-3"><StatusBadge status={l.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
