import { useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../lib/api';

export default function Login() {
  const { status, mustChangePassword, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { notice?: string; from?: { pathname: string } } | null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'authed') return <Navigate to={mustChangePassword ? '/change-password' : '/'} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const mustChange = await login(email.trim(), password);
      navigate(mustChange ? '/change-password' : state?.from?.pathname ?? '/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setError('Too many attempts. Wait a minute and try again.');
      else if (err instanceof ApiError) setError(err.message);
      else setError('Cannot reach the server. Is the API running?');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-600 to-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -bottom-24 -left-16 size-96 rounded-full bg-white/25 blur-3xl" />
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-brand-600 font-display text-lg font-bold text-white">R</span>
          <span className="font-display text-xl font-bold">Reloan</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="font-display text-5xl font-bold leading-tight tracking-tight">Lending that stays clear from application to final payment.</h1>
          <div className="mt-10 w-72 rotate-[-4deg] rounded-3xl bg-white p-5 text-brand-900 shadow-2xl">
            <p className="text-xs font-semibold opacity-70">Next installment</p>
            <p className="num mt-1 font-display text-3xl font-bold">$214</p>
            <div className="mt-4 h-2 rounded-full bg-brand-950/15"><div className="h-full w-2/3 rounded-full bg-brand-900" /></div>
            <p className="mt-2 text-xs opacity-70">8 of 12 installments paid</p>
          </div>
        </div>
        <p className="relative text-sm text-white/90">Fair terms, visible schedules, no surprises.</p>
      </div>

      <div className="grid place-items-center p-6">
        <form className="w-full max-w-sm space-y-5" onSubmit={onSubmit}>
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-2xl bg-brand-600 font-display text-lg font-bold text-white">R</span>
            <span className="font-display text-xl font-bold text-brand-800">Reloan</span>
          </div>
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight">Staff sign in</h2>
            <p className="text-ink-soft">Use your company email.</p>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-white p-1 ring-1 ring-brand-200/60">
            <Link to="/portal/login" className="rounded-xl py-2 text-center text-sm font-semibold text-ink-soft hover:text-ink">Borrower</Link>
            <button type="button" className="rounded-xl bg-brand-600 py-2 text-sm font-semibold text-white">Staff</button>
          </div>

          {state?.notice && (
            <p role="status" className="rounded-2xl bg-brand-100 px-4 py-3 text-sm text-brand-800">{state.notice}</p>
          )}
          {error && (
            <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>
          )}

          <Field label="Company email" type="email" placeholder="you@company.com" autoComplete="email"
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label="Password" type="password" placeholder="Your password" autoComplete="current-password"
            value={password} onChange={(e) => setPassword(e.target.value)} />

          <button disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60">
            {busy && <Loader2 size={16} className="animate-spin" />} Sign in
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input required {...props}
        className="w-full rounded-2xl border-0 bg-white px-4 py-3 text-sm shadow-sm ring-1 ring-brand-200 placeholder:text-ink-soft/60 focus:ring-2 focus:ring-brand-500" />
    </label>
  );
}
