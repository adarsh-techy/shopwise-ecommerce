import { useEffect, useState } from 'react';
import { FiCalendar, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { cn } from '../utils/cn';

const pad = (n) => String(n).padStart(2, '0');
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const shift = (d, days) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const NAV_BTN = 'pointer-events-auto grid size-7 place-items-center rounded-lg border-0 bg-transparent text-[18px] text-ink hover:bg-slate-100 disabled:cursor-default disabled:opacity-30';

export function defaultRange(now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return { from: toKey(shift(today, -29)), to: toKey(today) };
}

export function formatRange(from, to) {
  const a = fromKey(from);
  const b = fromKey(to);
  const full = { day: 'numeric', month: 'short', year: 'numeric' };
  if (from === to) return a.toLocaleDateString('en-IN', full);
  const sameYear = a.getFullYear() === b.getFullYear();
  return `${a.toLocaleDateString('en-IN', sameYear ? { day: 'numeric', month: 'short' } : full)} – ${b.toLocaleDateString('en-IN', full)}`;
}

function Month({ year, month, lo, hi, today, onPick }) {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(year, month, i + 1))];

  return (
    <div>
      <div className="mb-1.5 h-7 text-center text-[13px] leading-7 font-bold text-ink">{first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {WEEKDAYS.map((w) => <span key={w} className="grid h-[26px] place-items-center text-[11px] font-semibold text-slate-400">{w}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`x${i}`} />;
          const k = toKey(d);
          const future = k > today;
          const edge = k === lo || k === hi;
          const inside = lo && hi && k > lo && k < hi;
          return (
            <button
              key={k}
              type="button"
              disabled={future}
              className={cn(
                'h-8 rounded-lg border-0 bg-transparent text-[12.5px] text-ink tabular-nums enabled:hover:bg-slate-100 disabled:cursor-default disabled:text-slate-300',
                k === today && 'font-extrabold text-primary',
                inside && 'rounded-none bg-indigo-100',
                edge && 'bg-primary font-bold text-white',
                k === lo && k !== hi && 'rounded-[8px_0_0_8px]',
                k === hi && k !== lo && 'rounded-[0_8px_8px_0]'
              )}
              onClick={() => onPick(k)}
              aria-label={d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
              aria-pressed={edge}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const DATE_INPUT = 'min-w-0 rounded-lg px-2 py-1.5 text-[13px]';

export default function RangeCalendar({ from, to, onChange, className = '' }) {
  const [view, setView] = useState(() => {
    const d = fromKey(to);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [rangeFrom, setRangeFrom] = useState(from);
  const [rangeTo, setRangeTo] = useState(to);
  const today = toKey(new Date());
  const fallback = defaultRange();
  const isDefault = from === fallback.from && to === fallback.to;
  const rangeError = rangeFrom && rangeTo && rangeFrom > rangeTo ? 'The start date must be on or before the end date' : '';

  useEffect(() => {
    setRangeFrom(from);
    setRangeTo(to);
    const d = fromKey(to);
    setView(new Date(d.getFullYear(), d.getMonth(), 1));
  }, [from, to]);

  function setRangeEnd(which, value) {
    const next = { from: rangeFrom, to: rangeTo, [which]: value };
    setRangeFrom(next.from);
    setRangeTo(next.to);
    if (ISO_DAY.test(next.from) && ISO_DAY.test(next.to) && next.from <= next.to && next.to <= today) onChange(next);
  }

  const next = new Date(view.getFullYear(), view.getMonth() + 1, 1);
  const canNext = toKey(next) <= today;

  return (
    <section className={cn('card min-w-0 px-4 py-3.5 shadow-none', className)} aria-label="Filter by date">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="grid gap-0.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-muted"><FiCalendar size={14} aria-hidden /> Showing</span>
          <strong className="text-sm text-ink">{formatRange(from, to)}</strong>
        </div>
        {!isDefault && (
          <button type="button" className="border-0 bg-transparent p-0 text-xs font-semibold text-primary hover:underline" onClick={() => onChange(fallback)}>
            Reset
          </button>
        )}
      </div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between">
          <button type="button" className={NAV_BTN} onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))} aria-label="Previous month"><FiChevronLeft size={16} aria-hidden /></button>
          <button type="button" className={NAV_BTN} onClick={() => setView(next)} disabled={!canNext} aria-label="Next month"><FiChevronRight size={16} aria-hidden /></button>
        </div>
        <Month year={view.getFullYear()} month={view.getMonth()} lo={from} hi={to} today={today} onPick={(k) => onChange({ from: k, to: k })} />
      </div>
      <p className="mt-2 mb-0 text-xs text-muted">Click a day to see only that day.</p>

      <div className="mt-3 border-t border-line pt-3">
        <span className="mb-2 block text-xs font-semibold text-muted">Date range</span>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-[11px] font-semibold text-muted">
            From
            <input type="date" className={DATE_INPUT} value={rangeFrom} max={today} onChange={(e) => setRangeEnd('from', e.target.value)} />
          </label>
          <label className="grid gap-1 text-[11px] font-semibold text-muted">
            To
            <input type="date" className={DATE_INPUT} value={rangeTo} max={today} onChange={(e) => setRangeEnd('to', e.target.value)} />
          </label>
        </div>
        {rangeError && <p className="mt-1.5 mb-0 text-xs text-danger">{rangeError}</p>}
      </div>
    </section>
  );
}
