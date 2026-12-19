import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check, Circle, Loader2 } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import { ApiError } from '../../lib/api';
import { passwordRules } from '../../lib/password';
import { E164, normalizePhone } from '../../lib/phone';

export default function PortalRegister() {
  const { status, register } = useBorrowerAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', phone: '', address: '', occupation: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (status === 'authed') return <Navigate to="/portal" replace />;

  const rulesOk = passwordRules.every((r) => r.test(f.password));
  const canSubmit = rulesOk && f.password === f.confirm && !busy;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const phone = normalizePhone(f.phone);
    if (!E164.test(phone)) return setError('Enter your phone in international format, e.g. +265991234567.');
    setBusy(true);
    try {
      await register({
        name: f.name.trim(), phone, address: f.address.trim(), occupation: f.occupation.trim(),
        email: f.email.trim() || undefined, password: f.password,
      });
      navigate('/portal/kyc', { replace: true }); // next step: verify identity
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot reach the server. Is the API running?');
      setBusy(false);
    }
  }

  const input = 'mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-2.5 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500';

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-brand-50 via-white to-brand-100 p-6">
      <form onSubmit={onSubmit} className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-8 shadow-xl ring-1 ring-brand-200/60">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Create your account</h1>
          <p className="text-ink-soft">It takes a minute. You will verify your ID next.</p>
        </div>

        {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Full name
            <input required minLength={2} className={input} value={f.name} onChange={set('name')} autoComplete="name" /></label>
          <label className="block text-sm font-medium">Phone number
            <input required type="tel" placeholder="+265991234567" className={input} value={f.phone} onChange={set('phone')} autoComplete="tel" /></label>
          <label className="block text-sm font-medium">Address
            <input required minLength={5} className={input} value={f.address} onChange={set('address')} autoComplete="street-address" /></label>
          <label className="block text-sm font-medium">Occupation
            <input required minLength={2} className={input} value={f.occupation} onChange={set('occupation')} /></label>
        </div>
        <label className="block text-sm font-medium">Email <span className="font-normal text-ink-soft">(optional)</span>
          <input type="email" className={input} value={f.email} onChange={set('email')} autoComplete="email" /></label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Password
            <input required type="password" className={input} value={f.password} onChange={set('password')} autoComplete="new-password" /></label>
          <label className="block text-sm font-medium">Confirm password
            <input required type="password" className={input} value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></label>
        </div>

        <ul className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
          {passwordRules.map((r) => {
            const ok = r.test(f.password);
            return <li key={r.label} className={`flex items-center gap-2 ${ok ? 'text-brand-700' : 'text-ink-soft'}`}>{ok ? <Check size={14} /> : <Circle size={14} />} {r.label}</li>;
          })}
        </ul>
        {f.confirm && f.password !== f.confirm && <p className="text-xs text-coral-600">Passwords do not match.</p>}

        <button disabled={!canSubmit} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-40">
          {busy && <Loader2 size={16} className="animate-spin" />} Create account
        </button>
        <p className="text-center text-sm text-ink-soft">Already registered? <Link to="/portal/login" className="font-semibold text-brand-700 hover:underline">Sign in</Link></p>
      </form>
    </div>
  );
}
