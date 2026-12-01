import { FiX } from 'react-icons/fi';
import { useEffect, useState } from 'react';
import { cn } from '../utils/cn';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };
const icons = {
  phone: (
    <g {...S}><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></g>
  ),
  laptop: (
    <g {...S}><rect x="4.5" y="5" width="15" height="10" rx="1.5" /><path d="M2.5 19h19l-1.6-4H4.1z" /></g>
  ),
  desktop: (
    <g {...S}><rect x="3" y="4" width="18" height="12" rx="1.8" /><path d="M9 20h6M12 16v4" /></g>
  ),
  home: (
    <g {...S}><path d="M5 9h14l-1 11H6z" /><path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2" /></g>
  ),
  book: (
    <g {...S}><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" /><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" /></g>
  ),
  box: (
    <g {...S}><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></g>
  ),
};

function pickIcon(text) {
  const t = text.toLowerCase();
  if (/(phone|galaxy|iphone|oneplus|mobile|nord|pixel)/.test(t)) return 'phone';
  if (/(laptop|macbook|thinkbook|notebook)/.test(t)) return 'laptop';
  if (/(desktop|computer|\bpc\b)/.test(t)) return 'desktop';
  if (/(book|code|design|novel)/.test(t)) return 'book';
  if (/(kitchen|appliance|fryer|mixer|grinder|home)/.test(t)) return 'home';
  return 'box';
}

const palette = [
  ['#6366f1', '#8b5cf6'],
  ['#0ea5e9', '#6366f1'],
  ['#10b981', '#0ea5e9'],
  ['#f59e0b', '#ef4444'],
  ['#ec4899', '#8b5cf6'],
  ['#14b8a6', '#22c55e'],
];

const THUMB = {
  xs: 'size-[38px] shrink-0 rounded-[10px] text-[13px]',
  sm: 'size-16 shrink-0 text-xl',
  md: 'aspect-[5/4] rounded-none text-[34px] max-xs:text-[26px]',
  lg: 'aspect-square w-full rounded-2xl text-[80px] max-md:aspect-[16/10] max-md:max-w-[360px]',
};
const THUMB_ICON = { xs: 'size-[52%]', sm: 'size-[52%]', md: 'size-[38%]', lg: 'size-[34%]' };

export const PRODUCT_GRID = 'grid grid-cols-3 gap-[18px] max-lg:grid-cols-2 max-xs:gap-3';

export function ProductThumb({ name, category = '', size = 'md', image = '', className = '', iconClassName = '' }) {
  const [failed, setFailed] = useState(false);
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = palette[h % palette.length];
  const base = cn(
    'relative grid place-items-center overflow-hidden rounded-xl font-extrabold tracking-[0.04em] text-white/95',
    THUMB[size],
    image && !failed && size === 'md' && 'aspect-square',
    image && !failed && 'bg-slate-100',
    className
  );
  if (image && !failed) {
    return (
      <div className={base}>
        <img className="block size-full object-cover" src={image} alt={name} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      </div>
    );
  }
  return (
    <div className={base} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      <span className="absolute -top-1/4 -right-[15%] size-[70%] rounded-full bg-white/15" />
      <svg
        viewBox="0 0 24 24"
        className={cn('relative text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.18)] transition-transform duration-200 group-hover:scale-106', THUMB_ICON[size], iconClassName)}
        aria-hidden="true"
      >
        {icons[pickIcon(`${category} ${name}`)]}
      </svg>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className={PRODUCT_GRID}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card pointer-events-none flex flex-col overflow-hidden rounded-2xl">
          <div className="sk aspect-[5/4] rounded-none" />
          <div className="flex flex-1 flex-col gap-1.5 p-4 max-xs:p-3">
            <div className="sk h-3.5 w-2/5" />
            <div className="sk h-3.5 w-full" />
            <div className="sk mt-1.5 h-5 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

const BADGE = {
  gray: 'bg-slate-100 text-slate-600',
  green: 'bg-green-100 text-green-700',
  red: 'bg-red-100 text-red-700',
  amber: 'bg-amber-100 text-amber-700',
  blue: 'bg-blue-100 text-blue-700',
  violet: 'bg-violet-100 text-violet-700',
  cyan: 'bg-cyan-100 text-cyan-700',
};

export function Badge({ tone = 'gray', className = '', children }) {
  return <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', BADGE[tone] || BADGE.gray, className)}>{children}</span>;
}

const statusTone = {
  pending: 'amber',
  confirmed: 'blue',
  processing: 'violet',
  shipped: 'cyan',
  delivered: 'green',
  cancelled: 'red',
};
export const StatusBadge = ({ status, className }) => <Badge tone={statusTone[status] || 'gray'} className={className}>{status}</Badge>;

const MODAL_SIZE = { md: 'max-w-[560px]', lg: 'max-w-[980px]' };

export function Modal({ title, subtitle, onClose, children, footer, size = 'md' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-5 max-md:items-end max-md:p-0" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={cn('flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_25px_60px_rgba(0,0,0,0.3)] max-md:max-h-[94vh] max-md:max-w-none max-md:rounded-b-none', MODAL_SIZE[size])}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 py-4 max-md:px-4">
          <div className="min-w-0">
            <h3 className="truncate">{title}</h3>
            {subtitle && <p className="mt-0.5 mb-0 text-[13px] text-muted">{subtitle}</p>}
          </div>
          <button className="icon-btn shrink-0" onClick={onClose} aria-label="Close">
            <FiX size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-5 pb-2 max-md:px-4">{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line bg-slate-50 px-6 py-3.5 max-md:px-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-4 pt-[22px] pb-1.5 text-sm text-muted max-md:gap-2.5">
      <button className="btn btn-ghost" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        Previous
      </button>
      <span>
        Page {meta.page} of {meta.pages}
      </span>
      <button className="btn btn-ghost" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>
        Next
      </button>
    </div>
  );
}

export const Empty = ({ title, hint, children }) => (
  <div className="px-5 py-[60px] text-center text-muted">
    <div className="text-[40px] text-slate-300">◌</div>
    <h4 className="my-1.5 text-lg">{title}</h4>
    {hint && <p className="mt-0 mb-4">{hint}</p>}
    {children}
  </div>
);

export const ErrorNote = ({ error }) => (error ? <div className="alert">{error}</div> : null);

export const Spinner = () => <div className="p-[60px] text-center text-muted">Loading...</div>;
