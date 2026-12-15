import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

type Portal = 'borrower' | 'staff';

export default function Login() {
  const [portal, setPortal] = useState<Portal>('staff');
  const navigate = useNavigate();

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand side */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-pine-800 via-pine-900 to-pine-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -bottom-24 -left-16 size-96 rounded-full bg-sun-400/20 blur-3xl" />
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-sun-400 font-display text-lg font-bold text-pine-950">R</span>
          <span className="font-display text-xl font-bold">Reloan</span>
        </div>

        <div className="relative max-w-md">
          <h1 className="font-display text-5xl font-bold leading-tight tracking-tight">Lending that stays clear from application to final payment.</h1>
          <div className="mt-10 w-72 rotate-[-4deg] rounded-3xl bg-gradient-to-br from-sun-300 to-sun-500 p-5 text-pine-950 shadow-2xl">
            <p className="text-xs font-semibold opacity-70">Next installment</p>
            <p className="num mt-1 font-display text-3xl font-bold">$214</p>
            <div className="mt-4 h-2 rounded-full bg-pine-950/15"><div className="h-full w-2/3 rounded-full bg-pine-900" /></div>
            <p className="mt-2 text-xs opacity-70">8 of 12 installments paid</p>
          </div>
        </div>

        <p className="relative text-sm text-pine-200">Fair terms, visible schedules, no surprises.</p>
      </div>

      {/* Form side */}
      <div className="grid place-items-center p-6">
        <form
          className="w-full max-w-sm space-y-5"
          onSubmit={(e) => { e.preventDefault(); navigate('/'); }}
        >
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight">Sign in</h2>
            <p className="text-ink-soft">Choose how you use Reloan.</p>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-white p-1 ring-1 ring-black/5">
            {(['borrower', 'staff'] as Portal[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPortal(p)}
                className={`rounded-xl py-2 text-sm font-semibold transition ${portal === p ? 'bg-pine-800 text-white' : 'text-ink-soft'}`}
              >
                {p === 'borrower' ? 'Borrower' : 'Staff'}
              </button>
            ))}
          </div>

          {portal === 'borrower' ? (
            <Field label="Phone number" type="tel" placeholder="+265991234567" autoComplete="tel" />
          ) : (
            <Field label="Company email" type="email" placeholder="you@company.com" autoComplete="email" />
          )}
          <Field label="Password" type="password" placeholder="Your password" autoComplete="current-password" />

          <button className="w-full rounded-2xl bg-sun-400 py-3 font-semibold text-pine-950 transition hover:bg-sun-300">
            Sign in
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input
        required
        {...props}
        className="w-full rounded-2xl border-0 bg-white px-4 py-3 text-sm shadow-sm ring-1 ring-black/10 placeholder:text-ink-soft/60 focus:ring-2 focus:ring-pine-500"
      />
    </label>
  );
}
