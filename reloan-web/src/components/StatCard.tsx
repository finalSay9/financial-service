import type { LucideIcon } from 'lucide-react';

interface Props {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  tone?: 'brand' | 'cyan' | 'emerald' | 'coral';
}

const tones = {
  brand: 'bg-brand-600 text-white shadow-md shadow-brand-600/30',
  cyan: 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30',
  emerald: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30',
  coral: 'bg-coral-600 text-white shadow-md shadow-coral-600/30',
};

export default function StatCard({ label, value, note, icon: Icon, tone = 'brand' }: Props) {
  return (
    <div className="card-sky rounded-3xl p-4 shadow-sm sm:p-5 ring-1 ring-brand-100">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-soft">{label}</p>
        <span className={`grid size-9 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon size={18} />
        </span>
      </div>
      <p className="num mt-2 break-words font-display text-xl font-bold tracking-tight sm:mt-3 sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-ink-soft">{note}</p>
    </div>
  );
}
