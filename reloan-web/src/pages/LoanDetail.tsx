import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, Check, Loader2, Play, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import ErrorNote from '../components/ErrorNote';
import Field, { inputCls } from '../components/Field';
import Modal from '../components/Modal';
import ScheduleTable from '../components/ScheduleTable';
import Stat from '../components/Stat';
import StatusBadge from '../components/StatusBadge';
import Timeline from '../components/Timeline';
import { api, errText } from '../lib/api';
import { FREQ_TEXT, INTEREST_TEXT, dateTime, fmtMoney, longDate, termText } from '../lib/format';
import { useApi } from '../lib/useApi';
import type { AdminLoanDetail, PaymentResult, ScheduleRow, StaffRole, Txn } from '../types';

type Dialog = 'start' | 'approve' | 'reject' | 'disburse' | 'pay' | 'default' | null;
const TXN_LABEL: Record<string, string> = { DISBURSEMENT: 'Disbursement', REPAYMENT: 'Repayment', ADJUSTMENT: 'Late fee waived', REFUND: 'Refund' };
const TXN_SIGN: Record<string, string> = { DISBURSEMENT: '−', REPAYMENT: '+', REFUND: '−', ADJUSTMENT: '' };
const REVIEWERS: StaffRole[] = ['LOAN_OFFICER', 'SUPER_ADMIN'];
const CASHIERS: StaffRole[] = ['ACCOUNTANT', 'SUPER_ADMIN'];
const COLLECTORS: StaffRole[] = ['ACCOUNTANT', 'LOAN_OFFICER', 'SUPER_ADMIN'];

export default function LoanDetailPage() {
  const { id } = useParams();
  const { staff } = useAuth();
  const { data: loan, error, reload } = useApi(() => api<AdminLoanDetail>(`/admin/loans/${id}`), [id]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [waiving, setWaiving] = useState<ScheduleRow | null>(null);
  const [refunding, setRefunding] = useState<Txn | null>(null);

  if (error && !loan) return <ErrorNote text={error} />;
  if (!loan) return <div className="grid place-items-center py-20 text-brand-700"><Loader2 className="animate-spin" /></div>;

  const role = staff?.role;
  const can = (roles: StaffRole[]) => !!role && roles.includes(role);
  const m = (v: string) => fmtMoney(v, loan.currency);
  const s = loan.status;
  const reviewable = (s === 'PENDING' || s === 'UNDER_REVIEW') && can(REVIEWERS);
  const canDefault = s === 'DISBURSED' && can(REVIEWERS);
  const canWaive = (s === 'DISBURSED' || s === 'DEFAULTED') && can(REVIEWERS);

  async function act(path: string, body: unknown, done: string) {
    await api(`/admin/loans/${id}/${path}`, { method: 'POST', body });
    setDialog(null);
    setFlash(done);
    reload();
  }

  return (
    <div className="space-y-6">
      <Link to="/loans" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={15} /> All loans</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="num text-sm text-ink-soft">{loan.loanNumber}</p>
          <h1 className="font-display text-3xl font-bold tracking-tight">{loan.borrower.name}</h1>
          <p className="text-ink-soft">{loan.product.name} · {loan.purpose}</p>
        </div>
        <StatusBadge status={s} />
      </div>

      <ErrorNote text={flash} tone="success" />

      {(reviewable || canDefault || (s === 'APPROVED' && can(CASHIERS)) || ((s === 'DISBURSED' || s === 'DEFAULTED') && can(COLLECTORS))) && (
        <div className="card-sky flex flex-wrap items-center gap-3 rounded-3xl p-4">
          <p className="mr-auto text-sm font-semibold">Next step</p>
          {s === 'PENDING' && reviewable && <Btn icon={<Play size={15} />} onClick={() => setDialog('start')}>Start review</Btn>}
          {reviewable && <Btn icon={<Check size={15} />} primary onClick={() => setDialog('approve')}>Approve</Btn>}
          {reviewable && <Btn icon={<X size={15} />} danger onClick={() => setDialog('reject')}>Reject</Btn>}
          {s === 'APPROVED' && can(CASHIERS) && <Btn icon={<Banknote size={15} />} primary onClick={() => setDialog('disburse')}>Disburse {m(loan.amount)}</Btn>}
          {(s === 'DISBURSED' || s === 'DEFAULTED') && can(COLLECTORS) && <Btn icon={<Banknote size={15} />} primary onClick={() => setDialog('pay')}>Record payment</Btn>}
          {canDefault && <Btn icon={<X size={15} />} danger onClick={() => setDialog('default')}>Mark defaulted</Btn>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Principal" value={m(loan.amount)} sub={`${termText(loan.termValue, loan.termUnit)}, ${FREQ_TEXT[loan.repaymentFrequency]}`} />
        <Stat label="Total to repay" value={m(loan.totalPayable)} sub={`Interest ${m(loan.totalInterest)} · fees ${m(loan.totalFees)}`} />
        <Stat label="Paid so far" value={m(loan.summary.totalPaid)} />
        <Stat label="Outstanding" value={m(loan.summary.outstanding)}
          sub={loan.summary.nextDue ? `Next ${m(loan.summary.nextDue.amount)} on ${longDate(loan.summary.nextDue.dueDate)}` : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-sky rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold">Terms</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Item k="Interest" v={`${loan.interestRate}% a year, ${INTEREST_TEXT[loan.interestType]}`} />
            <Item k="Installments" v={String(loan.numberOfInstallments)} />
            <Item k="Applied" v={longDate(loan.createdAt)} />
            <Item k="Approved" v={longDate(loan.approvedAt)} />
            <Item k="Disbursed" v={longDate(loan.disbursedAt)} />
            <Item k="First payment" v={longDate(loan.firstPaymentDueAt)} />
            <Item k="Maturity" v={longDate(loan.maturityDate)} />
            {loan.rejectionReason && <Item k="Rejection reason" v={loan.rejectionReason} />}
          </dl>
        </section>
        <section className="card-sky rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold">Borrower</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Item k="Phone" v={loan.borrower.phone} />
            <Item k="Occupation" v={loan.borrower.occupation} />
            <Item k="Address" v={loan.borrower.address} />
            <div><dt className="text-xs text-ink-soft">Identity</dt><dd className="mt-0.5"><StatusBadge status={loan.borrower.kycStatus} /></dd></div>
          </dl>
          {loan.notes && <p className="mt-4 rounded-2xl bg-white/70 p-3 text-sm"><span className="font-semibold">Borrower note: </span>{loan.notes}</p>}
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold">Repayment schedule</h2>
        <ScheduleTable repayments={loan.repayments} preview={loan.schedulePreview} currency={loan.currency} onWaive={canWaive ? setWaiving : undefined} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-sky rounded-3xl p-6">
          <h2 className="mb-4 font-display text-lg font-bold">History</h2>
          <Timeline items={loan.statusHistory} />
        </section>
        <section className="card-sky rounded-3xl p-6">
          <h2 className="mb-4 font-display text-lg font-bold">Transactions</h2>
          {loan.transactions.length === 0 ? <p className="text-sm text-ink-soft">No money has moved yet.</p> : (
            <ul className="space-y-2">
              {loan.transactions.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {TXN_LABEL[t.type] ?? t.type} <span className="font-normal text-ink-soft">· {t.reference}</span>
                      {t.initiatedByType === 'BORROWER' && <span className="font-normal text-ink-soft"> · by borrower</span>}
                    </p>
                    <p className="text-xs text-ink-soft">{dateTime(t.createdAt)}</p>
                    {typeof t.metadata?.excess === 'string' && (t.metadata.excessRefunded ? (
                      <p className="mt-1 text-xs text-ink-soft">Excess of {m(t.metadata.excess)} refunded ({String(t.metadata.excessRefundReference ?? '')}).</p>
                    ) : (
                      <p className="mt-1 text-xs font-semibold text-coral-600">
                        Collected {m(t.metadata.excess)} more than was owed.{' '}
                        {can(CASHIERS) ? <button onClick={() => setRefunding(t)} className="underline">Mark as refunded</button> : 'Refund the difference.'}
                      </p>
                    ))}
                    {typeof t.metadata?.reason === 'string' && <p className="mt-1 text-xs text-ink-soft">Reason: {t.metadata.reason}</p>}
                    {typeof t.metadata?.reviewReason === 'string' && <p className="mt-1 text-xs font-semibold text-coral-600">Needs review: {t.metadata.reviewReason}</p>}
                    {typeof t.metadata?.failureReason === 'string' && <p className="mt-1 text-xs text-ink-soft">{t.metadata.failureReason}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`num font-semibold ${t.status === 'SUCCESS' ? '' : 'text-ink-soft line-through'}`}>{TXN_SIGN[t.type] ?? ''}{m(t.amount)}</span>
                    {t.status !== 'SUCCESS' && <StatusBadge status={t.status === 'FAILED' ? 'REJECTED' : 'PENDING'} label={t.status.toLowerCase().replace(/^./, (c) => c.toUpperCase())} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {dialog === 'start' && (
        <ActionModal title="Start review" text="Mark this application as under review." confirm="Start review" textLabel="Note (internal)"
          onClose={() => setDialog(null)} onSubmit={(note) => act('start-review', { note: note || undefined }, 'Review started.')} />
      )}
      {dialog === 'approve' && (
        <ActionModal title="Approve loan" text={`Approve ${m(loan.amount)} for ${loan.borrower.name}? The borrower is notified.`} confirm="Approve" textLabel="Note (internal)"
          onClose={() => setDialog(null)} onSubmit={(note) => act('approve', { note: note || undefined }, 'Loan approved.')} />
      )}
      {dialog === 'reject' && (
        <ActionModal title="Reject application" text="The borrower will see this reason." confirm="Reject" danger textLabel="Reason" textRequired
          onClose={() => setDialog(null)} onSubmit={(reason) => act('reject', { reason }, 'Application rejected.')} />
      )}
      {dialog === 'disburse' && (
        <ActionModal title="Disburse funds" text={`Release ${m(loan.amount)} to ${loan.borrower.name}. This creates the repayment schedule starting today and cannot be undone.`} confirm="Disburse" textLabel="Note (internal)"
          onClose={() => setDialog(null)} onSubmit={(note) => act('disburse', { note: note || undefined }, 'Funds disbursed. The schedule is now active.')} />
      )}
      {dialog === 'default' && (
        <ActionModal title="Mark as defaulted" text="Flags this loan as in default. It returns to normal by itself once every overdue installment is paid." confirm="Mark defaulted" danger textLabel="Reason" textRequired
          onClose={() => setDialog(null)} onSubmit={(reason) => act('mark-defaulted', { reason }, 'Loan marked as defaulted.')} />
      )}
      {waiving && (
        <WaiveModal loanId={loan.id} row={waiving} currency={loan.currency} onClose={() => setWaiving(null)}
          onDone={(msg) => { setWaiving(null); setFlash(msg); reload(); }} />
      )}
      {refunding && (
        <RefundModal loanId={loan.id} txn={refunding} currency={loan.currency} onClose={() => setRefunding(null)}
          onDone={(msg) => { setRefunding(null); setFlash(msg); reload(); }} />
      )}
      {dialog === 'pay' && (
        <PaymentModal loanId={loan.id} currency={loan.currency} outstanding={loan.summary.outstanding} suggested={loan.summary.nextDue?.amount}
          onClose={() => setDialog(null)}
          onDone={(r) => { setDialog(null); setFlash(r.replayed ? 'That payment was already recorded earlier, so nothing was charged twice.' : `Payment ${r.transaction.reference} recorded. Outstanding: ${m(r.outstandingAfter ?? '0')}.`); reload(); }} />
      )}
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-xs text-ink-soft">{k}</dt><dd className="font-medium">{v}</dd></div>;
}

function Btn({ children, icon, primary, danger, onClick }: { children: React.ReactNode; icon: React.ReactNode; primary?: boolean; danger?: boolean; onClick: () => void }) {
  const tone = primary ? 'bg-brand-600 text-white hover:bg-brand-700' : danger ? 'bg-white text-coral-600 ring-1 ring-coral-500/40 hover:bg-coral-100' : 'bg-white text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50';
  return <button onClick={onClick} className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition ${tone}`}>{icon}{children}</button>;
}

function ActionModal({ title, text, confirm, textLabel, textRequired, danger, onClose, onSubmit }: {
  title: string; text: string; confirm: string; textLabel: string; textRequired?: boolean; danger?: boolean;
  onClose: () => void; onSubmit: (text: string) => Promise<void>;
}) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await onSubmit(value.trim()); } catch (err) { setError(errText(err)); setBusy(false); }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-soft">{text}</p>
        <ErrorNote text={error} />
        <Field label={textLabel}>
          <textarea rows={3} maxLength={500} required={textRequired} value={value} onChange={(e) => setValue(e.target.value)} className={inputCls} />
        </Field>
        <button disabled={busy || (textRequired && !value.trim())}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 font-semibold text-white disabled:opacity-50 ${danger ? 'bg-coral-600 hover:bg-coral-500' : 'bg-brand-600 hover:bg-brand-700'}`}>
          {busy && <Loader2 size={16} className="animate-spin" />} {confirm}
        </button>
      </form>
    </Modal>
  );
}

function PaymentModal({ loanId, currency, outstanding, suggested, onClose, onDone }: {
  loanId: string; currency: string; outstanding: string; suggested?: string; onClose: () => void; onDone: (r: PaymentResult) => void;
}) {
  const [amount, setAmount] = useState(suggested ?? '');
  const [method, setMethod] = useState('CASH');
  const [providerRef, setProviderRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per dialog. If the request fails or times out, pressing the button again re-sends the SAME key,
  // so the server can never record the payment twice.
  const key = useRef(`pay-${crypto.randomUUID()}`);

  const valid = /^\d+(\.\d{1,2})?$/.test(amount) && Number(amount) > 0;
  const tooMuch = valid && Number(amount) > Number(outstanding);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await api<PaymentResult>(`/admin/loans/${loanId}/payments`, {
        method: 'POST',
        body: { amount: Number(amount), method, idempotencyKey: key.current, providerRef: providerRef.trim() || undefined },
      });
      onDone(r);
    } catch (err) { setError(errText(err)); setBusy(false); }
  }

  return (
    <Modal title="Record payment" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-soft">Outstanding: <strong>{fmtMoney(outstanding, currency)}</strong>. Payments clear the oldest installment first.</p>
        <ErrorNote text={error} />
        <Field label={`Amount (${currency})`}>
          <input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
        </Field>
        {tooMuch && <p className="-mt-2 text-xs text-coral-600">That is more than the outstanding balance.</p>}
        <Field label="Method">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
            <option value="CASH">Cash</option><option value="MOBILE_MONEY">Mobile money</option><option value="BANK_TRANSFER">Bank transfer</option>
          </select>
        </Field>
        <Field label="Reference (optional)" hint="Mobile-money or bank transaction reference">
          <input value={providerRef} onChange={(e) => setProviderRef(e.target.value)} maxLength={100} className={inputCls} />
        </Field>
        <button disabled={busy || !valid || tooMuch}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {busy && <Loader2 size={16} className="animate-spin" />} Record {valid ? fmtMoney(amount, currency) : 'payment'}
        </button>
      </form>
    </Modal>
  );
}

function WaiveModal({ loanId, row, currency, onClose, onDone }: {
  loanId: string; row: ScheduleRow; currency: string; onClose: () => void; onDone: (message: string) => void;
}) {
  const unpaid = (Number(row.penaltyAmount) - Number(row.penaltyPaid)).toFixed(2);
  const [amount, setAmount] = useState(unpaid);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^\d+(\.\d{1,2})?$/.test(amount) && Number(amount) > 0 && Number(amount) <= Number(unpaid);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api(`/admin/loans/${loanId}/installments/${row.installmentNumber}/waive-penalty`, {
        method: 'POST', body: { amount: Number(amount), reason: reason.trim() },
      });
      onDone(`Waived ${fmtMoney(amount, currency)} of late fee on installment ${row.installmentNumber}.`);
    } catch (err) { setError(errText(err)); setBusy(false); }
  }

  return (
    <Modal title={`Waive late fee: installment ${row.installmentNumber}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-soft">Unpaid late fee: <strong>{fmtMoney(unpaid, currency)}</strong>. The borrower is told. Only the unpaid part can be waived.</p>
        <ErrorNote text={error} />
        <Field label={`Amount to waive (${currency})`}><input required inputMode="decimal" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Reason" hint="Kept in the audit log"><textarea required rows={2} maxLength={300} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <button disabled={busy || !valid || reason.trim().length < 3}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {busy && <Loader2 size={16} className="animate-spin" />} Waive {valid ? fmtMoney(amount, currency) : ''}
        </button>
      </form>
    </Modal>
  );
}

function RefundModal({ loanId, txn, currency, onClose, onDone }: {
  loanId: string; txn: Txn; currency: string; onClose: () => void; onDone: (message: string) => void;
}) {
  const excess = String(txn.metadata?.excess ?? '0');
  const [method, setMethod] = useState('MOBILE_MONEY');
  const [providerRef, setProviderRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await api<{ reference: string }>(`/admin/loans/${loanId}/transactions/${txn.id}/refund-excess`, {
        method: 'POST', body: { method, providerRef: providerRef.trim() || undefined },
      });
      onDone(`Refund of ${fmtMoney(excess, currency)} recorded (${r.reference}).`);
    } catch (err) { setError(errText(err)); setBusy(false); }
  }

  return (
    <Modal title="Record refund" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-soft">This <strong>records</strong> that you sent back <strong>{fmtMoney(excess, currency)}</strong>. It does not send money: refund the borrower first, then record it here.</p>
        <ErrorNote text={error} />
        <Field label="How did you send it?">
          <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="MOBILE_MONEY">Mobile money</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CASH">Cash</option>
          </select>
        </Field>
        <Field label="Reference (optional)"><input className={inputCls} maxLength={100} value={providerRef} onChange={(e) => setProviderRef(e.target.value)} /></Field>
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {busy && <Loader2 size={16} className="animate-spin" />} Record refund
        </button>
      </form>
    </Modal>
  );
}
