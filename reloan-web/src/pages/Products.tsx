import { useState, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Power } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import ErrorNote from '../components/ErrorNote';
import Field, { inputCls } from '../components/Field';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { api, errText } from '../lib/api';
import { FREQ_TEXT, INTEREST_TEXT, fmtMoney, termText } from '../lib/format';
import { useApi } from '../lib/useApi';
import type { LoanProduct } from '../types';

export default function Products() {
  const { staff } = useAuth();
  const canEdit = staff?.role === 'SUPER_ADMIN';
  const { data, error, loading, reload } = useApi(() => api<LoanProduct[]>('/admin/loan-products'), []);
  const [editing, setEditing] = useState<LoanProduct | 'new' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function toggle(p: LoanProduct) {
    setActionError(null);
    try { await api(`/admin/loan-products/${p.id}`, { method: 'PATCH', body: { isActive: !p.isActive } }); reload(); }
    catch (e) { setActionError(errText(e)); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Loan products</h1>
          <p className="text-ink-soft">The terms borrowers can apply for. Edits never change loans that already exist.</p>
        </div>
        {canEdit && (
          <button onClick={() => setEditing('new')} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            <Plus size={16} /> New product
          </button>
        )}
      </div>

      <ErrorNote text={error ?? actionError} />
      {loading && !data && <div className="grid place-items-center py-16 text-brand-700"><Loader2 className="animate-spin" /></div>}
      {data?.length === 0 && <p className="card-sky rounded-3xl p-10 text-center text-ink-soft">No products yet.{canEdit ? ' Create the first one.' : ''}</p>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data?.map((p) => (
          <article key={p.id} className={`card-sky rounded-3xl p-5 ${p.isActive ? '' : 'opacity-70'}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-display text-lg font-bold">{p.name}</h3>
                {p.description && <p className="truncate text-sm text-ink-soft">{p.description}</p>}
              </div>
              <StatusBadge status={p.isActive ? 'ACTIVE' : 'INACTIVE'} />
            </div>
            <p className="num mt-4 font-display text-2xl font-bold">{fmtMoney(p.minAmount, p.currency)} to {fmtMoney(p.maxAmount, p.currency)}</p>
            <ul className="mt-3 space-y-1 text-sm text-ink-soft">
              <li>{p.interestRate}% a year, {INTEREST_TEXT[p.interestType]}</li>
              <li>{p.minTermValue} to {termText(p.maxTermValue, p.termUnit)}, paid {FREQ_TEXT[p.repaymentFrequency]}</li>
              <li>Processing fee {p.processingFeeType === 'PERCENTAGE' ? `${p.processingFeeRate}%` : fmtMoney(p.processingFeeAmount, p.currency)}</li>
              <li>Late fee {p.lateFeeType === 'PERCENTAGE' ? `${p.lateFeeRate}%` : fmtMoney(p.lateFeeAmount, p.currency)} after {p.gracePeriodDays} days</li>
            </ul>
            {canEdit && (
              <div className="mt-4 flex gap-2 border-t border-brand-200/70 pt-4">
                <button onClick={() => setEditing(p)} aria-label="Edit" title="Edit" className="grid size-9 place-items-center rounded-xl bg-white ring-1 ring-brand-200 hover:bg-brand-50"><Pencil size={15} /></button>
                <button onClick={() => void toggle(p)} aria-label={p.isActive ? 'Deactivate' : 'Activate'} title={p.isActive ? 'Deactivate' : 'Activate'}
                  className={`grid size-9 place-items-center rounded-xl bg-white ring-1 ring-brand-200 ${p.isActive ? 'text-coral-600 hover:bg-coral-100' : 'hover:bg-brand-50'}`}><Power size={15} /></button>
              </div>
            )}
          </article>
        ))}
      </div>

      {editing && <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}

function ProductForm({ product, onClose, onSaved }: { product: LoanProduct | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: product?.name ?? '', description: product?.description ?? '', currency: product?.currency ?? 'USD',
    minAmount: product?.minAmount ?? '100', maxAmount: product?.maxAmount ?? '5000',
    interestRate: product?.interestRate ?? '18', interestType: product?.interestType ?? 'REDUCING_BALANCE',
    minTermValue: String(product?.minTermValue ?? 3), maxTermValue: String(product?.maxTermValue ?? 12),
    termUnit: product?.termUnit ?? 'MONTHS', repaymentFrequency: product?.repaymentFrequency ?? 'MONTHLY',
    processingFeeType: product?.processingFeeType ?? 'PERCENTAGE', processingFeeAmount: product?.processingFeeAmount ?? '0', processingFeeRate: product?.processingFeeRate ?? '2',
    lateFeeType: product?.lateFeeType ?? 'FIXED', lateFeeAmount: product?.lateFeeAmount ?? '5', lateFeeRate: product?.lateFeeRate ?? '0',
    gracePeriodDays: String(product?.gracePeriodDays ?? 3), isActive: product?.isActive ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const body = {
      name: f.name.trim(), description: f.description.trim() || undefined, currency: f.currency.trim().toUpperCase(),
      minAmount: Number(f.minAmount), maxAmount: Number(f.maxAmount),
      interestRate: Number(f.interestRate), interestType: f.interestType,
      minTermValue: Number(f.minTermValue), maxTermValue: Number(f.maxTermValue), termUnit: f.termUnit,
      repaymentFrequency: f.repaymentFrequency,
      processingFeeType: f.processingFeeType, processingFeeAmount: Number(f.processingFeeAmount), processingFeeRate: Number(f.processingFeeRate),
      lateFeeType: f.lateFeeType, lateFeeAmount: Number(f.lateFeeAmount), lateFeeRate: Number(f.lateFeeRate),
      gracePeriodDays: Number(f.gracePeriodDays), isActive: f.isActive,
    };
    try {
      if (product) await api(`/admin/loan-products/${product.id}`, { method: 'PATCH', body });
      else await api('/admin/loan-products', { method: 'POST', body });
      onSaved();
    } catch (err) { setError(errText(err)); setBusy(false); }
  }

  const num = (k: keyof typeof f, step = '0.01') => <input required type="number" min="0" step={step} className={inputCls} value={f[k] as string} onChange={set(k)} />;

  return (
    <Modal title={product ? 'Edit product' : 'New product'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <ErrorNote text={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input required minLength={2} className={inputCls} value={f.name} onChange={set('name')} /></Field>
          <Field label="Currency" hint="3-letter code, e.g. USD"><input required maxLength={3} className={inputCls} value={f.currency} onChange={set('currency')} /></Field>
        </div>
        <Field label="Description"><input className={inputCls} value={f.description} onChange={set('description')} /></Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Minimum amount">{num('minAmount')}</Field>
          <Field label="Maximum amount">{num('maxAmount')}</Field>
          <Field label="Interest rate (% a year)">{num('interestRate')}</Field>
          <Field label="Interest type">
            <select className={inputCls} value={f.interestType} onChange={set('interestType')}>
              <option value="REDUCING_BALANCE">Reducing balance</option><option value="FLAT">Flat rate</option>
            </select>
          </Field>
          <Field label="Term unit">
            <select className={inputCls} value={f.termUnit} onChange={set('termUnit')}><option value="MONTHS">Months</option><option value="WEEKS">Weeks</option></select>
          </Field>
          <Field label="Repayment frequency">
            <select className={inputCls} value={f.repaymentFrequency} onChange={set('repaymentFrequency')}>
              <option value="MONTHLY">Monthly</option><option value="BIWEEKLY">Every 2 weeks</option><option value="WEEKLY">Weekly</option>
            </select>
          </Field>
          <Field label="Shortest term">{num('minTermValue', '1')}</Field>
          <Field label="Longest term">{num('maxTermValue', '1')}</Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Processing fee type">
            <select className={inputCls} value={f.processingFeeType} onChange={set('processingFeeType')}><option value="PERCENTAGE">Percentage</option><option value="FIXED">Fixed</option></select>
          </Field>
          {f.processingFeeType === 'FIXED' ? <Field label="Fee amount">{num('processingFeeAmount')}</Field> : <Field label="Fee (% of principal)">{num('processingFeeRate')}</Field>}
          <Field label="Grace period (days)">{num('gracePeriodDays', '1')}</Field>
          <Field label="Late fee type">
            <select className={inputCls} value={f.lateFeeType} onChange={set('lateFeeType')}><option value="FIXED">Fixed</option><option value="PERCENTAGE">Percentage</option></select>
          </Field>
          {f.lateFeeType === 'FIXED' ? <Field label="Late fee amount">{num('lateFeeAmount')}</Field> : <Field label="Late fee (% of installment)">{num('lateFeeRate')}</Field>}
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={f.isActive} onChange={set('isActive')} className="size-4 accent-brand-600" /> Available to borrowers
        </label>

        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" />} {product ? 'Save changes' : 'Create product'}
        </button>
      </form>
    </Modal>
  );
}
