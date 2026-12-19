const currency = import.meta.env.VITE_CURRENCY ?? 'USD';

export const money = (n: number) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en', { day: 'numeric', month: 'short' });

export const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never';

export const fmtMoney = (v: string | number, currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(v));

export const longDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const termText = (v: number, unit: string) => {
  const u = unit.toLowerCase();
  return `${v} ${v === 1 ? u.slice(0, -1) : u}`;
};

export const FREQ_TEXT = { WEEKLY: 'weekly', BIWEEKLY: 'every 2 weeks', MONTHLY: 'monthly' } as const;
export const INTEREST_TEXT = { FLAT: 'flat rate', REDUCING_BALANCE: 'reducing balance' } as const;
