import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Circle, Loader2 } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import { borrowerClient, errText } from '../../lib/api';
import { passwordRules } from '../../lib/password';

const api = borrowerClient.api;
const input = 'mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-2.5 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500 disabled:opacity-60';

export default function PortalProfile() {
  const { borrower, reload, endSession } = useBorrowerAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(borrower?.name ?? '');
  const [address, setAddress] = useState(borrower?.address ?? '');
  const [occupation, setOccupation] = useState(borrower?.occupation ?? '');
  const [email, setEmail] = useState(borrower?.email ?? '');
  const [pMsg, setPMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pBusy, setPBusy] = useState(false);

  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [conf, setConf] = useState('');
  const [wMsg, setWMsg] = useState<string | null>(null);
  const [wBusy, setWBusy] = useState(false);

  if (!borrower) return null;

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setPMsg(null);
    setPBusy(true);
    try {
      await api('/borrowers/me', {
        method: 'PATCH',
        body: { name: name.trim(), address: address.trim(), occupation: occupation.trim(), email: email.trim() || undefined },
      });
      await reload();
      setPMsg({ ok: true, text: 'Profile updated.' });
    } catch (err) {
      setPMsg({ ok: false, text: errText(err) });
    } finally {
      setPBusy(false);
    }
  }

  const rulesOk = passwordRules.every((r) => r.test(next));
  const canChange = cur && rulesOk && next === conf && next !== cur && !wBusy;

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setWMsg(null);
    setWBusy(true);
    try {
      await api('/borrowers/me/change-password', {
        method: 'POST', body: { currentPassword: cur, newPassword: next }, refreshOn401: false,
      });
      endSession(); // the server revoked every session
      navigate('/portal/login', { replace: true, state: { notice: 'Password updated. Sign in with your new password.' } });
    } catch (err) {
      setWMsg(errText(err));
      setWBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-tight">Profile</h1>

      <form onSubmit={saveProfile} className="space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-200/60">
        <h2 className="font-display text-lg font-bold">Your details</h2>
        {pMsg && <p role={pMsg.ok ? 'status' : 'alert'} className={`rounded-2xl px-4 py-3 text-sm ${pMsg.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-coral-100 text-coral-600'}`}>{pMsg.text}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Full name<input required minLength={2} className={input} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block text-sm font-medium">Phone<input disabled className={input} value={borrower.phone} readOnly /><span className="mt-1 block text-xs font-normal text-ink-soft">Changing your number needs verification (coming soon).</span></label>
          <label className="block text-sm font-medium">Address<input required minLength={5} className={input} value={address} onChange={(e) => setAddress(e.target.value)} /></label>
          <label className="block text-sm font-medium">Occupation<input required minLength={2} className={input} value={occupation} onChange={(e) => setOccupation(e.target.value)} /></label>
        </div>
        <label className="block text-sm font-medium">Email<input type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button disabled={pBusy} className="flex items-center gap-2 rounded-2xl bg-brand-600 px-6 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
          {pBusy && <Loader2 size={16} className="animate-spin" />} Save changes
        </button>
      </form>

      <form onSubmit={changePassword} className="space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-200/60">
        <h2 className="font-display text-lg font-bold">Change password</h2>
        <p className="text-sm text-ink-soft">You will be signed out everywhere afterwards.</p>
        {wMsg && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{wMsg}</p>}
        <label className="block text-sm font-medium">Current password<input required type="password" autoComplete="current-password" className={input} value={cur} onChange={(e) => setCur(e.target.value)} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">New password<input required type="password" autoComplete="new-password" className={input} value={next} onChange={(e) => setNext(e.target.value)} /></label>
          <label className="block text-sm font-medium">Confirm<input required type="password" autoComplete="new-password" className={input} value={conf} onChange={(e) => setConf(e.target.value)} /></label>
        </div>
        <ul className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
          {passwordRules.map((r) => {
            const ok = r.test(next);
            return <li key={r.label} className={`flex items-center gap-2 ${ok ? 'text-brand-700' : 'text-ink-soft'}`}>{ok ? <Check size={14} /> : <Circle size={14} />} {r.label}</li>;
          })}
        </ul>
        {conf && next !== conf && <p className="text-xs text-coral-600">Passwords do not match.</p>}
        <button disabled={!canChange} className="flex items-center gap-2 rounded-2xl bg-brand-600 px-6 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-40">
          {wBusy && <Loader2 size={16} className="animate-spin" />} Update password
        </button>
      </form>
    </div>
  );
}
