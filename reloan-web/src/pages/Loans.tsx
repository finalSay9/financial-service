import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, Search } from 'lucide-react';
import ErrorNote from '../components/ErrorNote';
import LoanCard from '../components/LoanCard';
import Pager from '../components/Pager';
import { api } from '../lib/api';
import { useDebounced } from '../lib/hooks';
import { useApi } from '../lib/useApi';
import type { LoanListItem, LoanStatus, Page } from '../types';

const FILTERS: ('' | LoanStatus)[] = ['', 'PENDING', 'UNDER_REVIEW', 'APPROVED', 'DISBURSED', 'DEFAULTED', 'CLOSED', 'REJECTED', 'CANCELLED'];
const label = (f: string) => (f ? f.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : 'All');

export default function Loans() {
  const [params] = useSearchParams();
  const fromUrl = params.get('status') as LoanStatus | null;
  const [status, setStatus] = useState<'' | LoanStatus>(fromUrl && FILTERS.includes(fromUrl) ? fromUrl : '');
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim());
  const [page, setPage] = useState(1);

  const { data, error, loading } = useApi(() => {
    const q = new URLSearchParams({ page: String(page), limit: '12' });
    if (status) q.set('status', status);
    if (debounced) q.set('search', debounced);
    return api<Page<LoanListItem>>(`/admin/loans?${q}`);
  }, [page, status, debounced]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Loans</h1>
        <p className="text-ink-soft">{data ? `${data.total} loans` : 'Loading…'}</p>
      </div>

      <label className="flex max-w-md items-center gap-2 rounded-2xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-brand-200/60">
        <Search size={16} className="text-ink-soft" />
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Loan number, borrower or phone"
          className="w-full bg-transparent text-sm outline-none" />
      </label>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => { setStatus(f); setPage(1); }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${status === f ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft ring-1 ring-brand-200/60 hover:bg-brand-50'}`}>
            {label(f)}
          </button>
        ))}
      </div>

      <ErrorNote text={error} />

      {loading && !data ? (
        <div className="grid place-items-center py-16 text-brand-700"><Loader2 className="animate-spin" /></div>
      ) : data && data.items.length === 0 ? (
        <p className="card-sky rounded-3xl p-10 text-center text-ink-soft">No loans match these filters.</p>
      ) : (
        <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
          {data?.items.map((l) => <LoanCard key={l.id} loan={l} to={`/loans/${l.id}`} showBorrower />)}
        </div>
      )}
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </div>
  );
}
