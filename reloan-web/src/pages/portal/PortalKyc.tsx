import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import StatusBadge from '../../components/StatusBadge';
import { borrowerClient, errText } from '../../lib/api';
import { dateTime } from '../../lib/format';
import { DOCUMENT_LABELS, KYC_LABELS, type KycDocumentType, type KycHistoryItem } from '../../types';

const api = borrowerClient.api;

export default function PortalKyc() {
  const { borrower, reload } = useBorrowerAuth();
  const [history, setHistory] = useState<KycHistoryItem[] | null>(null);
  const [docType, setDocType] = useState<KycDocumentType>('NATIONAL_ID');
  const [docNumber, setDocNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setHistory(await api<KycHistoryItem[]>('/borrowers/me/kyc')); } catch (e) { setError(errText(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (!borrower) return null;

  const inProgress = history?.some((h) => h.status === 'PENDING' || h.status === 'NEEDS_REVIEW') ?? false;
  const verified = borrower.kycStatus === 'VERIFIED';
  const lastRejected = history?.[0]?.status === 'REJECTED' ? history[0] : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api('/borrowers/me/kyc', { method: 'POST', body: { documentType: docType, documentNumber: docNumber.trim() } });
      setDocNumber('');
      await Promise.all([load(), reload()]);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Identity verification</h1>
        <p className="text-ink-soft">We verify your ID before the first loan. Your document number is stored encrypted.</p>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}
      {history === null && !error && <div className="grid place-items-center py-10 text-brand-600"><Loader2 className="animate-spin" /></div>}

      {history !== null && verified && (
        <div className="rounded-3xl bg-brand-100 p-6 text-brand-800">
          <p className="font-display text-xl font-bold">You are verified</p>
          <p className="mt-1 text-sm">Nothing more to do here.</p>
        </div>
      )}

      {history !== null && !verified && inProgress && (
        <div className="rounded-3xl bg-sun-300/30 p-6 text-amber-900">
          <p className="font-display text-xl font-bold">Your documents are being reviewed</p>
          <p className="mt-1 text-sm">You will get a notification as soon as there is a decision.</p>
        </div>
      )}

      {history !== null && !verified && !inProgress && (
        <form onSubmit={submit} className="space-y-4 card-sky rounded-3xl p-6 shadow-sm ring-1 ring-brand-200/60">
          {lastRejected && (
            <p className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">
              Your last submission was not approved{lastRejected.failureReason ? `: ${lastRejected.failureReason}` : '.'} You can submit again.
            </p>
          )}
          <label className="block text-sm font-medium">Document type
            <select value={docType} onChange={(e) => setDocType(e.target.value as KycDocumentType)}
              className="mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-2.5 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500">
              {(Object.keys(DOCUMENT_LABELS) as KycDocumentType[]).map((k) => <option key={k} value={k}>{DOCUMENT_LABELS[k]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Document number
            <input required value={docNumber} onChange={(e) => setDocNumber(e.target.value)} placeholder="AB123456"
              className="mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-2.5 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500" />
            <span className="mt-1 block text-xs font-normal text-ink-soft">5 to 30 letters or digits. Photo upload is coming soon.</span>
          </label>
          <button disabled={busy || docNumber.trim().length < 5}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {busy && <Loader2 size={16} className="animate-spin" />} Submit for verification
          </button>
        </form>
      )}

      {history && history.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-bold">History</h2>
          <ul className="space-y-2">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3 shadow-sm ring-1 ring-brand-200/60">
                <div>
                  <p className="text-sm font-semibold">{DOCUMENT_LABELS[h.documentType]}</p>
                  <p className="text-xs text-ink-soft">{dateTime(h.createdAt)}{h.status === 'REJECTED' && h.failureReason ? ` · ${h.failureReason}` : ''}</p>
                </div>
                <StatusBadge status={h.status} label={KYC_LABELS[h.status]} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
