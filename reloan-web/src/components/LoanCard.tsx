import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import type { LoanListItem } from '../types';
import { FREQ_TEXT, fmtMoney, longDate, termText } from '../lib/format';
import StatusBadge from './StatusBadge';

export default function LoanCard({ loan, to, showBorrower }: { loan: LoanListItem; to: string; showBorrower?: boolean }) {
  const dateLine =
    loan.status === 'DISBURSED' || loan.status === 'DEFAULTED' || loan.status === 'CLOSED'
      ? `Matures ${longDate(loan.maturityDate)}`
      : `Applied ${longDate(loan.createdAt)}`;

  return (
    <Link to={to} className="card-sky block rounded-3xl p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="num text-xs text-ink-soft">{loan.loanNumber}</p>
          <h3 className="mt-1 truncate font-display text-lg font-bold">{showBorrower && loan.borrower ? loan.borrower.name : loan.product.name}</h3>
          <p className="truncate text-sm text-ink-soft">{showBorrower && loan.borrower ? `${loan.product.name} · ${loan.borrower.phone}` : loan.purpose}</p>
        </div>
        <StatusBadge status={loan.status} />
      </div>

      <p className="num mt-5 font-display text-3xl font-bold">{fmtMoney(loan.amount, loan.currency)}</p>
      <p className="mt-1 text-sm text-ink-soft">
        {fmtMoney(loan.totalPayable, loan.currency)} to repay · {termText(loan.termValue, loan.termUnit)}, {FREQ_TEXT[loan.repaymentFrequency]}
      </p>

      <p className="mt-4 flex items-center gap-2 text-sm text-ink-soft"><CalendarClock size={16} /> {dateLine}</p>
    </Link>
  );
}
