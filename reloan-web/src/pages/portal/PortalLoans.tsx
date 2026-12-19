import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus } from 'lucide-react';
import ErrorNote from '../../components/ErrorNote';
import LoanCard from '../../components/LoanCard';
import Pager from '../../components/Pager';
import { borrowerClient } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { LoanListItem, Page } from '../../types';

export default function PortalLoans() {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi(() => borrowerClient.api<Page<LoanListItem>>(`/loans?page=${page}&limit=9`), [page]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">My loans</h1>
          <p className="text-ink-soft">Applications and active loans.</p>
        </div>
        <Link to="/portal/apply" className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"><Plus size={16} /> Apply</Link>
      </div>

      <ErrorNote text={error} />
      {loading && !data && <div className="grid place-items-center py-16 text-brand-700"><Loader2 className="animate-spin" /></div>}
      {data?.items.length === 0 && (
        <div className="card-sky rounded-3xl p-10 text-center">
          <p className="font-display text-lg font-bold">No loans yet</p>
          <p className="mt-1 text-ink-soft">Your applications will show up here.</p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {data?.items.map((l) => <LoanCard key={l.id} loan={l} to={`/portal/loans/${l.id}`} />)}
      </div>
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </div>
  );
}
