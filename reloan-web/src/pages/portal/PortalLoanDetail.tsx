import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import ErrorNote from '../../components/ErrorNote';
import ScheduleTable from '../../components/ScheduleTable';
import Stat from '../../components/Stat';
import StatusBadge from '../../components/StatusBadge';
import PayModal from './PayModal';
import Timeline from '../../components/Timeline';
import { borrowerClient, errText } from '../../lib/api';
import { FREQ_TEXT, fmtMoney, longDate, termText } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { LoanDetail } from '../../types';

const api = borrowerClient.api;
const HEADLINE: Record<string, string> = {
  PENDING: 'We received your application', UNDER_REVIEW: 'Your application is being reviewed', APPROVED: 'Approved. Funds will be released soon',
  REJECTED: 'This application was not approved', DISBURSED: 'Your loan is active', CLOSED: 'Fully repaid. Thank you!',
  DEFAULTED: 'This loan is overdue', CANCELLED: 'You cancelled this application',
};

export default function PortalLoanDetail() {
  const { id } = useParams();
  const { data: loan, error, reload } = useApi(() => api<LoanDetail>(`/loans/${id}`), [id]);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  if (error && !loan) return <ErrorNote text={error} />;
  if (!loan) return <div className="grid place-items-center py-20 text-brand-700"><Loader2 className="animate-spin" /></div>;

  const m = (v: string) => fmtMoney(v, loan.currency);
  const canPay = (loan.status === 'DISBURSED' || loan.status === 'DEFAULTED') && Number(loan.summary.outstanding) > 0;
  const cancellable = ['PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(loan.status);

  async function cancel() {
    if (!window.confirm('Cancel this application? This cannot be undone.')) return;
    setCancelError(null);
    try { await api(`/loans/${id}/cancel`, { method: 'POST' }); reload(); } catch (e) { setCancelError(errText(e)); }
  }

  return (
    <div className="space-y-6">
      <Link to="/portal/loans" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={15} /> My loans</Link>

      <section className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 p-7 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="num text-sm text-white/90">{loan.loanNumber} · {loan.product.name}</p>
            <h1 className="mt-1 font-display text-2xl font-bold">{HEADLINE[loan.status]}</h1>
          </div>
          <StatusBadge status={loan.status} />
        </div>
        <p className="num mt-5 font-display text-4xl font-bold">{m(loan.amount)}</p>
        <p className="text-sm text-white/90">{termText(loan.termValue, loan.termUnit)}, paid {FREQ_TEXT[loan.repaymentFrequency]} · {m(loan.totalPayable)} to repay in total</p>
        {canPay && (
          <button onClick={() => setPaying(true)} className="mt-5 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">Pay now</button>
        )}
        {(loan.status === 'DISBURSED' || loan.status === 'DEFAULTED' || loan.status === 'CLOSED') && (
          <Link to={`/portal/loans/${loan.id}/statement`} className={`${canPay ? 'ml-3' : 'mt-5'} mt-5 inline-block rounded-full bg-white/15 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/25`}>Statement</Link>
        )}
        {loan.status === 'REJECTED' && loan.rejectionReason && <p className="mt-4 rounded-2xl bg-white/15 p-3 text-sm">Reason: {loan.rejectionReason}</p>}
      </section>

      {(loan.status === 'DISBURSED' || loan.status === 'DEFAULTED' || loan.status === 'CLOSED') && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <Stat label="Paid so far" value={m(loan.summary.totalPaid)} />
          <Stat label="Still to pay" value={m(loan.summary.outstanding)} />
          <Stat label="Next payment" value={loan.summary.nextDue ? m(loan.summary.nextDue.amount) : '—'}
            sub={loan.summary.nextDue ? `Due ${longDate(loan.summary.nextDue.dueDate)}` : undefined} />
        </div>
      )}

      <section>
        <h2 className="mb-3 font-display text-lg font-bold">Repayment plan</h2>
        <ScheduleTable repayments={loan.repayments} preview={loan.schedulePreview} currency={loan.currency} />
      </section>

      <section className="card-sky rounded-3xl p-6">
        <h2 className="mb-4 font-display text-lg font-bold">Progress</h2>
        <Timeline items={loan.statusHistory} />
      </section>

      {paying && (
        <PayModal loanId={loan.id} currency={loan.currency} outstanding={loan.summary.outstanding} suggested={loan.summary.nextDue?.amount}
          onClose={(paid) => { setPaying(false); if (paid) reload(); }} />
      )}

      <ErrorNote text={cancelError} />
      {cancellable && (
        <button onClick={() => void cancel()} className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-coral-600 ring-1 ring-coral-500/40 hover:bg-coral-100">
          Cancel application
        </button>
      )}
    </div>
  );
}
