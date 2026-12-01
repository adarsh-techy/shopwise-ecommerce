export default function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon size={18} /></span>
      <div className="min-w-0">
        <p className="m-0 text-xs font-semibold text-muted">{label}</p>
        <p className="m-0 truncate text-[17px] font-bold text-ink tabular-nums">{value}</p>
        {hint && <p className="m-0 truncate text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}
