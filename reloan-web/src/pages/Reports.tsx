import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Loader2 } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import ErrorNote from '../components/ErrorNote';
import Field, { inputCls } from '../components/Field';
import { staffClient, errText } from '../lib/api';
import { saveBlob } from '../lib/download';
import { fmtMoney } from '../lib/format';
import { useApi } from '../lib/useApi';
import type { ArrearsReport } from '../types';

const { api, download } = staffClient;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const TONE: Record<string, string> = { '1-30': 'border-sun-400', '31-60': 'border-orange-500', '61-90': 'border-coral-500', '90+': 'border-red-700' };

export default function Reports() {
  const { staff } = useAuth();
  const canExport = staff?.role === 'ACCOUNTANT' || staff?.role === 'SUPER_ADMIN';
  const { data, error, loading } = useApi(() => api<ArrearsReport>('/admin/reports/arrears'), []);
  const m = (v: string) => fmtMoney(v, data?.currency ?? 'USD');

  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 86_400_000)));
  const [to, setTo] = useState(iso(new Date()));
  const [status, setStatus] = useState('');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-ink-soft">{data ? `Portfolio at risk as of ${data.asOf}` : 'Loading…'}</p>
        </div>
        {canExport && <ExportButton label="Export arrears" path="/admin/reports/export/arrears.csv" filename={`arrears-${iso(new Date())}.csv`} />}
      </div>

      <ErrorNote text={error} />
      {loading && !data && <div className="grid place-items-center py-16 text-brand-700"><Loader2 className="animate-spin" /></div>}

      {data && (
        <>
          <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            <div className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 p-6 text-white shadow-lg col-span-2 lg:col-span-1">
              <p className="text-sm text-white/90">Portfolio at risk</p>
              <p className="num mt-1 font-display text-4xl font-bold">{data.par === null ? '—' : `${data.par}%`}</p>
              <p className="mt-2 text-xs text-white/90">of the {m(data.totalOutstanding)} outstanding is on loans with a late installment</p>
            </div>
            {data.buckets.map((b) => (
              <div key={b.bucket} className={`card-sky rounded-3xl border-l-4 p-5 ${TONE[b.bucket]}`}>
                <p className="text-sm text-ink-soft">{b.bucket} days late</p>
                <p className="num mt-1 font-display text-2xl font-bold">{b.loans} {b.loans === 1 ? 'loan' : 'loans'}</p>
                <p className="mt-1 text-xs text-ink-soft">{m(b.overdueAmount)} overdue</p>
                <p className="text-xs text-ink-soft">{m(b.outstanding)} at risk</p>
              </div>
            ))}
          </section>

          <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-200/60">
            <h2 className="font-display text-lg font-bold">Loans in arrears</h2>
            {data.loans.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">No loan has a late installment. 🎉</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-brand-50 text-brand-700">
                    <tr>{['Borrower', 'Days late', 'Overdue', 'Outstanding'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {data.loans.map((l) => (
                      <tr key={l.loanId} className="border-t border-mist hover:bg-brand-50/60">
                        <td className="px-3 py-3">
                          <Link to={`/loans/${l.loanId}`} className="font-semibold hover:underline">{l.borrower.name}</Link>
                          <p className="num text-xs text-ink-soft">{l.loanNumber} · {l.borrower.phone}</p>
                        </td>
                        <td className="num px-3 py-3 font-semibold">{l.daysPastDue}</td>
                        <td className="num px-3 py-3 text-coral-600">{m(l.overdueAmount)}</td>
                        <td className="num px-3 py-3">{m(l.outstanding)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {canExport && (
        <section className="card-sky rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold">Exports (CSV)</h2>
          <p className="text-sm text-ink-soft">Open in Excel or Sheets. Exports contain personal data, and each one is recorded in the audit log.</p>
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <p className="font-semibold">Transactions</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="From"><input type="date" className={inputCls} value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
                <Field label="To"><input type="date" className={inputCls} value={to} min={from} max={iso(new Date())} onChange={(e) => setTo(e.target.value)} /></Field>
              </div>
              <ExportButton label="Download transactions" path={`/admin/reports/export/transactions.csv?from=${from}&to=${to}`} filename={`transactions-${from}-to-${to}.csv`} />
            </div>
            <div className="space-y-3">
              <p className="font-semibold">Loans</p>
              <Field label="Status">
                <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All</option>
                  {['PENDING', 'UNDER_REVIEW', 'APPROVED', 'DISBURSED', 'DEFAULTED', 'CLOSED', 'REJECTED', 'CANCELLED'].map((s) => <option key={s} value={s}>{s.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}</option>)}
                </select>
              </Field>
              <ExportButton label="Download loans" path={`/admin/reports/export/loans.csv${status ? `?status=${status}` : ''}`} filename={`loans-${status || 'all'}.csv`} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function ExportButton({ label, path, filename }: { label: string; path: string; filename: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true); setError(null);
    try { saveBlob(await download(path), filename); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-2">
      <button onClick={() => void run()} disabled={busy}
        className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} {label}
      </button>
      <ErrorNote text={error} />
    </div>
  );
}
