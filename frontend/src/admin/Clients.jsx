import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch, FiUserCheck, FiUserPlus, FiUsers, FiUserX, FiX } from 'react-icons/fi';
import { useAppDispatch } from '../app/hooks';
import { setUserActive } from '../features/users/usersSlice';
import { api } from '../common/api/client';
import { errMsg, money, timeAgo } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';

const BATCH = 20;
const TABS = [['', 'All', 'total'], ['active', 'Active', 'active'], ['inactive', 'Deactivated', 'inactive']];
const SORTS = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['name_asc', 'Name A–Z'],
  ['spent_desc', 'Top spenders'],
  ['orders_desc', 'Most orders'],
  ['recent_order', 'Recently ordered'],
];
const TH = 'sticky top-0 z-10 border-b border-line bg-slate-50 px-4 py-3 text-left text-[11.5px] font-semibold tracking-[0.05em] whitespace-nowrap text-muted uppercase';
const TD = 'border-b border-slate-100 px-4 py-3 align-middle';
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function SummaryCard({ icon: Icon, label, value, tone }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}><Icon size={18} /></span>
      <div>
        <p className="m-0 text-xs font-semibold text-muted">{label}</p>
        <p className="m-0 text-xl font-bold text-ink tabular-nums">{value ?? '·'}</p>
      </div>
    </div>
  );
}

function SkeletonRows({ count }) {
  return Array.from({ length: count }, (_, i) => (
    <tr key={`sk${i}`}>
      <td className={TD}><span className="sk block h-3.5 w-5" /></td>
      <td className={TD}><div className="flex items-center gap-3"><span className="sk block size-9 rounded-full" /><span className="grid gap-1.5"><span className="sk block h-3.5 w-32" /><span className="sk block h-3 w-40" /></span></div></td>
      {[24, 10, 20, 20, 20, 16, 16].map((w, j) => <td key={j} className={TD}><span className="sk block h-3.5" style={{ width: w * 4 }} /></td>)}
    </tr>
  ));
}

export default function Clients() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(0);
  const [loadingPage, setLoadingPage] = useState(0);
  const loading = loadingPage > 0;
  const refreshing = loadingPage === 1 && items.length > 0;
  const [error, setError] = useState('');

  const scroller = useRef(null);
  const sentinel = useRef(null);
  const request = useRef(0);
  const done = page > 0 && items.length >= total;

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadPage = useCallback(
    async (next) => {
      const id = ++request.current;
      setLoadingPage(next);
      setError('');
      try {
        const r = await api.get('/clients', { page: next, limit: BATCH, status, search: q, sort });
        if (id !== request.current) return;
        setItems((list) => (next === 1 ? r.data : [...list, ...r.data]));
        setTotal(r.meta.total);
        if (r.meta.summary) setSummary(r.meta.summary);
        setPage(next);
      } catch (e) {
        if (id === request.current) setError(errMsg(e));
      } finally {
        if (id === request.current) setLoadingPage(0);
      }
    },
    [status, q, sort]
  );

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
    loadPage(1);
  }, [loadPage]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || loading || error || page === 0) return undefined;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadPage(page + 1), { root: scroller.current, rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [page, done, loading, error, loadPage]);

  async function toggle(c) {
    const turnOn = !c.isActive;
    try {
      await toast.promise(dispatch(setUserActive({ id: c._id, isActive: turnOn })).unwrap(), {
        loading: 'Saving…',
        success: turnOn ? `${c.name} can log in again` : `${c.name} can no longer log in`,
        error: 'Could not update the client',
      });
      setItems((list) => (status ? list.filter((x) => x._id !== c._id) : list.map((x) => (x._id === c._id ? { ...x, isActive: turnOn } : x))));
      setSummary((s) => s && { ...s, active: s.active + (turnOn ? 1 : -1), inactive: s.inactive + (turnOn ? -1 : 1) });
      if (status) setTotal((n) => n - 1);
    } catch {
    }
  }

  return (
    <div>
      <div className="mb-5">
        <h2 className="m-0 text-[26px] max-md:text-[22px]">Clients</h2>
        <p className="mt-1 mb-0 text-sm text-muted">Everyone who shops in your store, with what they have ordered and spent.</p>
      </div>

      <div className="mb-5 grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:gap-2.5">
        <SummaryCard icon={FiUsers} label="All clients" value={summary?.total} tone="bg-primary-soft text-primary" />
        <SummaryCard icon={FiUserCheck} label="Active" value={summary?.active} tone="bg-green-50 text-green-700" />
        <SummaryCard icon={FiUserX} label="Deactivated" value={summary?.inactive} tone="bg-red-50 text-red-700" />
        <SummaryCard icon={FiUserPlus} label="New in 30 days" value={summary?.newThisMonth} tone="bg-amber-50 text-amber-700" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-line px-4" role="tablist">
          {TABS.map(([value, label, key]) => (
            <button
              key={key}
              role="tab"
              aria-selected={status === value}
              className={cn('-mb-px inline-flex items-center gap-2 border-0 border-b-2 border-transparent bg-transparent px-3 py-3 text-sm font-semibold whitespace-nowrap text-muted hover:text-ink', status === value && 'border-primary text-primary hover:text-primary')}
              onClick={() => setStatus(value)}
            >
              {label}
              <span className={cn('rounded-full px-2 py-px text-[11px] tabular-nums', status === value ? 'bg-primary-soft text-primary' : 'bg-slate-100 text-slate-500')}>{summary ? summary[key] : '·'}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5">
          <div className="relative min-w-[220px] flex-1">
            <FiSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={15} aria-hidden />
            <input className="py-2! pl-9!" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search clients" />
          </div>
          <select className="w-auto! py-2! max-sm:w-full!" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {q && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSearch('')}><FiX size={14} /> Clear</button>}
        </div>

        <ErrorNote error={error} />

        <div ref={scroller} className="max-h-[calc(100vh-460px)] min-h-[300px] overflow-auto border-t border-line max-md:max-h-[70vh]">
          <table className="w-full min-w-[940px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className={cn(TH, 'w-12 text-center')}>#</th>
                <th className={TH}>Client</th>
                <th className={TH}>Phone</th>
                <th className={cn(TH, 'text-center')}>Orders</th>
                <th className={cn(TH, 'text-right')}>Total spent</th>
                <th className={TH}>Last order</th>
                <th className={TH}>Joined</th>
                <th className={TH}>Status</th>
                <th className={cn(TH, 'text-right')}>Actions</th>
              </tr>
            </thead>
            <tbody className={cn("transition-opacity", refreshing && "opacity-50")}>
              {items.map((c, i) => (
                <tr key={c._id} className="group transition-colors hover:bg-indigo-50/40">
                  <td className={cn(TD, 'text-center text-xs font-semibold text-slate-400 tabular-nums')}>{i + 1}</td>
                  <td className={TD}>
                    <Link to={`/admin/clients/${c._id}`} state={{ client: c }} className="flex min-w-0 items-center gap-3 text-inherit hover:no-underline">
                      <span className="avatar avatar-sm">{(c.name || '?')[0].toUpperCase()}</span>
                      <span className="min-w-0">
                        <strong className="block max-w-[200px] truncate text-ink group-hover:text-primary" title={c.name}>{c.name}</strong>
                        <span className="block max-w-[200px] truncate text-xs text-muted" title={c.email}>{c.email}</span>
                      </span>
                    </Link>
                  </td>
                  <td className={cn(TD, 'whitespace-nowrap')}>{c.phone ? <a href={`tel:${c.phone}`} className="text-body hover:text-primary">{c.phone}</a> : <span className="text-muted">—</span>}</td>
                  <td className={cn(TD, 'text-center whitespace-nowrap tabular-nums')}>
                    <span className="font-semibold text-ink">{c.stats.orders}</span>
                    {c.stats.open > 0 && <span className="ml-1.5 rounded-full bg-amber-50 px-1.5 py-px text-[11px] font-semibold text-amber-800">{c.stats.open} open</span>}
                  </td>
                  <td className={cn(TD, 'text-right font-semibold whitespace-nowrap text-ink tabular-nums')}>{money(c.stats.spent)}</td>
                  <td className={cn(TD, 'text-xs whitespace-nowrap text-muted')}>{c.stats.lastOrderAt ? timeAgo(c.stats.lastOrderAt) : 'Never'}</td>
                  <td className={cn(TD, 'text-xs whitespace-nowrap text-muted')}>{day(c.createdAt)}</td>
                  <td className={TD}>
                    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', c.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')}>
                      <span className={cn('size-1.5 rounded-full', c.isActive ? 'bg-green-500' : 'bg-red-500')} />
                      {c.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className={cn(TD, 'text-right whitespace-nowrap')}>
                    <button type="button" className={cn('btn btn-sm', c.isActive ? 'btn-ghost btn-danger' : 'btn-soft')} onClick={() => toggle(c)}>
                      {c.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}

              {loading && !refreshing && <SkeletonRows count={items.length === 0 ? 8 : 3} />}

              {!loading && page > 0 && items.length === 0 && (
                <tr>
                  <td colSpan="9" className="px-4 py-16 text-center">
                    <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400"><FiUsers size={22} /></span>
                    <p className="m-0 font-semibold text-ink">{q || status ? 'No clients match' : 'No clients yet'}</p>
                    <p className="mt-1 mb-0 text-sm text-muted">{q || status ? 'Try another search or tab.' : 'Clients appear here when they sign up in the store.'}</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div ref={sentinel} className="h-px" aria-hidden="true" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-slate-50/60 px-4 py-2.5 text-xs text-muted">
          <span>{page === 0 ? 'Loading…' : `Showing ${items.length} of ${total}`}</span>
          {error ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => loadPage(page + 1)}>Try again</button>
          ) : done && items.length > BATCH ? (
            <button type="button" className="border-0 bg-transparent p-0 text-xs font-semibold text-primary" onClick={() => scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })}>Back to top ↑</button>
          ) : loading && !refreshing && page > 0 ? (
            <span>Loading more…</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
