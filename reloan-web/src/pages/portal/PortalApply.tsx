import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import ErrorNote from '../../components/ErrorNote';
import Field, { inputCls } from '../../components/Field';
import ScheduleTable from '../../components/ScheduleTable';
import { borrowerClient, errText } from '../../lib/api';
import { FREQ_TEXT, INTEREST_TEXT, fmtMoney, termText } from '../../lib/format';
import { useDebounced } from '../../lib/hooks';
import { useApi } from '../../lib/useApi';
import type { LoanListItem, LoanProduct, Quote } from '../../types';

const api = borrowerClient.api;

export default function PortalApply() {
  const { borrower } = useBorrowerAuth();
  const navigate = useNavigate();
  const products = useApi(() => api<LoanProduct[]>('/loan-products'), []);

  const [productId, setProductId] = useState('');
  const [amount, setAmount] = useState('');
  const [term, setTerm] = useState(0);
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const product = products.data?.find((p) => p.id === productId);

  function choose(p: LoanProduct) {
    setProductId(p.id); setAmount(String(Number(p.minAmount))); setTerm(p.minTermValue); setQuote(null); setQuoteError(null);
  }

  // Live quote: ask the server (it owns the maths) shortly after the borrower stops typing.
  const key = useDebounced(`${productId}|${amount}|${term}`, 400);
  useEffect(() => {
    const [pid, amt, t] = key.split('|');
    if (!pid || !/^\d+(\.\d{1,2})?$/.test(amt) || !Number(t)) return;
    let cancelled = false;
    api<Quote>('/loans/quote', { method: 'POST', body: { productId: pid, amount: Number(amt), termValue: Number(t) } })
      .then((q) => { if (!cancelled) { setQuote(q); setQuoteError(null); } })
      .catch((e) => { if (!cancelled) { setQuote(null); setQuoteError(errText(e)); } });
    return () => { cancelled = true; };
  }, [key]);

  if (borrower && borrower.kycStatus !== 'VERIFIED') {
    return (
      <div className="card-sky mx-auto max-w-xl rounded-3xl p-8 text-center">
        <ShieldAlert className="mx-auto text-brand-700" size={32} />
        <h1 className="mt-3 font-display text-2xl font-bold">Verify your identity first</h1>
        <p className="mt-1 text-ink-soft">We need to confirm who you are before the first loan.</p>
        <Link to="/portal/kyc" className="mt-5 inline-block rounded-full bg-brand-600 px-6 py-2.5 font-semibold text-white hover:bg-brand-700">Verify now</Link>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const loan = await api<LoanListItem>('/loans', { method: 'POST', body: { productId, amount: Number(amount), termValue: term, purpose: purpose.trim(), notes: notes.trim() || undefined } });
      navigate(`/portal/loans/${loan.id}`, { replace: true });
    } catch (err) { setError(errText(err)); setBusy(false); }
  }

  const m = (v: string) => fmtMoney(v, quote?.currency ?? product?.currency ?? 'USD');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Apply for a loan</h1>
        <p className="text-ink-soft">Pick a product, see exactly what you will pay, then apply.</p>
      </div>

      <ErrorNote text={products.error} />
      {products.loading && <div className="grid place-items-center py-10 text-brand-700"><Loader2 className="animate-spin" /></div>}

      <div className="grid gap-3 sm:grid-cols-2">
        {products.data?.map((p) => (
          <button key={p.id} type="button" onClick={() => choose(p)}
            className={`rounded-3xl p-5 text-left transition ${p.id === productId ? 'bg-brand-600 text-white shadow-lg' : 'card-sky hover:-translate-y-0.5'}`}>
            <p className="font-display text-lg font-bold">{p.name}</p>
            <p className={`text-sm ${p.id === productId ? 'text-white/90' : 'text-ink-soft'}`}>{p.description}</p>
            <p className="num mt-3 font-semibold">{fmtMoney(p.minAmount, p.currency)} to {fmtMoney(p.maxAmount, p.currency)}</p>
            <p className={`text-sm ${p.id === productId ? 'text-white/90' : 'text-ink-soft'}`}>{p.interestRate}% a year · {p.minTermValue} to {termText(p.maxTermValue, p.termUnit)} · {FREQ_TEXT[p.repaymentFrequency]}</p>
          </button>
        ))}
        {products.data?.length === 0 && <p className="card-sky rounded-3xl p-8 text-center text-ink-soft sm:col-span-2">No loan products are available right now.</p>}
      </div>

      {product && (
        <form onSubmit={submit} className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-5 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-brand-200/60 sm:p-6 lg:col-span-3">
            {quote && (
              <div className="sticky top-16 z-10 flex justify-between gap-3 rounded-2xl bg-brand-600 px-4 py-2.5 text-sm text-white shadow-lg lg:hidden">
                <span>First payment <b className="num">{m(quote.installments[0].total)}</b></span>
                <span>Total <b className="num">{m(quote.totalPayable)}</b></span>
              </div>
            )}
            <Field label={`Amount (${product.currency})`}>
              <input required inputMode="decimal" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} />
              <input type="range" aria-label="Amount" className="mt-3 w-full accent-brand-600" min={Number(product.minAmount)} max={Number(product.maxAmount)}
                step={Math.max(1, Math.round((Number(product.maxAmount) - Number(product.minAmount)) / 100))}
                value={Number(amount) || Number(product.minAmount)} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label={`Repayment period (${product.termUnit.toLowerCase()})`}>
              <input type="range" aria-label="Term" className="mt-3 w-full accent-brand-600" min={product.minTermValue} max={product.maxTermValue} step={1}
                value={term} onChange={(e) => setTerm(Number(e.target.value))} />
              <span className="mt-1 block text-sm font-semibold">{termText(term, product.termUnit)}</span>
            </Field>
            <Field label="What is the loan for?"><input required minLength={3} maxLength={200} className={inputCls} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Stock for my shop" /></Field>
            <Field label="Anything else we should know? (optional)"><textarea rows={3} maxLength={500} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            <ErrorNote text={error} />
            <button disabled={busy || !quote}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              {busy && <Loader2 size={16} className="animate-spin" />} Submit application
            </button>
          </div>

          <aside className="lg:col-span-2">
            <div className="sticky top-20 space-y-3">
              {quoteError && <ErrorNote text={quoteError} />}
              {quote && (
                <div className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 p-6 text-white shadow-lg">
                  <p className="text-sm text-white/90">First payment</p>
                  <p className="num font-display text-4xl font-bold">{m(quote.installments[0].total)}</p>
                  <dl className="mt-5 space-y-2 text-sm">
                    <Row k="Total to repay" v={m(quote.totalPayable)} bold />
                    <Row k="Interest" v={m(quote.totalInterest)} />
                    <Row k="Fees" v={m(quote.totalFees)} />
                    <Row k="Payments" v={`${quote.numberOfInstallments}, ${FREQ_TEXT[quote.repaymentFrequency]}`} />
                    <Row k="Rate" v={`${quote.interestRate}% a year, ${INTEREST_TEXT[quote.interestType]}`} />
                  </dl>
                </div>
              )}
            </div>
          </aside>

          {quote && (
            <div className="lg:col-span-5">
              <h2 className="mb-3 font-display text-lg font-bold">Your repayment plan</h2>
              <ScheduleTable repayments={[]} preview={quote.installments} currency={quote.currency} />
            </div>
          )}
        </form>
      )}
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className="text-white/90">{k}</dt><dd className={`num text-right ${bold ? 'font-bold' : 'font-medium'}`}>{v}</dd></div>;
}
