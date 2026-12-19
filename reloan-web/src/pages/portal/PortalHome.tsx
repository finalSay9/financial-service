import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck, Clock, ShieldAlert } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import LoanCard from '../../components/LoanCard';
import { borrowerClient } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { KYC_LABELS, type KycStatus, type LoanListItem, type Page } from '../../types';

const hero: Record<KycStatus, { icon: typeof Clock; text: string; cta: string }> = {
  PENDING: { icon: ShieldAlert, text: 'Verify your identity to unlock loans.', cta: 'Verify now' },
  NEEDS_REVIEW: { icon: Clock, text: 'Our team is reviewing your documents. We will notify you.', cta: 'View status' },
  VERIFIED: { icon: BadgeCheck, text: 'Your identity is verified. You are ready to apply.', cta: 'Apply for a loan' },
  REJECTED: { icon: ShieldAlert, text: 'We could not verify your identity. You can try again.', cta: 'See why' },
};

export default function PortalHome() {
  const { borrower } = useBorrowerAuth();
  const loans = useApi(() => borrowerClient.api<Page<LoanListItem>>('/loans?limit=1'), []);
  if (!borrower) return null;

  const h = hero[borrower.kycStatus];
  const Icon = h.icon;
  const verified = borrower.kycStatus === 'VERIFIED';
  const latest = loans.data?.items[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Hello, {borrower.name.split(' ')[0]}</h1>
        <p className="text-ink-soft">Here is your account at a glance.</p>
      </div>

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 p-7 text-white shadow-lg">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-white/25 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-2xl bg-white/15"><Icon size={26} className="text-white" /></span>
            <div>
              <p className="text-xs uppercase tracking-wider text-white/90">Identity · {KYC_LABELS[borrower.kycStatus]}</p>
              <p className="mt-1 max-w-sm font-display text-xl font-bold">{h.text}</p>
            </div>
          </div>
          <Link to={verified ? '/portal/apply' : '/portal/kyc'} className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
            {h.cta} <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Latest loan</h2>
            {latest && <Link to="/portal/loans" className="text-sm font-semibold text-brand-700 hover:underline">All loans</Link>}
          </div>
          {latest ? <LoanCard loan={latest} to={`/portal/loans/${latest.id}`} /> : (
            <div className="card-sky rounded-3xl p-6">
              <p className="font-semibold">No loans yet</p>
              <p className="mt-1 text-sm text-ink-soft">{verified ? 'You can apply in a few minutes.' : 'Verify your identity to apply.'}</p>
              {verified && <Link to="/portal/apply" className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">Apply now</Link>}
            </div>
          )}
        </section>
        <section className="card-sky self-start rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold">Your details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-ink-soft">Phone</dt><dd className="num font-medium">{borrower.phone}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-soft">Email</dt><dd className="truncate font-medium">{borrower.email ?? '—'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-soft">Occupation</dt><dd className="font-medium">{borrower.occupation}</dd></div>
          </dl>
          <Link to="/portal/profile" className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">Edit profile</Link>
        </section>
      </div>
    </div>
  );
}
