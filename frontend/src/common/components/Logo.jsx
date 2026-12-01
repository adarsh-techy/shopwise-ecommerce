import { Link } from 'react-router-dom';
import { cn } from '../utils/cn';

export function LogoMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#logo-g)" />
      <path d="M19 25h26l-2.6 20a4 4 0 0 1-4 3.4H25.6a4 4 0 0 1-4-3.4z" fill="#fff" />
      <path d="M25.5 25v-3a6.5 6.5 0 0 1 13 0v3" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M26.5 37l4.2 4.2 7-8" fill="none" stroke="#6366f1" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ light = false, to = '/', size = 34, className = '' }) {
  const inner = (
    <>
      <LogoMark size={size} />
      <span className="font-extrabold tracking-[-0.03em]">Shop<em className={cn('not-italic', light ? 'text-indigo-300' : 'text-primary')}>wise</em></span>
    </>
  );
  const cls = cn('flex shrink-0 items-center gap-2.5 text-[19px] font-extrabold tracking-[-0.02em] hover:no-underline max-xs:text-[17px] [&>svg]:shrink-0', light ? 'text-white' : 'text-ink', className);
  return to ? <Link to={to} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
}
