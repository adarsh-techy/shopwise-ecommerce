import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { markAllNotificationsRead, markNotificationRead } from '../../features/notifications/notificationsSlice';
import { FiBell, FiShoppingBag, FiX } from 'react-icons/fi';
import { timeAgo } from '../utils/format';
import { cn } from '../utils/cn';

export const notificationLink = (n) => (n.order ? `/admin/orders/${n.order}` : '/admin/notifications');

const ICON_TONE = {
  order_cancelled: 'bg-red-100 text-danger',
};

export function NotificationIcon({ type }) {
  return (
    <span className={cn('grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-green-100 text-success', ICON_TONE[type])} aria-hidden="true">
      {type === 'order_cancelled' ? <FiX size={16} /> : <FiShoppingBag size={16} />}
    </span>
  );
}

export default function NotificationBell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { recent, unread } = useAppSelector((s) => s.notifications);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  function go(n) {
    if (!n.read) dispatch(markNotificationRead(n._id));
    setOpen(false);
    navigate(notificationLink(n));
  }

  return (
    <div className="relative" ref={ref}>
      <button className={cn('relative grid size-10 place-items-center rounded-xl border-0 bg-transparent text-ink transition-colors duration-[120ms] hover:bg-primary-soft hover:text-primary', open && 'bg-primary-soft text-primary')} onClick={() => setOpen(!open)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}>
        <FiBell size={20} aria-hidden />
        {unread > 0 && <b className="absolute top-0.5 right-0.5 grid h-[19px] min-w-[19px] animate-bell-pop place-items-center rounded-full border-2 border-white bg-red-500 px-[5px] text-[10.5px] font-extrabold text-white">{unread > 99 ? '99+' : unread}</b>}
      </button>

      {open && (
        <div className="absolute top-[calc(100%+10px)] right-0 z-60 w-[380px] max-w-[calc(100vw-24px)] animate-pop-in overflow-hidden rounded-2xl border border-line bg-white shadow-[0_20px_50px_rgba(15,23,42,0.18)] [animation-duration:0.15s] max-sm:fixed max-sm:top-16 max-sm:right-3 max-sm:left-3 max-sm:w-auto max-sm:max-w-none" role="dialog" aria-label="Notifications">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <strong className="text-[15px] text-ink">Notifications</strong>
            {unread > 0 && <button className="border-0 bg-transparent text-[13px] font-semibold text-primary" onClick={() => dispatch(markAllNotificationsRead())}>Mark all as read</button>}
          </div>
          <div className="max-h-[400px] overflow-y-auto">
            {recent.length === 0 ? (
              <p className="m-0 px-5 py-8 text-center text-sm text-muted">No notifications yet. New orders will show up here.</p>
            ) : (
              recent.map((n) => (
                <button key={n._id} className={cn('flex w-full items-start gap-3 border-0 bg-transparent px-4 py-3 text-left transition-colors duration-[120ms] hover:bg-slate-50', !n.read && 'bg-[#f5f7ff] hover:bg-primary-soft')} onClick={() => go(n)}>
                  <NotificationIcon type={n.type} />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <strong className={cn('text-sm text-ink', n.read && 'font-semibold')}>{n.title}</strong>
                    <small className="text-[13px] wrap-anywhere text-body">{n.message}</small>
                    <time className="text-xs text-muted">{timeAgo(n.createdAt)}</time>
                  </span>
                  {!n.read && <i className="mt-1.5 size-[9px] shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                </button>
              ))
            )}
          </div>
          <Link to="/admin/notifications" className="block border-t border-line p-3 text-center text-sm font-semibold hover:bg-primary-soft hover:no-underline" onClick={() => setOpen(false)}>View all notifications</Link>
        </div>
      )}
    </div>
  );
}
