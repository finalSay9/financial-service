import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import ErrorNote from '../../components/ErrorNote';
import Field, { inputCls } from '../../components/Field';
import Modal from '../../components/Modal';
import { borrowerClient, errText } from '../../lib/api';
import { fmtMoney } from '../../lib/format';
import { E164, normalizePhone } from '../../lib/phone';
import type { PaymentStatusView } from '../../types';

const api = borrowerClient.api;
type Phase = 'form' | 'waiting' | 'success' | 'failed' | 'slow';

export default function PayModal({ loanId, currency, outstanding, suggested, onClose }: {
  loanId: string; currency: string; outstanding: string; suggested?: string; onClose: (paid: boolean) => void;
}) {
  const { borrower } = useBorrowerAuth();
  const [amount, setAmount] = useState(suggested ?? '');
  const [phone, setPhone] = useState(borrower?.phone ?? '');
  const [phase, setPhase] = useState<Phase>('form');
  const [txn, setTxn] = useState<PaymentStatusView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One key per attempt: pressing the button twice, or retrying after a dropped connection, can never start two charges.
  const key = useRef(`pay-${crypto.randomUUID()}`);

  const valid = /^\d+(\.\d{1,2})?$/.test(amount) && Number(amount) > 0;
  const tooMuch = valid && Number(amount) > Number(outstanding);
  const m = (v: string) => fmtMoney(v, currency);

  async function start(e: FormEvent) {
    e.preventDefault();
    const p = normalizePhone(phone);
    if (!E164.test(p)) return setError('Enter the mobile-money number in international format, e.g. +265991234567.');
    setBusy(true); setError(null);
    try {
      const t = await api<PaymentStatusView>(`/loans/${loanId}/payments`, { method: 'POST', body: { amount: Number(amount), phone: p, idempotencyKey: key.current } });
      setTxn(t);
      setPhase(t.status === 'SUCCESS' ? 'success' : t.status === 'FAILED' ? 'failed' : 'waiting');
    } catch (err) { setError(errText(err)); }
    finally { setBusy(false); }
  }

  // While waiting, ask the server every 3 seconds (it checks the provider). Give up after about 3 minutes.
  useEffect(() => {
    if (phase !== 'waiting' || !txn) return;
    let tries = 0;
    const timer = setInterval(async () => {
      tries++;
      try {
        const t = await api<PaymentStatusView>(`/loans/${loanId}/payments/${txn.id}`);
        if (t.status === 'SUCCESS') { setTxn(t); setPhase('success'); }
        else if (t.status === 'FAILED') { setTxn(t); setPhase('failed'); }
        else if (tries >= 60) setPhase('slow');
      } catch { if (tries >= 60) setPhase('slow'); }
    }, 3000);
    return () => clearInterval(timer);
  }, [phase, txn, loanId]);

  function retry() {
    key.current = `pay-${crypto.randomUUID()}`; // a failed attempt is finished; the next one is a new payment
    setTxn(null); setError(null); setPhase('form');
  }

  return (
    <Modal title="Pay now" onClose={() => onClose(phase === 'success')}>
      {phase === 'form' && (
        <form onSubmit={start} className="space-y-4">
          <p className="text-sm text-ink-soft">You owe <strong>{m(outstanding)}</strong>. Pay all of it or part; payments clear the oldest installment first.</p>
          <ErrorNote text={error} />
          <Field label={`Amount (${currency})`}><input required inputMode="decimal" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          {tooMuch && <p className="-mt-2 text-xs text-coral-600">That is more than you owe.</p>}
          <Field label="Mobile-money number" hint="We will send a payment request to this phone.">
            <input required type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <button disabled={busy || !valid || tooMuch}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {busy && <Loader2 size={16} className="animate-spin" />} Pay {valid ? m(amount) : ''}
          </button>
        </form>
      )}

      {phase === 'waiting' && txn && (
        <div className="space-y-3 py-4 text-center">
          <Loader2 className="mx-auto animate-spin text-brand-700" size={36} />
          <p className="font-display text-xl font-bold">Check your phone</p>
          <p className="text-sm text-ink-soft">Approve the payment of {m(txn.amount)} when it appears. This page updates by itself.</p>
          {txn.instructions && <p className="rounded-2xl bg-brand-50 px-4 py-2 text-xs text-ink-soft">{txn.instructions}</p>}
          <p className="num text-xs text-ink-soft">Reference {txn.reference}</p>
        </div>
      )}

      {phase === 'success' && txn && (
        <div className="space-y-3 py-4 text-center">
          <CheckCircle2 className="mx-auto text-emerald-600" size={40} />
          <p className="font-display text-xl font-bold">Payment received</p>
          <p className="text-sm text-ink-soft">{m(txn.amount)} has been added to your loan. Thank you!</p>
          <button onClick={() => onClose(true)} className="w-full rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700">Done</button>
        </div>
      )}

      {phase === 'failed' && (
        <div className="space-y-3 py-4 text-center">
          <XCircle className="mx-auto text-coral-600" size={40} />
          <p className="font-display text-xl font-bold">Payment not completed</p>
          <p className="text-sm text-ink-soft">{txn?.failureReason ?? 'The payment was declined.'} You were not charged.</p>
          <button onClick={retry} className="w-full rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700">Try again</button>
        </div>
      )}

      {phase === 'slow' && (
        <div className="space-y-3 py-4 text-center">
          <p className="font-display text-xl font-bold">Still waiting for confirmation</p>
          <p className="text-sm text-ink-soft">If you approved the payment, it will show on your loan shortly and we will notify you. If you did not, nothing was charged.</p>
          <button onClick={() => onClose(false)} className="w-full rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700">Close</button>
        </div>
      )}
    </Modal>
  );
}
