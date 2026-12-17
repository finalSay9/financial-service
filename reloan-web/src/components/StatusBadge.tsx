const styles: Record<string, string> = {
  DISBURSED: 'bg-pine-100 text-pine-800',
  CLOSED: 'bg-slate-100 text-slate-600',
  APPROVED: 'bg-sky-soft text-sky-800',
  UNDER_REVIEW: 'bg-sun-300/40 text-amber-800',
  PENDING: 'bg-slate-100 text-slate-600',
  DEFAULTED: 'bg-coral-100 text-coral-600',
  REJECTED: 'bg-coral-100 text-coral-600',
  CANCELLED: 'bg-slate-100 text-slate-500',
  VERIFIED: 'bg-pine-100 text-pine-800',
  NEEDS_REVIEW: 'bg-sun-300/40 text-amber-800',
  ACTIVE: 'bg-pine-100 text-pine-800',
  INACTIVE: 'bg-slate-100 text-slate-500',
  SUPER_ADMIN: 'bg-pine-800 text-white',
  LOAN_OFFICER: 'bg-sky-soft text-sky-800',
  ACCOUNTANT: 'bg-sun-300/40 text-amber-800',
  COMPLIANCE_OFFICER: 'bg-coral-100 text-coral-600',
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] ?? styles.PENDING}`}>
      {status.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}
    </span>
  );
}
