const styles: Record<string, string> = {
  // positive
  DISBURSED: 'bg-emerald-100 text-emerald-700',
  VERIFIED: 'bg-emerald-100 text-emerald-700',
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  // in progress
  APPROVED: 'bg-brand-100 text-brand-700',
  // waiting
  UNDER_REVIEW: 'bg-sun-300/40 text-amber-800',
  NEEDS_REVIEW: 'bg-sun-300/40 text-amber-800',
  // neutral
  PENDING: 'bg-slate-100 text-slate-600',
  CLOSED: 'bg-slate-100 text-slate-600',
  CANCELLED: 'bg-slate-100 text-slate-500',
  INACTIVE: 'bg-slate-100 text-slate-500',
  // negative
  DEFAULTED: 'bg-coral-100 text-coral-600',
  REJECTED: 'bg-coral-100 text-coral-600',
  // roles
  SUPER_ADMIN: 'bg-brand-600 text-white',
  LOAN_OFFICER: 'bg-cyan-100 text-cyan-800',
  ACCOUNTANT: 'bg-indigo-100 text-indigo-700',
  COMPLIANCE_OFFICER: 'bg-violet-100 text-violet-700',
};

const pretty = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export default function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] ?? styles.PENDING}`}>
      {label ?? pretty(status)}
    </span>
  );
}
