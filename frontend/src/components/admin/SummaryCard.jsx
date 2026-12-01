import { cn } from '@/utils/cn';

export default function SummaryCard({ icon: Icon, label, value, tone }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}><Icon size={18} /></span>
      <div>
        <p className="m-0 text-xs font-semibold text-muted">{label}</p>
        <p className="m-0 text-xl font-bold text-ink tabular-nums">{value ?? '·'}</p>
      </div>
    </div>
  );
}
