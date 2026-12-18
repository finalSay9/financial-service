import { useState } from 'react';
import { Plus } from 'lucide-react';
import LoanCard from '../components/LoanCard';
import { loans } from '../data/mock';

const filters = ['ALL', 'UNDER_REVIEW', 'APPROVED', 'DISBURSED', 'DEFAULTED', 'CLOSED'] as const;

export default function Loans() {
  const [filter, setFilter] = useState<(typeof filters)[number]>('ALL');
  const shown = filter === 'ALL' ? loans : loans.filter((l) => l.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Loans</h1>
          <p className="text-ink-soft">{shown.length} loans shown</p>
        </div>
        <button className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          <Plus size={16} /> New application
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === f ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft ring-1 ring-brand-200/60 hover:bg-brand-50'
            }`}
          >
            {f === 'ALL' ? 'All' : f.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="card-sky rounded-3xl p-10 text-center text-ink-soft">No loans with this status yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((l) => <LoanCard key={l.id} loan={l} />)}
        </div>
      )}
    </div>
  );
}
