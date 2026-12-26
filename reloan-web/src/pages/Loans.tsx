import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Loader2, Search } from 'lucide-react';
import Avatar from '../components/Avatar';
import ErrorNote from '../components/ErrorNote';
import Pager from '../components/Pager';
import StatusBadge from '../components/StatusBadge';
import { api } from '../lib/api';
import { FREQ_TEXT, fmtMoney, longDate, termText } from '../lib/format';
import { useDebounced } from '../lib/hooks';
import { useApi } from '../lib/useApi';
import type { LoanListItem, LoanStatus, Page } from '../types';

const FILTERS: ('' | LoanStatus)[] = ['', 'PENDING', 'UNDER_REVIEW', 'APPROVED', 'DISBURSED', 'DEFAULTED', 'CLOSED', 'REJECTED', 'CANCELLED'];
const label = (f: string) => (f ? f.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : 'All');
// Fixed-width columns on the right so every row lines up with the header.
const COLS = 'lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1.3fr)_120px_24px]';

export default function Loans() {
  const [params] = useSearchParams();
  const fromUrl = params.get('status') as LoanStatus | null;
  const [status, setStatus] = useState<'' | LoanStatus>(fromUrl && FILTERS.includes(fromUrl) ? fromUrl : '');
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim());
  const [page, setPage] = useState(1);

  const { data, error, loading } = useApi(() => {
    const q = new URLSearchParams({ page: String(page), limit: '15' });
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
        <div className={`overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-brand-200/60 ${loading ? 'opacity-60' : ''}`}>
          <div className={`hidden gap-x-4 bg-brand-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-brand-700 lg:grid ${COLS}`}>
            <span>Borrower</span><span>Loan</span><span>Amount</span><span>Term</span><span>Status</span><span />
          </div>
          <ul className="divide-y divide-brand-100">
            {data?.items.map((l) => (
              <li key={l.id}>
                <Link to={`/loans/${l.id}`} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 transition hover:bg-brand-50 lg:gap-x-4 lg:px-5 ${COLS}`}>
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={l.borrower?.name ?? '?'} url={l.borrower?.avatarUrl} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{l.borrower?.name}</p>
                      <p className="num truncate text-xs text-ink-soft">{l.borrower?.phone}</p>
                    </div>
                  </div>
                  <div className="col-span-2 min-w-0 lg:col-span-1">
                    <p className="num text-sm font-medium">{l.loanNumber}</p>
                    <p className="truncate text-xs text-ink-soft">{l.product.name} · {l.purpose}</p>
                  </div>
                  <div>
                    <p className="num font-semibold">{fmtMoney(l.amount, l.currency)}</p>
                    <p className="text-xs text-ink-soft">{fmtMoney(l.totalPayable, l.currency)} to repay</p>
                  </div>
                  <div className="text-right text-sm lg:text-left">
                    <p>{termText(l.termValue, l.termUnit)}</p>
                    <p className="text-xs text-ink-soft">{FREQ_TEXT[l.repaymentFrequency]} · applied {longDate(l.createdAt)}</p>
                  </div>
                  <div className="col-start-2 row-start-1 justify-self-end lg:col-auto lg:row-auto lg:justify-self-auto"><StatusBadge status={l.status} /></div>
                  <ChevronRight size={18} className="hidden text-ink-soft lg:block" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </div>
  );
}
