import type { PreviewRow, ScheduleRow } from '../types';
import { fmtMoney, longDate } from '../lib/format';
import StatusBadge from './StatusBadge';

/** Shows the real schedule once disbursed, otherwise the estimate computed from the loan terms. */
export default function ScheduleTable({ repayments, preview, currency }: {
  repayments: ScheduleRow[]; preview: PreviewRow[] | null; currency: string;
}) {
  const real = repayments.length > 0;
  const rows = real
    ? repayments.map((r) => ({ n: r.installmentNumber, due: r.dueDate, principal: r.principalAmount, interest: r.interestAmount, fee: r.feeAmount, total: r.amountDue, paid: r.amountPaid, status: r.status }))
    : (preview ?? []).map((r) => ({ n: r.installmentNumber, due: r.dueDate, principal: r.principal, interest: r.interest, fee: r.fee, total: r.total, paid: undefined, status: undefined }));
  if (rows.length === 0) return null;
  const m = (v: string) => fmtMoney(v, currency);

  return (
    <div>
      {!real && <p className="mb-2 text-xs text-ink-soft">Estimated schedule. Dates are fixed when the loan is disbursed.</p>}
      <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-brand-200/60">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-brand-50 text-brand-700">
            <tr>
              {['#', 'Due', 'Principal', 'Interest', 'Fee', 'Total', ...(real ? ['Paid', 'Status'] : [])].map((h) => (
                <th key={h} className="px-3 py-2.5 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} className="border-t border-mist">
                <td className="num px-3 py-2.5">{r.n}</td>
                <td className="px-3 py-2.5">{longDate(r.due)}</td>
                <td className="num px-3 py-2.5">{m(r.principal)}</td>
                <td className="num px-3 py-2.5">{m(r.interest)}</td>
                <td className="num px-3 py-2.5">{m(r.fee)}</td>
                <td className="num px-3 py-2.5 font-semibold">{m(r.total)}</td>
                {real && <td className="num px-3 py-2.5">{m(r.paid ?? '0')}</td>}
                {real && <td className="px-3 py-2.5">{r.status && <StatusBadge status={r.status === 'PAID' ? 'VERIFIED' : r.status === 'OVERDUE' ? 'DEFAULTED' : 'PENDING'} label={r.status.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())} />}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
