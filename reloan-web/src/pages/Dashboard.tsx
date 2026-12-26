import { AlertTriangle, ArrowUpRight, Banknote, ClipboardCheck, FileSearch, Loader2, Percent, TrendingUp, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import ErrorNote from '../components/ErrorNote';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { api } from '../lib/api';
import { fmtMoney, longDate, shortDate } from '../lib/format';
import { useApi } from '../lib/useApi';
import type { LoanListItem, Page, Stats } from '../types';

export default function Dashboard() {
  const { staff } = useAuth();
  const stats = useApi(() => api<Stats>('/admin/stats/overview'), []);
  const recent = useApi(() => api<Page<LoanListItem>>('/admin/loans?limit=5'), []);
  const s = stats.data;
  const canKyc = staff?.role === 'COMPLIANCE_OFFICER' || staff?.role === 'SUPER_ADMIN';
  const m = (v: string) => fmtMoney(v, s?.currency ?? 'USD');
  const max = s ? Math.max(...s.weeklyCollections.map((w) => Number(w.amount)), 1) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Welcome back{staff ? `, ${staff.name.split(' ')[0]}` : ''}</h1>
        <p className="text-ink-soft">Here is where the portfolio stands today.</p>
      </div>

      <ErrorNote text={stats.error} />
      {!s && !stats.error && <div className="grid place-items-center py-16 text-brand-700"><Loader2 className="animate-spin" /></div>}

      {s && (
        <>
          <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Outstanding portfolio" value={m(s.outstanding)} note={`Across ${s.activeLoans} active ${s.activeLoans === 1 ? 'loan' : 'loans'}`} icon={Wallet} tone="brand" />
            <StatCard label="Disbursed this month" value={m(s.disbursedThisMonth)} note={`${m(s.collectedThisMonth)} collected so far`} icon={TrendingUp} tone="cyan" />
            <StatCard label="Collection rate" value={s.collectionRate === null ? '—' : `${s.collectionRate}%`} note="Paid vs. due, last 30 days" icon={Percent} tone="emerald" />
            <StatCard label="Overdue" value={m(s.overdue.amount)} note={`${s.overdue.count} ${s.overdue.count === 1 ? 'installment' : 'installments'} late`} icon={AlertTriangle} tone="coral" />
          </section>

          <section className="grid gap-4 xl:grid-cols-3">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 p-6 text-white shadow-lg">
              <div className="absolute -right-10 -top-10 size-44 rounded-full bg-white/25 blur-2xl" />
              <p className="relative text-sm text-white/90">Due in the next 7 days</p>
              <p className="num relative mt-2 font-display text-4xl font-bold">{m(s.dueNext7Days.amount)}</p>
              <p className="relative text-sm text-white/90">{s.dueNext7Days.count} {s.dueNext7Days.count === 1 ? 'installment' : 'installments'}</p>
              <div className="relative mt-6 flex items-center gap-4">
                <div className="grid size-20 place-items-center rounded-full" style={{ background: `conic-gradient(white ${s.collectionRate ?? 0}%, rgba(255,255,255,.2) 0)` }}>
                  <span className="num grid size-14 place-items-center rounded-full bg-brand-700 font-display text-lg font-bold">{s.collectionRate === null ? '—' : `${Math.round(s.collectionRate)}%`}</span>
                </div>
                <p className="text-sm text-white/90">of what fell due in the last 30 days has been paid.</p>
              </div>
              <Link to="/loans?status=DEFAULTED" className="relative mt-6 inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                Review late loans <ArrowUpRight size={16} />
              </Link>
            </div>

            <div className="card-sky rounded-3xl p-6 xl:col-span-2">
              <h2 className="font-display text-lg font-bold">Weekly collections</h2>
              <p className="text-sm text-ink-soft">Repayments received, last 6 weeks</p>
              <div className="mt-6 flex h-44 items-end gap-3">
                {s.weeklyCollections.map((w) => (
                  <div key={w.weekStart} className="flex flex-1 flex-col items-center gap-2">
                    <span className="num hidden text-[11px] text-ink-soft sm:block">{Number(w.amount) > 0 ? m(w.amount) : ''}</span>
                    <div className="flex w-full flex-1 items-end">
                      <div className="w-full rounded-t-xl bg-gradient-to-t from-brand-700 to-brand-500" style={{ height: `${Math.max(3, (Number(w.amount) / max) * 100)}%` }} title={m(w.amount)} />
                    </div>
                    <span className="text-xs text-ink-soft">{shortDate(w.weekStart)}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <Queue icon={ClipboardCheck} label="Applications to review" value={s.queues.pendingApplications} to="/loans?status=PENDING" />
            <Queue icon={Banknote} label="Approved, awaiting disbursement" value={s.queues.awaitingDisbursement} to="/loans?status=APPROVED" />
            <Queue icon={FileSearch} label="Identity checks to review" value={s.queues.kycReview} to={canKyc ? '/kyc' : undefined} />
          </section>
        </>
      )}

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-200/60">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Recent loans</h2>
          <Link to="/loans" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link>
        </div>
        {recent.data?.items.length === 0 && <p className="mt-4 text-sm text-ink-soft">No loans yet.</p>}
        {recent.data && recent.data.items.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-brand-50 text-brand-700">
                <tr>{['Borrower', 'Amount', 'Applied', 'Status'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {recent.data.items.map((l) => (
                  <tr key={l.id} className="border-t border-mist hover:bg-brand-50/60">
                    <td className="px-3 py-3"><Link to={`/loans/${l.id}`} className="font-semibold hover:underline">{l.borrower?.name}</Link><p className="num text-xs text-ink-soft">{l.loanNumber}</p></td>
                    <td className="num px-3 py-3">{fmtMoney(l.amount, l.currency)}</td>
                    <td className="px-3 py-3">{longDate(l.createdAt)}</td>
                    <td className="px-3 py-3"><StatusBadge status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Queue({ icon: Icon, label, value, to }: { icon: typeof Wallet; label: string; value: number; to?: string }) {
  const body = (
    <div className={`card-sky flex items-center gap-4 rounded-3xl p-5 transition ${to ? 'hover:-translate-y-0.5 hover:shadow-lg' : ''}`}>
      <span className={`grid size-11 place-items-center rounded-2xl ${value > 0 ? 'bg-brand-600 text-white' : 'bg-white text-brand-700'}`}><Icon size={20} /></span>
      <div><p className="num font-display text-2xl font-bold">{value}</p><p className="text-sm text-ink-soft">{label}</p></div>
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}
