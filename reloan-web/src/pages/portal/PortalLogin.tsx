import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useBorrowerAuth } from '../../auth/BorrowerAuthContext';
import { ApiError } from '../../lib/api';
import { E164, normalizePhone } from '../../lib/phone';

export default function PortalLogin() {
  const { status, login } = useBorrowerAuth();
  const navigate = useNavigate();
  const state = useLocation().state as { notice?: string } | null;
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'authed') return <Navigate to="/portal" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const p = normalizePhone(phone);
    if (!E164.test(p)) return setError('Enter your phone in international format, e.g. +265991234567.');
    setBusy(true);
    try {
      await login(p, password);
      navigate('/portal', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setError('Too many attempts. Wait a minute and try again.');
      else setError(err instanceof ApiError ? err.message : 'Cannot reach the server. Is the API running?');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-brand-50 via-white to-brand-100 p-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-8 shadow-xl ring-1 ring-brand-200/60">
        <div>
          <span className="grid size-11 place-items-center rounded-2xl bg-brand-500 font-display text-lg font-bold text-white">R</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight">Welcome back</h1>
          <p className="text-ink-soft">Sign in with your phone number.</p>
        </div>

        {state?.notice && <p role="status" className="rounded-2xl bg-brand-100 px-4 py-3 text-sm text-brand-800">{state.notice}</p>}
        {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}

        <label className="block text-sm font-medium">Phone number
          <input required type="tel" autoComplete="tel" placeholder="+265991234567" value={phone} onChange={(e) => setPhone(e.target.value)}
            className="mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-3 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500" />
        </label>
        <label className="block text-sm font-medium">Password
          <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-3 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500" />
        </label>

        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" />} Sign in
        </button>

        <p className="text-center text-sm text-ink-soft">
          New here? <Link to="/portal/register" className="font-semibold text-brand-600 hover:underline">Create an account</Link>
          <br />
          <Link to="/login" className="text-xs hover:underline">Staff sign in</Link>
        </p>
      </form>
    </div>
  );
}
