import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, FileSearch, Loader2, X } from 'lucide-react';
import Modal from '../components/Modal';
import Pager from '../components/Pager';
import StatusBadge from '../components/StatusBadge';
import { api, errText } from '../lib/api';
import { dateTime } from '../lib/format';
import { DOCUMENT_LABELS, type KycDetail, type KycQueueItem, type Page } from '../types';

const FILTERS = [
  { v: '', l: 'Awaiting review' },
  { v: 'PENDING', l: 'Pending' },
  { v: 'NEEDS_REVIEW', l: 'Needs review' },
  { v: 'VERIFIED', l: 'Verified' },
  { v: 'REJECTED', l: 'Rejected' },
];
const isDuplicate = (reason: string | null) => reason === 'DUPLICATE_DOCUMENT';

export default function Kyc() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<KycQueueItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tick, setTick] = useState(0); // bump to reload after a review

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const q = new URLSearchParams({ page: String(page), limit: '12' });
    if (status) q.set('status', status);
    api<Page<KycQueueItem>>(`/admin/kyc?${q}`)
      .then((r) => { if (!cancelled) { setData(r); setError(null); } })
      .catch((e) => { if (!cancelled) setError(errText(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, status, tick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">KYC review</h1>
          <p className="text-ink-soft">{data ? `${data.total} in this view, oldest first` : 'Loading…'}</p>
        </div>
        <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-2xl bg-white px-4 py-2.5 text-sm shadow-sm ring-1 ring-brand-200/60">
          {FILTERS.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}
        </select>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}

      {loading && !data ? (
        <div className="grid place-items-center py-16 text-brand-700"><Loader2 className="animate-spin" /></div>
      ) : data && data.items.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-brand-200 bg-white/60 p-12 text-center">
          <Check className="mx-auto text-brand-500" />
          <p className="mt-2 font-display text-lg font-bold">All caught up</p>
          <p className="text-ink-soft">Nothing waiting in this view.</p>
        </div>
      ) : (
        <div className={`grid gap-3 md:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
          {data?.items.map((k) => (
            <button key={k.id} onClick={() => setOpenId(k.id)}
              className="card-sky rounded-3xl p-5 text-left shadow-sm ring-1 ring-brand-200/60 transition hover:shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{k.borrower.name}</p>
                  <p className="num text-sm text-ink-soft">{k.borrower.phone}</p>
                </div>
                <StatusBadge status={k.status} />
              </div>
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-soft">
                <FileSearch size={15} /> {DOCUMENT_LABELS[k.documentType]}
              </p>
              <p className="mt-1 text-xs text-ink-soft">Submitted {dateTime(k.createdAt)}</p>
              {isDuplicate(k.failureReason) && (
                <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-coral-100 px-3 py-1.5 text-xs font-semibold text-coral-600">
                  <AlertTriangle size={13} /> Document number already on file
                </p>
              )}
            </button>
          ))}
        </div>
      )}

      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
      {openId && (
        <ReviewModal id={openId} onClose={() => setOpenId(null)} onDone={() => { setOpenId(null); setTick((t) => t + 1); }} />
      )}
    </div>
  );
}

function ReviewModal({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: () => void }) {
  const [d, setD] = useState<KycDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Opening this fetches the decrypted document number; the API records that in the audit log.
  useEffect(() => {
    let cancelled = false;
    api<KycDetail>(`/admin/kyc/${id}`)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e) => { if (!cancelled) setError(errText(e)); });
    return () => { cancelled = true; };
  }, [id]);

  async function decide(decision: 'VERIFIED' | 'REJECTED') {
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/kyc/${id}/review`, {
        method: 'POST',
        body: decision === 'REJECTED' ? { decision, reason: reason.trim() } : { decision },
      });
      onDone();
    } catch (e) {
      setError(errText(e));
      setBusy(false);
    }
  }

  const open = d && (d.status === 'PENDING' || d.status === 'NEEDS_REVIEW');

  return (
    <Modal title="Identity review" onClose={onClose} wide>
      {error && <p role="alert" className="mb-4 rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}
      {!d && !error && <div className="grid place-items-center py-10 text-brand-700"><Loader2 className="animate-spin" /></div>}

      {d && (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-xl font-bold">{d.borrower.name}</p>
              <p className="num text-sm text-ink-soft">{d.borrower.phone}</p>
              <p className="text-sm text-ink-soft">{d.borrower.occupation} · {d.borrower.address}</p>
            </div>
            <StatusBadge status={d.status} />
          </div>

          {isDuplicate(d.failureReason) && (
            <p className="flex items-start gap-2 rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              This document number is already registered to another borrower. Check for a typo or a duplicate account before approving.
            </p>
          )}

          <div className="rounded-2xl bg-mist p-4">
            <p className="text-xs text-ink-soft">{DOCUMENT_LABELS[d.documentType]} number</p>
            <div className="mt-1 flex items-center justify-between gap-3">
              <code className="num select-all text-lg font-semibold">{d.documentNumber ?? '—'}</code>
              {d.documentNumber && (
                <button aria-label="Copy number" onClick={() => void navigator.clipboard.writeText(d.documentNumber!)}
                  className="grid size-9 place-items-center rounded-xl bg-white ring-1 ring-brand-200 hover:bg-brand-50"><Copy size={15} /></button>
              )}
            </div>
            <p className="mt-2 text-xs text-ink-soft">Viewing this number is recorded in the audit log. Submitted {dateTime(d.createdAt)}.</p>
          </div>

          {open ? (
            rejecting ? (
              <div className="space-y-3">
                <label className="block text-sm font-medium">Reason (shown to the borrower)
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500}
                    placeholder="e.g. The number does not match the ID photo"
                    className="mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-3 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500" />
                </label>
                <div className="flex gap-3">
                  <button onClick={() => setRejecting(false)} className="flex-1 rounded-2xl bg-white py-2.5 font-semibold ring-1 ring-brand-200">Back</button>
                  <button disabled={busy || !reason.trim()} onClick={() => void decide('REJECTED')}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-coral-500 py-2.5 font-semibold text-white hover:bg-coral-600 disabled:opacity-50">
                    {busy && <Loader2 size={16} className="animate-spin" />} Confirm rejection
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-3">
                <button onClick={() => setRejecting(true)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white py-2.5 font-semibold text-coral-600 ring-1 ring-coral-500/40 hover:bg-coral-100">
                  <X size={16} /> Reject
                </button>
                <button disabled={busy} onClick={() => void decide('VERIFIED')}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Approve
                </button>
              </div>
            )
          ) : (
            <p className="text-sm text-ink-soft">
              Already reviewed{d.reviewedAt ? ` on ${dateTime(d.reviewedAt)}` : ''}
              {d.status === 'REJECTED' && d.failureReason ? `. Reason: "${d.failureReason}"` : ''}.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
