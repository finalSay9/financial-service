import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Printer } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import ErrorNote from '../../components/ErrorNote';
import { borrowerClient } from '../../lib/api';
import { FREQ_TEXT, dateTime, fmtMoney, longDate, termText } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { BorrowerTxn, LoanDetail } from '../../types';

const api = borrowerClient.api;

/** Print-friendly. "Print / save as PDF" uses the browser, so no PDF library is needed. */
export default function PortalStatement() {
  const { id } = useParams();
  const { borrower } = useBorrowerAuth();
  const loan = useApi(() => api<LoanDetail>(`/loans/${id}`), [id]);
  const txns = useApi(() => api<BorrowerTxn[]>(`/loans/${id}/transactions`), [id]);

  if (loan.error) return <ErrorNote text={loan.error} />;
  const l = loan.data;
  if (!l) return <div className="grid place-items-center py-20 text-brand-700"><Loader2 className="animate-spin" /></div>;
  const m = (v: string) => fmtMoney(v, l.currency);
  const th = 'px-3 py-2 text-left font-medium';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link to={`/portal/loans/${l.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={15} /> Back to loan</Link>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          <Printer size={16} /> Print / save as PDF
        </button>
      </div>

      <article className="mx-auto max-w-3xl space-y-6 rounded-3xl bg-white p-8 text-ink shadow-sm ring-1 ring-brand-200/60 print:max-w-none print:rounded-none print:p-0 print:shadow-none print:ring-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-200 pb-5">
          <div>
            <p className="font-display text-2xl font-bold text-brand-700">Reloan</p>
            <p className="text-sm text-ink-soft">Loan statement</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">{borrower?.name}</p>
            <p className="num text-ink-soft">{borrower?.phone}</p>
            <p className="text-ink-soft">Generated {dateTime(new Date().toISOString())}</p>
          </div>
        </header>

        <section>
          <h2 className="font-display text-lg font-bold">Loan {l.loanNumber}</h2>
          <p className="text-sm text-ink-soft">{l.product.name} · {termText(l.termValue, l.termUnit)}, paid {FREQ_TEXT[l.repaymentFrequency]} · status {l.status.toLowerCase().replace('_', ' ')}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            {([
              ['Amount borrowed', m(l.amount)], ['Total interest', m(l.totalInterest)], ['Total fees', m(l.totalFees)],
              ['Total to repay', m(l.totalPayable)], ['Paid so far', m(l.summary.totalPaid)], ['Still to pay', m(l.summary.outstanding)],
              ['Disbursed', longDate(l.disbursedAt)], ['First payment', longDate(l.firstPaymentDueAt)], ['Final payment', longDate(l.maturityDate)],
            ] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-ink-soft">{k}</dt><dd className="num font-semibold">{v}</dd></div>)}
          </dl>
        </section>

        <section>
          <h2 className="mb-2 font-display text-lg font-bold">Payments and payout</h2>
          {txns.data?.length === 0 && <p className="text-sm text-ink-soft">No money has moved yet.</p>}
          {txns.data && txns.data.length > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-brand-700"><tr><th className={th}>Date</th><th className={th}>Type</th><th className={th}>Reference</th><th className={`${th} text-right`}>Amount</th></tr></thead>
              <tbody>
                {txns.data.map((t) => (
                  <tr key={t.id} className="border-t border-mist">
                    <td className="px-3 py-2">{dateTime(t.createdAt)}</td>
                    <td className="px-3 py-2">{({ DISBURSEMENT: 'Loan paid out', REPAYMENT: 'Repayment', ADJUSTMENT: 'Late fee waived', REFUND: 'Refund' } as Record<string, string>)[t.type] ?? t.type}</td>
                    <td className="num px-3 py-2">{t.reference}</td>
                    <td className="num px-3 py-2 text-right font-semibold">{m(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {l.repayments.length > 0 && (
          <section>
            <h2 className="mb-2 font-display text-lg font-bold">Repayment schedule</h2>
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-brand-700">
                <tr><th className={th}>#</th><th className={th}>Due</th><th className={`${th} text-right`}>Amount due</th><th className={`${th} text-right`}>Paid</th><th className={th}>Status</th></tr>
              </thead>
              <tbody>
                {l.repayments.map((r) => (
                  <tr key={r.installmentNumber} className="border-t border-mist">
                    <td className="num px-3 py-2">{r.installmentNumber}</td>
                    <td className="px-3 py-2">{longDate(r.dueDate)}</td>
                    <td className="num px-3 py-2 text-right">{m(r.amountDue)}</td>
                    <td className="num px-3 py-2 text-right">{m(r.amountPaid)}</td>
                    <td className="px-3 py-2">{r.status.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <p className="border-t border-brand-200 pt-4 text-xs text-ink-soft">This statement shows confirmed payments only. Late fees, where charged, are included in the amount due.</p>
      </article>
    </div>
  );
}
