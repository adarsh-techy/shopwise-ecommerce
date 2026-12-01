import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FiCalendar,
  FiCheckCircle,
  FiChevronRight,
  FiClock,
  FiCreditCard,
  FiHome,
  FiInbox,
  FiLayers,
  FiPackage,
  FiSearch,
  FiShoppingBag,
  FiSliders,
  FiTruck,
  FiX,
  FiXCircle,
} from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchAllOrders, updateOrderStatus } from '@/features/orders/ordersSlice';
import { NEXT_STATUS, ORDER_STATUSES, PAYMENT_METHODS, ISO_DAY } from '@/constants';
import { api } from '@/api/client';
import { dateTime, money, shortId } from '@/utils/format';
import { ErrorNote, StatusBadge } from '@/components/ui/ui.jsx';
import ThumbStack from '@/components/ui/ThumbStack.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { cn } from '@/utils/cn';
import { FILTER_CONTROL, FILTER_LABEL, TH } from '@/styles/classes';

const PAGE_SIZE = 20;
const SORTS = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['total_desc', 'Highest total'],
  ['total_asc', 'Lowest total'],
];

const STATUS_CARDS = [
  { key: '', label: 'All orders', icon: FiLayers, card: 'border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50/80', on: 'border-indigo-300 bg-indigo-50 ring-indigo-200', ico: 'bg-indigo-100 text-indigo-600', num: 'text-indigo-700' },
  { key: 'pending', label: 'Pending', icon: FiClock, card: 'border-amber-100 bg-amber-50/40 hover:bg-amber-50/80', on: 'border-amber-300 bg-amber-50 ring-amber-200', ico: 'bg-amber-100 text-amber-600', num: 'text-amber-700' },
  { key: 'confirmed', label: 'Confirmed', icon: FiCheckCircle, card: 'border-blue-100 bg-blue-50/40 hover:bg-blue-50/80', on: 'border-blue-300 bg-blue-50 ring-blue-200', ico: 'bg-blue-100 text-blue-600', num: 'text-blue-700' },
  { key: 'processing', label: 'Processing', icon: FiPackage, card: 'border-violet-100 bg-violet-50/40 hover:bg-violet-50/80', on: 'border-violet-300 bg-violet-50 ring-violet-200', ico: 'bg-violet-100 text-violet-600', num: 'text-violet-700' },
  { key: 'shipped', label: 'Shipped', icon: FiTruck, card: 'border-cyan-100 bg-cyan-50/40 hover:bg-cyan-50/80', on: 'border-cyan-300 bg-cyan-50 ring-cyan-200', ico: 'bg-cyan-100 text-cyan-600', num: 'text-cyan-700' },
  { key: 'delivered', label: 'Delivered', icon: FiHome, card: 'border-emerald-100 bg-emerald-50/40 hover:bg-emerald-50/80', on: 'border-emerald-300 bg-emerald-50 ring-emerald-200', ico: 'bg-emerald-100 text-emerald-600', num: 'text-emerald-700' },
  { key: 'cancelled', label: 'Cancelled', icon: FiXCircle, card: 'border-rose-100 bg-rose-50/40 hover:bg-rose-50/80', on: 'border-rose-300 bg-rose-50 ring-rose-200', ico: 'bg-rose-100 text-rose-600', num: 'text-rose-700' },
];

const RIGHT = 'text-right max-md:flex-wrap max-md:justify-end max-md:before:mr-auto';

export function useMoveOrder() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  return useCallback(
    async (id, to) => {
      if (to === 'cancelled' && !window.confirm('Cancel this order? Its items go back into stock and this cannot be undone.')) return null;
      try {
        return await toast.promise(dispatch(updateOrderStatus({ id, status: to })).unwrap(), {
          loading: 'Updating order…',
          success: to === 'cancelled' ? 'Order cancelled, items are back in stock' : `Order marked as ${to}`,
          error: 'Could not update the order',
        });
      } catch {
        return null;
      }
    },
    [dispatch, toast]
  );
}

export function MoveButtons({ order, onMove, size = 'sm' }) {
  const next = NEXT_STATUS[order.status];
  if (next.length === 0) return <span className="text-[12.5px] text-muted">Final</span>;
  return next.map((s) => (
    <button
      key={s}
      className={cn('btn capitalize', size === 'sm' && 'btn-sm px-2.5 py-1 text-[12px]', s === 'cancelled' ? 'btn-ghost btn-danger' : 'btn-soft')}
      onClick={(e) => {
        e.stopPropagation();
        onMove(order._id, s);
      }}
    >
      {s}
    </button>
  ));
}

function readFilters(params) {
  const pick = (k, ok) => (ok(params.get(k) || '') ? params.get(k) : '');
  return {
    status: pick('status', (v) => ORDER_STATUSES.includes(v)),
    search: (params.get('search') || '').slice(0, 100),
    from: pick('from', (v) => ISO_DAY.test(v)),
    to: pick('to', (v) => ISO_DAY.test(v)),
    payment: pick('payment', (v) => PAYMENT_METHODS.some((m) => m.value === v)),
    sort: pick('sort', (v) => SORTS.some(([k]) => k === v)),
  };
}

function StatusCards({ summary, active, onPick }) {
  return (
    <div className="grid grid-cols-7 gap-3 max-xl:grid-cols-4 max-sm:grid-cols-2">
      {STATUS_CARDS.map((c) => {
        const stat = c.key ? summary?.statuses[c.key] : summary?.all;
        const Icon = c.icon;
        const on = active === c.key;
        return (
          <button
            key={c.key || 'all'}
            type="button"
            onClick={() => onPick(c.key)}
            aria-pressed={on}
            className={cn(
              'group flex min-w-0 flex-col gap-2 rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(15,23,42,0.06)]',
              c.card,
              on && cn('ring-2', c.on)
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className={cn('grid size-7 place-items-center rounded-lg', c.ico)}><Icon size={14} /></span>
              {on && <span className={cn('size-2 rounded-full bg-current', c.num)} aria-hidden />}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[12px] font-semibold text-muted">{c.label}</span>
              {summary ? (
                <strong className={cn('block text-[20px] leading-tight font-bold tabular-nums', c.num)}>{stat.count.toLocaleString('en-IN')}</strong>
              ) : (
                <span className="sk mt-1 block h-6 w-12" />
              )}
              <span className="block truncate text-[11px] text-slate-400 tabular-nums">{summary ? money(stat.total) : ' '}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function FilterBar({ filters, setFilters, activeCount }) {
  const [term, setTerm] = useState(filters.search);
  const [from, setFrom] = useState(filters.from);
  const [to, setTo] = useState(filters.to);
  const today = new Date().toLocaleDateString('en-CA');
  const dateError = from && to && from > to ? 'Start date is after end date' : '';

  useEffect(() => setTerm(filters.search), [filters.search]);
  useEffect(() => {
    setFrom(filters.from);
    setTo(filters.to);
  }, [filters.from, filters.to]);

  useEffect(() => {
    if (term.trim() === filters.search) return undefined;
    const t = setTimeout(() => setFilters({ search: term.trim() }), 350);
    return () => clearTimeout(t);
  }, [term, filters.search, setFilters]);

  function changeDate(which, value) {
    const next = { from, to, [which]: value };
    setFrom(next.from);
    setTo(next.to);
    const ok = (v) => !v || ISO_DAY.test(v);
    if (ok(next.from) && ok(next.to) && !(next.from && next.to && next.from > next.to)) setFilters({ from: next.from, to: next.to });
  }

  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white/70 p-4 max-md:p-3.5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[240px] flex-[2_1_260px]">
          <span className={FILTER_LABEL}>Search</span>
          <span className="relative block">
            <FiSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Order id, customer, email or product"
              className={cn(FILTER_CONTROL, 'pl-9')}
            />
          </span>
        </label>

        <div className="flex-[2_1_300px]">
          <span className={FILTER_LABEL}>Order date</span>
          <div className={cn('flex items-center gap-1.5 rounded-[10px] border bg-white px-2', dateError ? 'border-red-300' : 'border-slate-200')}>
            <FiCalendar size={15} className="shrink-0 text-slate-400" />
            <input type="date" aria-label="From date" value={from} max={to || today} onChange={(e) => changeDate('from', e.target.value)} className="h-9 min-w-0 flex-1 border-0 bg-transparent px-1 py-0 text-[13px] focus:ring-0" />
            <span className="text-slate-300">–</span>
            <input type="date" aria-label="To date" value={to} min={from || undefined} max={today} onChange={(e) => changeDate('to', e.target.value)} className="h-9 min-w-0 flex-1 border-0 bg-transparent px-1 py-0 text-[13px] focus:ring-0" />
            {(from || to) && (
              <button type="button" className="icon-btn p-1" aria-label="Clear dates" onClick={() => {
                  setFrom('');
                  setTo('');
                  setFilters({ from: '', to: '' });
                }}>
                <FiX size={14} />
              </button>
            )}
          </div>
        </div>

        <label className="flex-[1_1_160px]">
          <span className={FILTER_LABEL}>Payment</span>
          <span className="relative block">
            <FiCreditCard size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <select value={filters.payment} onChange={(e) => setFilters({ payment: e.target.value })} className={cn(FILTER_CONTROL, 'pl-9')}>
              <option value="">All methods</option>
              {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </span>
        </label>

        <label className="flex-[1_1_160px]">
          <span className={FILTER_LABEL}>Sort by</span>
          <span className="relative block">
            <FiSliders size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <select value={filters.sort || 'newest'} onChange={(e) => setFilters({ sort: e.target.value === 'newest' ? '' : e.target.value })} className={cn(FILTER_CONTROL, 'pl-9')}>
              {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </span>
        </label>

        <button
          type="button"
          className="btn btn-ghost h-9 bg-white text-[13px]"
          disabled={activeCount === 0}
          onClick={() => {
            setTerm('');
            setFrom('');
            setTo('');
            setFilters(null);
          }}
        >
          <FiX size={15} /> Clear{activeCount > 0 && ` (${activeCount})`}
        </button>
      </div>
      {dateError && <p className="mt-2 mb-0 text-xs text-danger">{dateError}</p>}
    </section>
  );
}

export default function Orders() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { items, meta, loaded, loading, loadingMore, error } = useAppSelector((s) => s.orders.all);
  const filters = useMemo(() => readFilters(params), [params]);
  const [summary, setSummary] = useState(null);
  const move = useMoveOrder();
  const sentinel = useRef(null);

  const key = JSON.stringify(filters);
  const query = useMemo(() => JSON.parse(key), [key]);
  const { status, ...shared } = query;
  const summaryKey = JSON.stringify(shared);
  const activeCount = ['search', 'from', 'payment', 'sort'].filter((k) => query[k] || (k === 'from' && query.to)).length;

  useEffect(() => {
    const legacy = params.get('open');
    if (legacy) navigate(`/admin/orders/${legacy}`, { replace: true });
  }, [params, navigate]);

  const setFilters = useCallback(
    (patch) =>
      setParams(
        (prev) => {
          if (!patch) return prev.get('status') ? { status: prev.get('status') } : {};
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );

  useEffect(() => {
    dispatch(fetchAllOrders({ ...query, page: 1, limit: PAGE_SIZE }));
  }, [dispatch, query]);

  const summaryReq = useRef(0);
  const loadSummary = useCallback(() => {
    const req = ++summaryReq.current;
    api
      .get('/orders/summary', JSON.parse(summaryKey))
      .then((r) => req === summaryReq.current && setSummary(r.data))
      .catch(() => req === summaryReq.current && setSummary(null));
  }, [summaryKey]);
  useEffect(loadSummary, [loadSummary]);

  const hasMore = Boolean(meta && meta.page < meta.pages);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loadingMore || !loaded) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && dispatch(fetchAllOrders({ ...query, page: meta.page + 1, limit: PAGE_SIZE, append: true })),
      { rootMargin: '0px 0px 240px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [dispatch, hasMore, loadingMore, loaded, meta, query]);

  async function onMove(id, to) {
    if (await move(id, to)) loadSummary();
  }

  const statusLabel = STATUS_CARDS.find((c) => c.key === status)?.label || 'All orders';

  return (
    <div className="grid gap-5">
      <header className="relative overflow-hidden rounded-2xl border border-indigo-100/70 bg-linear-to-br from-indigo-50/70 via-white to-violet-50/60 px-5 py-4 max-md:px-4">
        <span className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-violet-100/40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-10 place-items-center rounded-xl bg-white text-primary shadow-sm ring-1 ring-indigo-100" aria-hidden>
              <FiShoppingBag size={18} />
            </span>
            <div>
              <h2 className="text-[20px] max-md:text-[18px]">Orders</h2>
              <p className="mt-0.5 mb-0 text-[12.5px] text-muted">Track, filter and move every order. Click a row to open it.</p>
            </div>
          </div>
          {summary && (
            <div className="rounded-xl bg-white/80 px-4 py-2 text-right shadow-sm ring-1 ring-indigo-100">
              <span className="block text-[10.5px] font-semibold tracking-[0.05em] text-muted uppercase">Order value</span>
              <strong className="text-base text-ink tabular-nums">{money(summary.all.total)}</strong>
            </div>
          )}
        </div>
      </header>

      <StatusCards summary={summary} active={status} onPick={(s) => setFilters({ status: s })} />

      <FilterBar filters={filters} setFilters={setFilters} activeCount={activeCount} />

      <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/40 px-5 py-3">
          <h3 className="text-[14px]">{statusLabel}</h3>
          <span className="text-[12px] text-muted">
            {meta ? `Showing ${items.length.toLocaleString('en-IN')} of ${meta.total.toLocaleString('en-IN')}` : 'Loading…'}
          </span>
        </div>

        <div className={cn('h-0.5 overflow-hidden bg-transparent', loading && loaded && 'bg-indigo-50')} aria-hidden>
          {loading && loaded && <div className="sk h-full w-full rounded-none bg-indigo-200 after:via-indigo-400/70" />}
        </div>

        <ErrorNote error={error} />

        <div className="max-h-[calc(100vh-240px)] min-h-[260px] overflow-auto max-md:max-h-none">
          <table className={cn('table text-[13px] transition-opacity [&_td]:px-4 [&_td]:py-2.5', loading && loaded && 'opacity-50')}>
            <thead>
              <tr>
                <th className={cn(TH, 'w-14 text-center')}>No.</th>
                <th className={TH}>Order</th>
                <th className={TH}>Customer</th>
                <th className={TH}>Items</th>
                <th className={TH}>Payment</th>
                <th className={cn(TH, 'text-right')}>Total</th>
                <th className={TH}>Status</th>
                <th className={cn(TH, 'text-right')}>Move to</th>
                <th className={cn(TH, 'w-8')} aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {!loaded
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan="9" className="py-3"><div className="sk h-9 w-full" /></td>
                    </tr>
                  ))
                : items.map((o, i) => (
                    <tr key={o._id} className="clickable transition-colors even:bg-slate-50/50 hover:[&>td]:bg-indigo-50/50!" onClick={() => navigate(`/admin/orders/${o._id}`, { state: { order: o } })}>
                      <td data-label="No." className="text-center text-[12px] font-semibold text-slate-400 tabular-nums">{i + 1}</td>
                      <td data-label="Order">
                        <strong className="text-ink">{shortId(o._id)}</strong>
                        <div className="text-[11.5px] text-muted">{dateTime(o.createdAt)}</div>
                      </td>
                      <td data-label="Customer">
                        <div className="flex items-center gap-2.5 max-md:justify-end">
                          <span className="avatar size-7 text-[12px]">{(o.user?.name || '?')[0].toUpperCase()}</span>
                          <div className="min-w-0 max-w-[220px]">
                            <div className="truncate font-medium text-ink">{o.user?.name || 'Deleted user'}</div>
                            <div className="truncate text-[11.5px] text-muted">{o.user?.email}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Items">
                        <div className="flex items-center gap-2 max-md:justify-end">
                          <ThumbStack items={o.items} />
                          <span className="text-[12px] whitespace-nowrap text-muted tabular-nums">{o.items.reduce((n, it) => n + it.quantity, 0)} pcs</span>
                        </div>
                      </td>
                      <td data-label="Payment" className="text-[12px] whitespace-nowrap text-muted uppercase">{o.paymentMethod}</td>
                      <td data-label="Total" className={cn(RIGHT, 'font-semibold text-ink tabular-nums')}>{money(o.totalAmount)}</td>
                      <td data-label="Status"><StatusBadge status={o.status} className="px-2 text-[11px]" /></td>
                      <td data-label="Move to" className={cn(RIGHT, 'whitespace-nowrap [&>.btn+.btn]:ml-1.5')} onClick={(e) => e.stopPropagation()}>
                        <MoveButtons order={o} onMove={onMove} />
                      </td>
                      <td data-label="" className="text-slate-300 max-md:hidden"><FiChevronRight size={18} /></td>
                    </tr>
                  ))}
              {loaded && items.length === 0 && (
                <tr>
                  <td colSpan="9" className="py-14 text-center text-muted">
                    <FiInbox size={30} className="mx-auto mb-2 text-slate-300" />
                    <strong className="block text-ink">No orders match</strong>
                    <span className="text-[13px]">Try another status, date or search.</span>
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
                  Loading more orders…
                </>
              ) : (
                <span>That's all {meta?.total.toLocaleString('en-IN')} orders</span>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
