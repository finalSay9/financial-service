export default function Placeholder({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
      <div className="rounded-3xl border-2 border-dashed border-brand-200 bg-white/60 p-12 text-center">
        <p className="font-display text-lg font-bold">Nothing here yet</p>
        <p className="mx-auto mt-1 max-w-sm text-ink-soft">{hint}</p>
      </div>
    </div>
  );
}
