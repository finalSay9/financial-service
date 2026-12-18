import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck, Clock, ShieldAlert, Wallet } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import { KYC_LABELS, type KycStatus } from '../../types';

const hero: Record<KycStatus, { icon: typeof Clock; text: string; cta: string }> = {
  PENDING: { icon: ShieldAlert, text: 'Verify your identity to unlock loans.', cta: 'Verify now' },
  NEEDS_REVIEW: { icon: Clock, text: 'Our team is reviewing your documents. We will notify you.', cta: 'View status' },
  VERIFIED: { icon: BadgeCheck, text: 'Your identity is verified. You are ready to apply.', cta: 'View details' },
  REJECTED: { icon: ShieldAlert, text: 'We could not verify your identity. You can try again.', cta: 'See why' },
};

export default function PortalHome() {
  const { borrower } = useBorrowerAuth();
  if (!borrower) return null;
  const h = hero[borrower.kycStatus];
  const Icon = h.icon;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Hello, {borrower.name.split(' ')[0]}</h1>
        <p className="text-ink-soft">Here is your account at a glance.</p>
      </div>

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 p-7 text-white">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-white/25 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-2xl bg-white/10"><Icon size={26} className="text-white" /></span>
            <div>
              <p className="text-xs uppercase tracking-wider text-brand-100">Identity · {KYC_LABELS[borrower.kycStatus]}</p>
              <p className="mt-1 max-w-sm font-display text-xl font-bold">{h.text}</p>
            </div>
          </div>
          <Link to="/portal/kyc" className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
            {h.cta} <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card-sky rounded-3xl p-6 shadow-sm ring-1 ring-brand-200/60">
          <span className="grid size-10 place-items-center rounded-xl bg-sky-soft text-sky-700"><Wallet size={18} /></span>
          <h2 className="mt-3 font-display text-lg font-bold">Your loans</h2>
          <p className="mt-1 text-sm text-ink-soft">Applying for a loan and tracking repayments arrives in the next release.</p>
        </section>
        <section className="card-sky rounded-3xl p-6 shadow-sm ring-1 ring-brand-200/60">
          <h2 className="font-display text-lg font-bold">Your details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-ink-soft">Phone</dt><dd className="num font-medium">{borrower.phone}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-soft">Email</dt><dd className="truncate font-medium">{borrower.email ?? '—'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-soft">Occupation</dt><dd className="font-medium">{borrower.occupation}</dd></div>
          </dl>
          <Link to="/portal/profile" className="mt-4 inline-block text-sm font-semibold text-brand-600 hover:underline">Edit profile</Link>
        </section>
      </div>
    </div>
  );
}
