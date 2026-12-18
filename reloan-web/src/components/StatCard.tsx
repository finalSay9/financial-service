import type { LucideIcon } from 'lucide-react';

interface Props {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  tone?: 'brand' | 'cyan' | 'emerald' | 'coral';
}

const tones = {
  brand: 'bg-brand-500 text-white shadow-md shadow-brand-500/30',
  cyan: 'bg-cyan-500 text-white shadow-md shadow-cyan-500/30',
  emerald: 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30',
  coral: 'bg-coral-500 text-white shadow-md shadow-coral-500/30',
};

export default function StatCard({ label, value, note, icon: Icon, tone = 'brand' }: Props) {
  return (
    <div className="card-sky rounded-3xl p-5 shadow-sm ring-1 ring-brand-100">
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
