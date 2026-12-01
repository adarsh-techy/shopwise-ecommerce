import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FiBell, FiCheck, FiCheckCircle, FiChevronRight, FiInbox, FiLayers, FiMail, FiShoppingBag, FiXCircle } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchRecentNotifications, markAllNotificationsRead, markNotificationRead } from '@/features/notifications/notificationsSlice';
import { api } from '@/api/client';
import { dateTime, errMsg, shortId, timeAgo } from '@/utils/format';
import { ErrorNote } from '@/components/ui/ui.jsx';
import ThumbStack from '@/components/ui/ThumbStack.jsx';
import { notificationLink } from '@/components/admin/NotificationBell.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { cn } from '@/utils/cn';
import { TH } from '@/styles/classes';

const PAGE_SIZE = 20;

const VIEWS = [
  { key: 'all', label: 'All', icon: FiLayers, query: {}, count: 'all', card: 'border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50/80', on: 'border-indigo-300 bg-indigo-50 ring-indigo-200', ico: 'bg-indigo-100 text-indigo-600', num: 'text-indigo-700' },
  { key: 'unread', label: 'Unread', icon: FiMail, query: { unread: true }, count: 'unread', card: 'border-amber-100 bg-amber-50/40 hover:bg-amber-50/80', on: 'border-amber-300 bg-amber-50 ring-amber-200', ico: 'bg-amber-100 text-amber-600', num: 'text-amber-700' },
  { key: 'placed', label: 'New orders', icon: FiShoppingBag, query: { type: 'order_placed' }, count: 'order_placed', card: 'border-emerald-100 bg-emerald-50/40 hover:bg-emerald-50/80', on: 'border-emerald-300 bg-emerald-50 ring-emerald-200', ico: 'bg-emerald-100 text-emerald-600', num: 'text-emerald-700' },
  { key: 'cancelled', label: 'Cancellations', icon: FiXCircle, query: { type: 'order_cancelled' }, count: 'order_cancelled', card: 'border-rose-100 bg-rose-50/40 hover:bg-rose-50/80', on: 'border-rose-300 bg-rose-50 ring-rose-200', ico: 'bg-rose-100 text-rose-600', num: 'text-rose-700' },
];

const TYPE_BADGE = {
  order_placed: ['New order', 'bg-emerald-50 text-emerald-700 ring-emerald-100'],
  order_cancelled: ['Cancelled', 'bg-rose-50 text-rose-700 ring-rose-100'],
};

export default function Notifications() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.key === params.get('view')) || VIEWS[0];
  const newest = useAppSelector((s) => s.notifications.recent[0]?._id);

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [counts, setCounts] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const sentinel = useRef(null);

  const fetchPage = useCallback(
    async (page) => {
      const req = ++latest.current;
      setError('');
      if (page === 1) setLoading(true);
      else setLoadingMore(true);
      try {
        const r = await api.get('/notifications', { page, limit: PAGE_SIZE, counts: page === 1 || undefined, ...view.query });
        if (req !== latest.current) return;
        setItems((prev) => {
          if (page === 1) return r.data;
          const seen = new Set(prev.map((n) => n._id));
          return [...prev, ...r.data.filter((n) => !seen.has(n._id))];
        });
        setMeta(r.meta);
        if (r.meta.counts) setCounts(r.meta.counts);
        setLoaded(true);
      } catch (e) {
        if (req === latest.current) setError(errMsg(e));
      } finally {
        if (req === latest.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [view]
  );

  useEffect(() => {
    fetchPage(1);
  }, [fetchPage]);

  const lastSeen = useRef(newest);
  useEffect(() => {
    if (lastSeen.current && newest && newest !== lastSeen.current) fetchPage(1);
    lastSeen.current = newest;
  }, [newest]);

  const hasMore = Boolean(meta && meta.page < meta.pages);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || loadingMore) return undefined;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && fetchPage(meta.page + 1), { rootMargin: '0px 0px 240px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [fetchPage, hasMore, loading, loadingMore, meta]);

  function markLocal(id) {
    setItems((list) => (view.key === 'unread' ? list.filter((n) => n._id !== id) : list.map((n) => (n._id === id ? { ...n, read: true } : n))));
    setCounts((c) => c && { ...c, unread: Math.max(0, c.unread - 1) });
    setMeta((m) => m && (view.key === 'unread' ? { ...m, total: Math.max(0, m.total - 1), unread: Math.max(0, m.unread - 1) } : { ...m, unread: Math.max(0, m.unread - 1) }));
  }

  async function open(n) {
    if (!n.read) {
      dispatch(markNotificationRead(n._id));
      markLocal(n._id);
    }
    navigate(notificationLink(n));
  }

  async function readOne(n) {
    try {
      await dispatch(markNotificationRead(n._id)).unwrap();
      markLocal(n._id);
      dispatch(fetchRecentNotifications());
    } catch (e) {
      toast.error(e);
    }
  }

  async function readAll() {
    try {
      await toast.promise(dispatch(markAllNotificationsRead()).unwrap(), {
        loading: 'Marking all as read…',
        success: 'All notifications marked as read',
        error: 'Could not mark them as read',
      });
      fetchPage(1);
    } catch {
    }
  }

  const unread = counts?.unread ?? meta?.unread ?? 0;

  return (
    <div className="grid gap-5">
      <header className="relative overflow-hidden rounded-2xl border border-indigo-100/70 bg-linear-to-br from-indigo-50/70 via-white to-violet-50/60 px-5 py-4 max-md:px-4">
        <span className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-violet-100/40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="relative grid size-10 place-items-center rounded-xl bg-white text-primary shadow-sm ring-1 ring-indigo-100" aria-hidden>
              <FiBell size={18} />
              {unread > 0 && <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-white bg-rose-500" />}
            </span>
            <div>
              <h2 className="text-[20px] max-md:text-[18px]">Notifications</h2>
              <p className="mt-0.5 mb-0 text-[12.5px] text-muted">
                {unread ? `${unread} unread · click one to open its order` : 'You are all caught up'}
              </p>
            </div>
          </div>
          <button className="btn btn-ghost h-9 bg-white text-[13px]" onClick={readAll} disabled={unread === 0}>
            <FiCheckCircle size={15} /> Mark all as read
          </button>
        </div>
      </header>

      <div className="grid grid-cols-4 gap-3 max-md:grid-cols-2">
        {VIEWS.map((v) => {
          const Icon = v.icon;
          const on = view.key === v.key;
          return (
            <button
              key={v.key}
              type="button"
              aria-pressed={on}
              onClick={() => setParams(v.key === 'all' ? {} : { view: v.key }, { replace: true })}
              className={cn('flex items-center gap-3 rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(15,23,42,0.06)]', v.card, on && cn('ring-2', v.on))}
            >
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', v.ico)}><Icon size={16} /></span>
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-semibold text-muted">{v.label}</span>
                {counts ? (
                  <strong className={cn('block text-[20px] leading-tight font-bold tabular-nums', v.num)}>{counts[v.count].toLocaleString('en-IN')}</strong>
                ) : (
                  <span className="sk mt-1 block h-6 w-10" />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/40 px-5 py-3">
          <h3 className="text-[14px]">{view.key === 'all' ? 'All notifications' : view.label}</h3>
          <span className="text-[12px] text-muted">
            {meta ? `Showing ${items.length.toLocaleString('en-IN')} of ${meta.total.toLocaleString('en-IN')}` : 'Loading…'}
          </span>
        </div>
        <div className={cn('h-0.5 overflow-hidden', loading && loaded && 'bg-indigo-50')} aria-hidden>
          {loading && loaded && <div className="sk h-full w-full rounded-none bg-indigo-200 after:via-indigo-400/70" />}
        </div>

        <ErrorNote error={error} />

        <div className="max-h-[calc(100vh-300px)] min-h-[260px] overflow-auto max-md:max-h-none">
          <table className={cn('table text-[13px] transition-opacity [&_td]:px-4 [&_td]:py-2.5', loading && loaded && 'opacity-50')}>
            <thead>
              <tr>
                <th className={cn(TH, 'w-14 text-center')}>No.</th>
                <th className={TH}>Notification</th>
                <th className={TH}>Products</th>
                <th className={TH}>Type</th>
                <th className={TH}>Order</th>
                <th className={TH}>Received</th>
                <th className={cn(TH, 'text-right')}>Action</th>
                <th className={cn(TH, 'w-8')} aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {!loaded
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan="8" className="py-3"><div className="sk h-10 w-full" /></td>
                    </tr>
                  ))
                : items.map((n, i) => {
                    const [typeLabel, typeTone] = TYPE_BADGE[n.type] || ['Other', 'bg-slate-50 text-slate-600 ring-slate-100'];
                    return (
                      <tr
                        key={n._id}
                        className={cn('clickable transition-colors hover:[&>td]:bg-indigo-50/50!', n.read ? 'even:bg-slate-50/50' : 'bg-indigo-50/30')}
                        onClick={() => open(n)}
                      >
                        <td data-label="No." className="text-center text-[12px] font-semibold text-slate-400 tabular-nums">{i + 1}</td>
                        <td data-label="Notification">
                          <div className="flex items-start gap-2 max-md:justify-end">
                            <span className="grid min-w-0 gap-0.5 max-md:text-right">
                              <span className={cn('flex min-w-0 items-center gap-2 text-ink max-md:justify-end', n.read ? 'font-medium' : 'font-bold')}>
                                {!n.read && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                                <span className="truncate">{n.title}</span>
                              </span>
                              <span className="line-clamp-2 text-[12px] text-muted">{n.message}</span>
                            </span>
                          </div>
                        </td>
                        <td data-label="Products">
                          {n.products?.items?.length ? (
                            <div className="flex items-center gap-2 max-md:justify-end">
                              <ThumbStack items={n.products.items} total={n.products.total} />
                              <span className="max-w-[140px] truncate text-[12px] text-muted" title={n.products.items.map((i) => i.name).join(', ')}>
                                {n.products.items[0].name}{n.products.total > 1 ? ` +${n.products.total - 1}` : ''}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td data-label="Type">
                          <span className={cn('inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1', typeTone)}>{typeLabel}</span>
                        </td>
                        <td data-label="Order">
                          {n.order ? (
                            <Link to={`/admin/orders/${n.order}`} onClick={(e) => e.stopPropagation()} className="font-semibold whitespace-nowrap">{shortId(n.order)}</Link>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td data-label="Received" className="whitespace-nowrap">
                          <span className="block text-ink">{timeAgo(n.createdAt)}</span>
                          <span className="block text-[11.5px] text-muted">{dateTime(n.createdAt)}</span>
                        </td>
                        <td data-label="Action" className="text-right max-md:flex-wrap max-md:justify-end max-md:before:mr-auto" onClick={(e) => e.stopPropagation()}>
                          {n.read ? (
                            <span className="inline-flex items-center gap-1 text-[12px] text-slate-400"><FiCheck size={13} /> Read</span>
                          ) : (
                            <button className="btn btn-soft btn-sm px-2.5 py-1 text-[12px] whitespace-nowrap" onClick={() => readOne(n)}>Mark read</button>
                          )}
                        </td>
                        <td data-label="" className="text-slate-300 max-md:hidden"><FiChevronRight size={18} /></td>
                      </tr>
                    );
                  })}
              {loaded && items.length === 0 && (
                <tr>
                  <td colSpan="8" className="py-14 text-center text-muted">
                    <FiInbox size={30} className="mx-auto mb-2 text-slate-300" />
                    <strong className="block text-ink">{view.key === 'unread' ? 'No unread notifications' : 'Nothing here yet'}</strong>
                    <span className="text-[13px]">New orders and cancellations will show up here.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {loaded && items.length > 0 && (
            <div ref={sentinel} className="flex items-center justify-center gap-2 py-4 text-[12px] text-muted">
              {loadingMore || hasMore ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-indigo-100 border-t-primary" aria-hidden />
                  Loading more…
                </>
              ) : (
                <span>That's all {meta?.total.toLocaleString('en-IN')} notifications</span>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
