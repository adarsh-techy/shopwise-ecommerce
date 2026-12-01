import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiActivity,
  FiAlertTriangle,
  FiCalendar,
  FiChevronRight,
  FiFolder,
  FiInbox,
  FiLayers,
  FiLogIn,
  FiPackage,
  FiSearch,
  FiShoppingBag,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { api } from '../common/api/client';
import { dateTime, errMsg, money, timeAgo } from '../common/utils/format';
import { ErrorNote, Modal } from '../common/components/ui.jsx';
import { flattenTree } from '../common/components/CategoryTree.jsx';
import { cn } from '../common/utils/cn';

const PAGE_SIZE = 25;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const TH = 'sticky top-0 z-10 border-y-0 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500 shadow-[inset_0_-1px_0_#e2e8f0]';
const CONTROL = 'h-9 rounded-[10px] border-slate-200 bg-white py-0 text-[13px]';
const LABEL = 'mb-1 block text-[10.5px] font-semibold tracking-[0.05em] text-muted uppercase';

const AREAS = [
  { key: '', label: 'All activity', icon: FiLayers, count: 'all', card: 'border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50/80', on: 'border-indigo-300 bg-indigo-50 ring-indigo-200', ico: 'bg-indigo-100 text-indigo-600', num: 'text-indigo-700' },
  { key: 'product', label: 'Products', icon: FiPackage, count: 'product', card: 'border-sky-100 bg-sky-50/40 hover:bg-sky-50/80', on: 'border-sky-300 bg-sky-50 ring-sky-200', ico: 'bg-sky-100 text-sky-600', num: 'text-sky-700' },
  { key: 'category', label: 'Categories', icon: FiFolder, count: 'category', card: 'border-violet-100 bg-violet-50/40 hover:bg-violet-50/80', on: 'border-violet-300 bg-violet-50 ring-violet-200', ico: 'bg-violet-100 text-violet-600', num: 'text-violet-700' },
  { key: 'order', label: 'Orders', icon: FiShoppingBag, count: 'order', card: 'border-amber-100 bg-amber-50/40 hover:bg-amber-50/80', on: 'border-amber-300 bg-amber-50 ring-amber-200', ico: 'bg-amber-100 text-amber-600', num: 'text-amber-700' },
  { key: 'user', label: 'Users', icon: FiUsers, count: 'user', card: 'border-emerald-100 bg-emerald-50/40 hover:bg-emerald-50/80', on: 'border-emerald-300 bg-emerald-50 ring-emerald-200', ico: 'bg-emerald-100 text-emerald-600', num: 'text-emerald-700' },
  { key: 'auth', label: 'Sign-ins', icon: FiLogIn, count: 'auth', card: 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70', on: 'border-slate-400 bg-slate-100 ring-slate-200', ico: 'bg-slate-200 text-slate-600', num: 'text-slate-700' },
  { key: 'failures', label: 'Failures', icon: FiAlertTriangle, count: 'failures', card: 'border-rose-100 bg-rose-50/40 hover:bg-rose-50/80', on: 'border-rose-300 bg-rose-50 ring-rose-200', ico: 'bg-rose-100 text-rose-600', num: 'text-rose-700' },
];

const ACTIONS = {
  'product.create': 'Created product',
  'product.update': 'Edited product',
  'product.delete': 'Deleted product',
  'category.create': 'Created category',
  'category.update': 'Edited category',
  'category.delete': 'Deleted category',
  'user.create': 'Added user',
  'user.activate': 'Activated user',
  'user.deactivate': 'Deactivated user',
  'user.role': 'Changed role',
  'order.status': 'Changed order status',
  'order.cancel': 'Order cancelled by customer',
  'order.paid': 'Order paid online',
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed sign-in',
  'auth.logout': 'Signed out',
  'auth.password_reset': 'Reset password',
  'auth.password_change': 'Changed password',
};
const AREA_NAMES = { product: 'Products', category: 'Categories', order: 'Orders', user: 'Users', auth: 'Sign-ins' };

function actionTone(e) {
  if (e.outcome === 'failure') return 'bg-rose-50 text-rose-700 ring-rose-100';
  const verb = e.action.split('.')[1];
  if (verb === 'create' || verb === 'activate' || verb === 'login') return 'bg-emerald-50 text-emerald-700 ring-emerald-100';
  if (verb === 'delete' || verb === 'deactivate' || verb === 'cancel') return 'bg-rose-50 text-rose-700 ring-rose-100';
  if (e.area === 'auth') return 'bg-slate-100 text-slate-600 ring-slate-200';
  return 'bg-blue-50 text-blue-700 ring-blue-100';
}

const FIELD_NAMES = {
  name: 'Name', sku: 'SKU', description: 'Description', price: 'Price', salePrice: 'Sale price', stock: 'Stock',
  category: 'Category', status: 'Status', images: 'Images', image: 'Image', parent: 'Inside', isActive: 'Active', email: 'Email', role: 'Role',
};

function useFormatter() {
  const tree = useAppSelector((s) => s.categories.tree);
  const names = useMemo(() => new Map(flattenTree(tree || []).map((c) => [c._id, c.name])), [tree]);
  return useCallback(
    (entry, field, value) => {
      if (value === null || value === undefined) return <span className="text-slate-400">empty</span>;
      if (field === 'price' || field === 'salePrice') return money(value);
      if (field === 'isActive') return entry.area === 'category' ? (value ? 'Visible' : 'Hidden') : value ? 'Active' : 'Inactive';
      if (field === 'images') return `${value.length} image${value.length === 1 ? '' : 's'}`;
      if (field === 'image') return value ? 'Image set' : 'No image';
      if (field === 'category' || field === 'parent') return names.get(value) || 'a deleted category';
      if (typeof value === 'boolean') return value ? 'Yes' : 'No';
      return String(value);
    },
    [names]
  );
}

function entityLink(e) {
  if (!e.entity?.id || e.action.endsWith('.delete')) return null;
  if (e.entity.type === 'product') return `/admin/products/${e.entity.id}/edit`;
  if (e.entity.type === 'category') return `/admin/categories/${e.entity.id}`;
  if (e.entity.type === 'order') return `/admin/orders/${e.entity.id}`;
  return null;
}

function readFilters(params) {
  const area = params.get('area') || '';
  return {
    area: AREAS.some((a) => a.key === area) ? area : '',
    action: ACTIONS[params.get('action')] ? params.get('action') : '',
    search: (params.get('search') || '').slice(0, 100),
    from: ISO_DAY.test(params.get('from') || '') ? params.get('from') : '',
    to: ISO_DAY.test(params.get('to') || '') ? params.get('to') : '',
  };
}

function DetailModal({ entry, format, onClose }) {
  const link = entityLink(entry);
  return (
    <Modal title={ACTIONS[entry.action] || entry.action} subtitle={dateTime(entry.createdAt)} onClose={onClose} size="lg">
      <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-5 pb-3 max-lg:grid-cols-1">
        <section className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4">
          <h4 className="mb-3 text-[11.5px] font-bold tracking-[0.06em] text-muted uppercase">What changed</h4>
          {entry.changes?.length ? (
            <div className="overflow-hidden rounded-lg border border-line bg-white">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="bg-slate-50 text-left text-[11px] tracking-[0.05em] text-slate-500 uppercase">
                    <th className="px-3 py-2 font-semibold">Field</th>
                    <th className="px-3 py-2 font-semibold">Before</th>
                    <th className="px-3 py-2 font-semibold">After</th>
                  </tr>
                </thead>
                <tbody>
                  {entry.changes.map((c) => (
                    <tr key={c.field} className="border-t border-slate-100 align-top">
                      <td className="px-3 py-2 font-semibold text-ink">{FIELD_NAMES[c.field] || c.field}</td>
                      <td className="px-3 py-2 wrap-anywhere text-rose-700/90">{format(entry, c.field, c.from)}</td>
                      <td className="px-3 py-2 wrap-anywhere text-emerald-700">{format(entry, c.field, c.to)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="m-0 text-[13px] text-muted">{entry.message || 'No field changes for this kind of event.'}</p>
          )}
          {entry.message && entry.changes?.length > 0 && <p className="mt-3 mb-0 text-[13px] text-muted">{entry.message}</p>}
        </section>

        <section className="grid content-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 text-[13px]">
          <div>
            <span className={LABEL}>Done by</span>
            {entry.actor ? (
              <div className="flex items-center gap-2.5">
                <span className="avatar size-8 text-[12px]">{(entry.actor.name || '?')[0].toUpperCase()}</span>
                <span className="min-w-0">
                  <strong className="block truncate text-ink">{entry.actor.name}</strong>
                  <span className="block truncate text-[12px] text-muted">{entry.actor.email} · {entry.actor.role}</span>
                </span>
              </div>
            ) : (
              <span className="text-muted">Unknown (not signed in)</span>
            )}
          </div>
          <div>
            <span className={LABEL}>Item</span>
            {link ? <Link to={link} className="font-semibold">{entry.entity.label}</Link> : <span className="text-ink">{entry.entity?.label || '-'}</span>}
          </div>
          <div>
            <span className={LABEL}>Result</span>
            <span className={cn('inline-block rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1', entry.outcome === 'failure' ? 'bg-rose-50 text-rose-700 ring-rose-100' : 'bg-emerald-50 text-emerald-700 ring-emerald-100')}>
              {entry.outcome === 'failure' ? 'Failed' : 'Succeeded'}
            </span>
          </div>
          <div><span className={LABEL}>IP address</span><span className="font-mono text-[12px] text-ink">{entry.ip || '-'}</span></div>
          <div><span className={LABEL}>Browser</span><span className="block text-[12px] wrap-anywhere text-muted">{entry.userAgent || '-'}</span></div>
          <div><span className={LABEL}>Request id</span><span className="font-mono text-[11.5px] wrap-anywhere text-muted">{entry.requestId || '-'}</span></div>
        </section>
      </div>
    </Modal>
  );
}

export default function Audit() {
  const dispatch = useAppDispatch();
  const format = useFormatter();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const key = JSON.stringify(filters);

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [counts, setCounts] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [term, setTerm] = useState(filters.search);
  const latest = useRef(0);
  const sentinel = useRef(null);

  useEffect(() => {
    dispatch(fetchCategoryTree());
  }, [dispatch]);

  const setFilters = useCallback(
    (patch) =>
      setParams(
        (prev) => {
          if (!patch) return {};
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );

  useEffect(() => setTerm(filters.search), [filters.search]);
  useEffect(() => {
    if (term.trim() === filters.search) return undefined;
    const t = setTimeout(() => setFilters({ search: term.trim() }), 350);
    return () => clearTimeout(t);
  }, [term, filters.search, setFilters]);

  const fetchPage = useCallback(
    async (page) => {
      const f = JSON.parse(key);
      const req = ++latest.current;
      setError('');
      if (page === 1) setLoading(true);
      else setLoadingMore(true);
      try {
        const q = {
          page,
          limit: PAGE_SIZE,
          counts: page === 1 || undefined,
          ...(f.area === 'failures' ? { outcome: 'failure' } : { area: f.area }),
          action: f.action,
          search: f.search,
          from: f.from,
          to: f.to,
        };
        const r = await api.get('/audit', q);
        if (req !== latest.current) return;
        setItems((prev) => (page === 1 ? r.data : [...prev, ...r.data.filter((e) => !prev.some((p) => p._id === e._id))]));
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
    [key]
  );

  useEffect(() => {
    fetchPage(1);
  }, [fetchPage]);

  const hasMore = Boolean(meta && meta.page < meta.pages);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || loadingMore) return undefined;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && fetchPage(meta.page + 1), { rootMargin: '0px 0px 240px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [fetchPage, hasMore, loading, loadingMore, meta]);

  const today = new Date().toLocaleDateString('en-CA');
  const activeCount = [filters.action, filters.search, filters.from || filters.to].filter(Boolean).length;
  const areaLabel = AREAS.find((a) => a.key === filters.area)?.label || 'All activity';
  const actionsHere = Object.keys(ACTIONS).filter((a) => !filters.area || filters.area === 'failures' || a.startsWith(`${filters.area}.`));

  return (
    <div className="grid gap-5">
      <header className="relative overflow-hidden rounded-2xl border border-indigo-100/70 bg-linear-to-br from-indigo-50/70 via-white to-violet-50/60 px-5 py-4 max-md:px-4">
        <span className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-violet-100/40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-10 place-items-center rounded-xl bg-white text-primary shadow-sm ring-1 ring-indigo-100" aria-hidden><FiActivity size={18} /></span>
            <div>
              <h2 className="text-[20px] max-md:text-[18px]">Audit log</h2>
              <p className="mt-0.5 mb-0 text-[12.5px] text-muted">Who changed what, and when. Click an entry to see every detail.</p>
            </div>
          </div>
          {counts?.failures > 0 && (
            <button type="button" onClick={() => setFilters({ area: 'failures', action: '' })} className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-[12px] font-semibold text-rose-700 ring-1 ring-rose-100 hover:bg-rose-100">
              <FiAlertTriangle size={13} /> {counts.failures} failed sign-in{counts.failures === 1 ? '' : 's'}
            </button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-7 gap-3 max-xl:grid-cols-4 max-sm:grid-cols-2">
        {AREAS.map((a) => {
          const Icon = a.icon;
          const on = filters.area === a.key;
          return (
            <button
              key={a.key || 'all'}
              type="button"
              aria-pressed={on}
              onClick={() => setFilters({ area: a.key, action: '' })}
              className={cn('flex min-w-0 flex-col gap-2 rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(15,23,42,0.06)]', a.card, on && cn('ring-2', a.on))}
            >
              <span className={cn('grid size-7 place-items-center rounded-lg', a.ico)}><Icon size={14} /></span>
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-semibold text-muted">{a.label}</span>
                {counts ? (
                  <strong className={cn('block text-[20px] leading-tight font-bold tabular-nums', a.num)}>{counts[a.count].toLocaleString('en-IN')}</strong>
                ) : (
                  <span className="sk mt-1 block h-6 w-10" />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-slate-200/70 bg-white/70 p-4 max-md:p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[220px] flex-[2_1_280px]">
            <span className={LABEL}>Search</span>
            <span className="relative block">
              <FiSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Person, email, item or IP address" className={cn(CONTROL, 'pl-9')} />
            </span>
          </label>
          <label className="flex-[1_1_200px]">
            <span className={LABEL}>Action</span>
            <select value={filters.action} onChange={(e) => setFilters({ action: e.target.value })} className={CONTROL}>
              <option value="">Any action</option>
              {Object.entries(AREA_NAMES).map(([area, name]) => {
                const opts = actionsHere.filter((a) => a.startsWith(`${area}.`));
                return opts.length ? (
                  <optgroup key={area} label={name}>
                    {opts.map((a) => <option key={a} value={a}>{ACTIONS[a]}</option>)}
                  </optgroup>
                ) : null;
              })}
            </select>
          </label>
          <div className="flex-[2_1_280px]">
            <span className={LABEL}>Date</span>
            <div className="flex items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-2">
              <FiCalendar size={15} className="shrink-0 text-slate-400" />
              <input type="date" aria-label="From date" value={filters.from} max={filters.to || today} onChange={(e) => setFilters({ from: e.target.value })} className="h-9 min-w-0 flex-1 border-0 bg-transparent px-1 py-0 text-[13px] focus:ring-0" />
              <span className="text-slate-300">–</span>
              <input type="date" aria-label="To date" value={filters.to} min={filters.from || undefined} max={today} onChange={(e) => setFilters({ to: e.target.value })} className="h-9 min-w-0 flex-1 border-0 bg-transparent px-1 py-0 text-[13px] focus:ring-0" />
              {(filters.from || filters.to) && (
                <button type="button" className="icon-btn p-1" aria-label="Clear dates" onClick={() => setFilters({ from: '', to: '' })}><FiX size={14} /></button>
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost h-9 bg-white text-[13px]"
            disabled={activeCount === 0}
            onClick={() => {
              setTerm('');
              setFilters({ action: '', search: '', from: '', to: '' });
            }}
          >
            <FiX size={15} /> Clear{activeCount > 0 && ` (${activeCount})`}
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/40 px-5 py-3">
          <h3 className="text-[14px]">{areaLabel}</h3>
          <span className="text-[12px] text-muted">{meta ? `Showing ${items.length.toLocaleString('en-IN')} of ${meta.total.toLocaleString('en-IN')}` : 'Loading…'}</span>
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
                <th className={TH}>When</th>
                <th className={TH}>Who</th>
                <th className={TH}>Action</th>
                <th className={TH}>Item</th>
                <th className={TH}>Changes</th>
                <th className={TH}>IP</th>
                <th className={cn(TH, 'w-8')} aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {!loaded
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}><td colSpan="8" className="py-3"><div className="sk h-9 w-full" /></td></tr>
                  ))
                : items.map((e, i) => {
                    const link = entityLink(e);
                    const first = e.changes?.slice(0, 2) || [];
                    return (
                      <tr key={e._id} className={cn('clickable transition-colors hover:[&>td]:bg-indigo-50/50!', e.outcome === 'failure' ? 'bg-rose-50/40' : 'even:bg-slate-50/50')} onClick={() => setOpen(e)}>
                        <td data-label="No." className="text-center text-[12px] font-semibold text-slate-400 tabular-nums">{i + 1}</td>
                        <td data-label="When" className="whitespace-nowrap">
                          <span className="block text-ink">{timeAgo(e.createdAt)}</span>
                          <span className="block text-[11.5px] text-muted">{dateTime(e.createdAt)}</span>
                        </td>
                        <td data-label="Who">
                          {e.actor ? (
                            <div className="flex items-center gap-2.5 max-md:justify-end">
                              <span className="avatar size-7 text-[12px]">{(e.actor.name || '?')[0].toUpperCase()}</span>
                              <div className="min-w-0 max-w-[200px]">
                                <div className="truncate font-medium text-ink">{e.actor.name}</div>
                                <div className="truncate text-[11.5px] text-muted">{e.actor.role === 'admin' ? 'Admin' : 'Customer'} · {e.actor.email}</div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-[12.5px] text-muted">Unknown</span>
                          )}
                        </td>
                        <td data-label="Action">
                          <span className={cn('inline-block rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ring-1', actionTone(e))}>{ACTIONS[e.action] || e.action}</span>
                        </td>
                        <td data-label="Item" className="max-w-[220px]">
                          {link ? (
                            <Link to={link} onClick={(ev) => ev.stopPropagation()} className="block truncate font-semibold">{e.entity.label}</Link>
                          ) : (
                            <span className="block truncate text-ink">{e.entity?.label || '-'}</span>
                          )}
                        </td>
                        <td data-label="Changes" className="max-w-[280px] text-[12px]">
                          {first.length ? (
                            <div className="grid gap-0.5">
                              {first.map((c) => (
                                <span key={c.field} className="truncate">
                                  <span className="font-semibold text-ink">{FIELD_NAMES[c.field] || c.field}:</span>{' '}
                                  {e.action.endsWith('.create') ? format(e, c.field, c.to) : <>{format(e, c.field, c.from)} <span className="text-slate-400">→</span> {format(e, c.field, c.to)}</>}
                                </span>
                              ))}
                              {e.changes.length > 2 && <span className="text-slate-400">+{e.changes.length - 2} more</span>}
                            </div>
                          ) : (
                            <span className="text-muted">{e.message || '-'}</span>
                          )}
                        </td>
                        <td data-label="IP" className="font-mono text-[11.5px] whitespace-nowrap text-muted">{e.ip || '-'}</td>
                        <td data-label="" className="text-slate-300 max-md:hidden"><FiChevronRight size={18} /></td>
                      </tr>
                    );
                  })}
              {loaded && items.length === 0 && (
                <tr>
                  <td colSpan="8" className="py-14 text-center text-muted">
                    <FiInbox size={30} className="mx-auto mb-2 text-slate-300" />
                    <strong className="block text-ink">Nothing recorded here</strong>
                    <span className="text-[13px]">Changes made from now on will show up in this log.</span>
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
                <span>That's all {meta?.total.toLocaleString('en-IN')} entries</span>
              )}
            </div>
          )}
        </div>
      </section>

      {open && <DetailModal entry={open} format={format} onClose={() => setOpen(null)} />}
    </div>
  );
}
