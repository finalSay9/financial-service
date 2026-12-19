import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Circle, Loader2 } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../lib/api';
import { passwordRules } from '../lib/password';

export default function ChangePassword() {
  const { staff, mustChangePassword, changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rulesOk = passwordRules.every((r) => r.test(next));
  const canSubmit = current && rulesOk && next === confirm && next !== current && !busy;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await changePassword(current, next);
      navigate('/login', { replace: true, state: { notice: 'Password updated. Sign in with your new password.' } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot reach the server.');
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-mist p-6">
      <form onSubmit={onSubmit} className="w-full max-w-md space-y-5 rounded-3xl bg-white p-8 shadow-sm ring-1 ring-brand-200/60">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {mustChangePassword ? 'Set a new password' : 'Change password'}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {mustChangePassword
              ? `Welcome${staff ? `, ${staff.name.split(' ')[0]}` : ''}. Your account uses a temporary password, so choose your own before continuing.`
              : 'You will be signed out everywhere after changing it.'}
          </p>
        </div>

        {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}

        <PasswordInput label="Current (temporary) password" value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordInput label="New password" value={next} onChange={setNext} autoComplete="new-password" />

        <ul className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
          {passwordRules.map((r) => {
            const ok = r.test(next);
            return (
              <li key={r.label} className={`flex items-center gap-2 ${ok ? 'text-brand-700' : 'text-ink-soft'}`}>
                {ok ? <Check size={14} /> : <Circle size={14} />} {r.label}
              </li>
            );
          })}
        </ul>

        <PasswordInput label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        {confirm && next !== confirm && <p className="-mt-3 text-xs text-coral-600">Passwords do not match.</p>}
        {current && next === current && <p className="-mt-3 text-xs text-coral-600">The new password must differ from the current one.</p>}

        <button disabled={!canSubmit}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-40">
          {busy && <Loader2 size={16} className="animate-spin" />} Update password
        </button>

        <button type="button" onClick={() => { void logout().then(() => navigate('/login')); }}
          className="w-full text-center text-sm text-ink-soft hover:underline">
          Sign out instead
        </button>
      </form>
    </div>
  );
}

function PasswordInput({ label, value, onChange, autoComplete }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input type="password" required value={value} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-2xl border-0 bg-mist px-4 py-3 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500" />
    </label>
  );
}
