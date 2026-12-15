import StatusBadge from '../components/StatusBadge';
import { borrowers } from '../data/mock';

export default function Borrowers() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Borrowers</h1>
        <p className="text-ink-soft">{borrowers.length} registered</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {borrowers.map((b) => (
          <div key={b.id} className="flex items-center gap-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-pine-500 to-sun-400 font-display font-bold text-white">
              {b.name.split(' ').map((p) => p[0]).join('')}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{b.name}</p>
              <p className="num truncate text-sm text-ink-soft">{b.phone}</p>
              <p className="truncate text-xs text-ink-soft">{b.occupation}</p>
            </div>
            <StatusBadge status={b.kyc} />
          </div>
        ))}
      </div>
    </div>
  );
}
