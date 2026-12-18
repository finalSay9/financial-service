import { CalendarClock } from 'lucide-react';
import type { Loan } from '../data/mock';
import { money, shortDate } from '../lib/format';
import StatusBadge from './StatusBadge';

export default function LoanCard({ loan }: { loan: Loan }) {
  const pct = Math.min(100, Math.round((loan.paid / loan.total) * 100));
  const bad = loan.status === 'DEFAULTED';

  return (
    <article className="group card-sky rounded-3xl p-5 shadow-sm ring-1 ring-brand-200/60 transition hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="num text-xs text-ink-soft">{loan.loanNumber}</p>
          <h3 className="mt-1 font-display text-lg font-bold">{loan.borrower}</h3>
          <p className="text-sm text-ink-soft">{loan.product}</p>
        </div>
        <StatusBadge status={loan.status} />
      </div>

      <p className="num mt-5 font-display text-3xl font-bold">{money(loan.amount)}</p>

      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-ink-soft">
          <span>{money(loan.paid)} repaid</span>
          <span className="num">{pct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-mist">
          <div
            className={`h-full rounded-full ${bad ? 'bg-coral-500' : 'bg-gradient-to-r from-brand-400 to-brand-600'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <p className={`mt-4 flex items-center gap-2 text-sm ${bad ? 'text-coral-600' : 'text-ink-soft'}`}>
        <CalendarClock size={16} />
        {bad ? 'Overdue since' : 'Next due'} {shortDate(loan.nextDue)}
      </p>
    </article>
  );
}
