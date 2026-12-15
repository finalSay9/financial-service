import type { LucideIcon } from 'lucide-react';

interface Props {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  tone?: 'pine' | 'sun' | 'coral' | 'sky';
}

const tones = {
  pine: 'bg-pine-100 text-pine-600',
  sun: 'bg-sun-300/50 text-amber-700',
  coral: 'bg-coral-100 text-coral-600',
  sky: 'bg-sky-soft text-sky-700',
};

export default function StatCard({ label, value, note, icon: Icon, tone = 'pine' }: Props) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-soft">{label}</p>
        <span className={`grid size-9 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon size={18} />
        </span>
      </div>
      <p className="num mt-3 font-display text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-ink-soft">{note}</p>
    </div>
  );
}
