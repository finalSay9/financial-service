export default function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card-sky rounded-3xl p-4 sm:p-5">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="num mt-1 break-words font-display text-xl font-bold tracking-tight sm:text-2xl">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}
