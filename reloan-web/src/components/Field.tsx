import type { ReactNode } from 'react';

export const inputCls =
  'mt-1.5 w-full rounded-2xl border-0 bg-mist px-4 py-2.5 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-600 disabled:opacity-60';

export default function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-ink-soft">{hint}</span>}
    </label>
  );
}
