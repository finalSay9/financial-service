import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Search } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';
import Pager from '../components/Pager';
import StatusBadge from '../components/StatusBadge';
import { api, errText } from '../lib/api';
import { dateTime } from '../lib/format';
import { useDebounced } from '../lib/hooks';
import { DOCUMENT_LABELS, type BorrowerDetail, type BorrowerProfile, type Page } from '../types';

export default function Borrowers() {
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim());
  const [kyc, setKyc] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<BorrowerProfile> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const q = new URLSearchParams({ page: String(page), limit: '12' });
    if (debounced) q.set('search', debounced);
    if (kyc) q.set('kycStatus', kyc);
    api<Page<BorrowerProfile>>(`/admin/borrowers?${q}`)
      .then((r) => { if (!cancelled) { setData(r); setError(null); } })
      .catch((e) => { if (!cancelled) setError(errText(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, debounced, kyc]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Borrowers</h1>
        <p className="text-ink-soft">{data ? `${data.total} registered` : 'Loading…'}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-2xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-brand-200/60">
          <Search size={16} className="text-ink-soft" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, phone or email"
            className="w-full bg-transparent text-sm outline-none" />
        </label>
        <select aria-label="Filter by KYC status" value={kyc} onChange={(e) => { setKyc(e.target.value); setPage(1); }}
          className="rounded-2xl bg-white px-4 py-2.5 text-sm shadow-sm ring-1 ring-brand-200/60">
          <option value="">Any KYC status</option>
          <option value="PENDING">Pending</option>
          <option value="NEEDS_REVIEW">Needs review</option>
          <option value="VERIFIED">Verified</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}

      {loading && !data ? (
        <div className="grid place-items-center py-16 text-brand-700"><Loader2 className="animate-spin" /></div>
      ) : data && data.items.length === 0 ? (
        <p className="card-sky rounded-3xl p-10 text-center text-ink-soft">No borrowers match these filters.</p>
      ) : (
        <div className={`grid gap-3 md:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
          {data?.items.map((b) => (
            <button key={b.id} onClick={() => setOpenId(b.id)}
              className="flex items-center gap-4 card-sky rounded-3xl p-4 text-left shadow-sm ring-1 ring-brand-200/60 transition hover:shadow-lg">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 font-display font-bold text-white">
                {b.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{b.name}</p>
                <p className="num truncate text-sm text-ink-soft">{b.phone}</p>
                <p className="truncate text-xs text-ink-soft">{b.occupation}</p>
              </div>
              <StatusBadge status={b.kycStatus} />
            </button>
          ))}
        </div>
      )}

      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
      {openId && <BorrowerModal id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function BorrowerModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { staff } = useAuth();
  const [b, setB] = useState<BorrowerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<BorrowerDetail>(`/admin/borrowers/${id}`)
      .then((r) => { if (!cancelled) setB(r); })
      .catch((e) => { if (!cancelled) setError(errText(e)); });
    return () => { cancelled = true; };
  }, [id]);

  const latest = b?.kycVerifications[0];
  const canReview = staff?.role === 'COMPLIANCE_OFFICER' || staff?.role === 'SUPER_ADMIN';
  const open = latest && (latest.status === 'PENDING' || latest.status === 'NEEDS_REVIEW');

  return (
    <Modal title="Borrower" onClose={onClose} wide>
      {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}
      {!b && !error && <div className="grid place-items-center py-10 text-brand-700"><Loader2 className="animate-spin" /></div>}
      {b && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-xl font-bold">{b.name}</p>
              <p className="num text-sm text-ink-soft">{b.phone}{b.phoneVerifiedAt ? '' : ' · not verified'}</p>
            </div>
            <StatusBadge status={b.kycStatus} />
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Item label="Email" value={b.email ?? '—'} />
            <Item label="Occupation" value={b.occupation} />
            <Item label="Address" value={b.address} />
            <Item label="Loans" value={String(b._count.loans)} />
            <Item label="Registered" value={dateTime(b.createdAt)} />
          </dl>

          <div className="rounded-2xl bg-mist p-4 text-sm">
            <p className="font-semibold">Latest identity check</p>
            {latest ? (
              <p className="mt-1 text-ink-soft">
                {DOCUMENT_LABELS[latest.documentType]} · {latest.status.replace('_', ' ').toLowerCase()} · {latest.method.toLowerCase()} · {dateTime(latest.createdAt)}
                {latest.status === 'REJECTED' && latest.failureReason ? ` · "${latest.failureReason}"` : ''}
              </p>
            ) : (
              <p className="mt-1 text-ink-soft">No document submitted yet.</p>
            )}
            {open && canReview && (
              <Link to="/kyc" className="mt-3 inline-block font-semibold text-brand-700 hover:underline">Open the review queue</Link>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
