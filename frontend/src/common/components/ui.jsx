import { useEffect, useState } from 'react';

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

export function ProductThumb({ name, category = '', size = 'md', image = '' }) {
  const [failed, setFailed] = useState(false);
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = palette[h % palette.length];
  if (image && !failed) {
    return (
      <div className={`thumb thumb-${size} has-image`}>
        <img src={image} alt={name} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      </div>
    );
  }
  return (
    <div className={`thumb thumb-${size}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      <span className="thumb-glow" />
      <svg viewBox="0 0 24 24" className="thumb-icon" aria-hidden="true">{icons[pickIcon(`${category} ${name}`)]}</svg>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="product-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card product-card skeleton-card">
          <div className="sk sk-media" />
          <div className="product-body">
            <div className="sk sk-line short" />
            <div className="sk sk-line" />
            <div className="sk sk-line mid" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Badge({ tone = 'gray', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

const statusTone = {
  pending: 'amber',
  confirmed: 'blue',
  processing: 'violet',
  shipped: 'cyan',
  delivered: 'green',
  cancelled: 'red',
};
export const StatusBadge = ({ status }) => <Badge tone={statusTone[status] || 'gray'}>{status}</Badge>;

export function Modal({ title, onClose, children, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <div className="pager">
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
  <div className="empty">
    <div className="empty-icon">◌</div>
    <h4>{title}</h4>
    {hint && <p>{hint}</p>}
    {children}
  </div>
);

export const ErrorNote = ({ error }) => (error ? <div className="alert">{error}</div> : null);

export const Spinner = () => <div className="page-loading">Loading...</div>;
