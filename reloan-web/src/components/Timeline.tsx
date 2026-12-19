import type { HistoryItem } from '../types';
import { dateTime } from '../lib/format';
import StatusBadge from './StatusBadge';

export default function Timeline({ items }: { items: HistoryItem[] }) {
  return (
    <ol className="space-y-4 border-l-2 border-brand-200 pl-5">
      {items.map((h, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[27px] top-1.5 size-3 rounded-full bg-brand-600 ring-4 ring-brand-100" />
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={h.toStatus} />
            <span className="text-xs text-ink-soft">{dateTime(h.createdAt)}</span>
            {h.actorStaff && <span className="text-xs text-ink-soft">by {h.actorStaff.name}</span>}
          </div>
          {h.reason && <p className="mt-1 text-sm text-ink-soft">{h.reason}</p>}
        </li>
      ))}
    </ol>
  );
}
