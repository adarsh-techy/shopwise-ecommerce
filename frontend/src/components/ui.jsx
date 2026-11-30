import { useEffect } from 'react';

const palette = [
  ['#6366f1', '#8b5cf6'],
  ['#0ea5e9', '#6366f1'],
  ['#10b981', '#0ea5e9'],
  ['#f59e0b', '#ef4444'],
  ['#ec4899', '#8b5cf6'],
  ['#14b8a6', '#22c55e'],
];

// no product images in the API, so we draw a gradient tile from the name
export function ProductThumb({ name, size = 'md' }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = palette[h % palette.length];
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <div className={`thumb thumb-${size}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      <span>{initials}</span>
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
