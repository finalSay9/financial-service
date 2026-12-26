import type { PreviewRow, ScheduleRow } from '../types';
import { fmtMoney, longDate } from '../lib/format';
import StatusBadge from './StatusBadge';

/** Shows the real schedule once disbursed, otherwise the estimate computed from the loan terms. */
export default function ScheduleTable({ repayments, preview, currency, onWaive }: {
  repayments: ScheduleRow[]; preview: PreviewRow[] | null; currency: string; onWaive?: (row: ScheduleRow) => void;
}) {
  const real = repayments.length > 0;
  const hasPenalty = repayments.some((r) => Number(r.penaltyAmount) > 0);
  const rows = real
    ? repayments.map((r) => ({ n: r.installmentNumber, due: r.dueDate, principal: r.principalAmount, interest: r.interestAmount, fee: r.feeAmount, penalty: r.penaltyAmount, total: r.amountDue, paid: r.amountPaid, status: r.status, src: r as ScheduleRow | undefined }))
    : (preview ?? []).map((r) => ({ n: r.installmentNumber, due: r.dueDate, principal: r.principal, interest: r.interest, fee: r.fee, penalty: '0', total: r.total, paid: undefined, status: undefined, src: undefined as ScheduleRow | undefined }));
  if (rows.length === 0) return null;
  const m = (v: string) => fmtMoney(v, currency);
  const heads = ['#', 'Due', 'Principal', 'Interest', 'Fee', ...(hasPenalty ? ['Late fee'] : []), 'Total', ...(real ? ['Paid', 'Status'] : []), ...(real && onWaive ? ['Actions'] : [])];

  return (
    <div>
      {!real && <p className="mb-2 text-xs text-ink-soft">Estimated schedule. Dates are fixed when the loan is disbursed.</p>}
      <div className="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-brand-200/60 sm:block">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-brand-50 text-brand-700">
            <tr>{heads.map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} className="border-t border-mist">
                <td className="num px-3 py-2.5">{r.n}</td>
                <td className="px-3 py-2.5">{longDate(r.due)}</td>
                <td className="num px-3 py-2.5">{m(r.principal)}</td>
                <td className="num px-3 py-2.5">{m(r.interest)}</td>
                <td className="num px-3 py-2.5">{m(r.fee)}</td>
                {hasPenalty && <td className={`num px-3 py-2.5 ${Number(r.penalty) > 0 ? 'font-semibold text-coral-600' : ''}`}>{m(r.penalty)}</td>}
                <td className="num px-3 py-2.5 font-semibold">{m(r.total)}</td>
                {real && <td className="num px-3 py-2.5">{m(r.paid ?? '0')}</td>}
                {real && (
                  <td className="px-3 py-2.5">
                    {r.status && <StatusBadge status={r.status === 'PAID' ? 'VERIFIED' : r.status === 'OVERDUE' ? 'DEFAULTED' : 'PENDING'}
                      label={r.status.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())} />}
                  </td>
                )}
                {real && onWaive && (
                  <td className="px-3 py-2.5">
                    {r.src && r.status !== 'PAID' && Number(r.src.penaltyAmount) - Number(r.src.penaltyPaid) > 0.004 && (
                      <button onClick={() => onWaive(r.src!)} className="text-xs font-semibold text-brand-700 underline">Waive fee</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-brand-100 overflow-hidden rounded-2xl bg-white ring-1 ring-brand-200/60 sm:hidden">
        {rows.map((r) => (
          <li key={r.n} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold"><span className="num text-ink-soft">#{r.n}</span> · {longDate(r.due)}</p>
              <p className="num mt-0.5 text-xs text-ink-soft">
                {real ? `Paid ${m(r.paid ?? '0')} of ${m(r.total)}` : `Principal ${m(r.principal)} + interest ${m(r.interest)}${Number(r.fee) > 0 ? ` + fee ${m(r.fee)}` : ''}`}
              </p>
              {Number(r.penalty) > 0 && <p className="num mt-0.5 text-xs font-semibold text-coral-600">Late fee {m(r.penalty)}</p>}
              {real && onWaive && r.src && r.status !== 'PAID' && Number(r.src.penaltyAmount) - Number(r.src.penaltyPaid) > 0.004 && (
                <button onClick={() => onWaive(r.src!)} className="mt-1 text-xs font-semibold text-brand-700 underline">Waive fee</button>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="num text-sm font-semibold">{m(r.total)}</p>
              {r.status && (
                <div className="mt-1">
                  <StatusBadge status={r.status === 'PAID' ? 'VERIFIED' : r.status === 'OVERDUE' ? 'DEFAULTED' : 'PENDING'}
                    label={r.status.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
