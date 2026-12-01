import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiEdit2, FiPackage, FiPlus, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import { useAppDispatch } from '../app/hooks';
import { deleteProduct } from '../features/products/productsSlice';
import { api } from '../common/api/client';
import { LOW_STOCK_LIMIT } from '../common/constants';
import { errMsg, money, timeAgo } from '../common/utils/format';
import { ErrorNote, ProductThumb } from '../common/components/ui.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';

const BATCH = 20;
const TABS = [['', 'All'], ['active', 'Active'], ['inactive', 'Inactive']];
const SORTS = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['name_asc', 'Name A–Z'],
  ['name_desc', 'Name Z–A'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
];
const TH = 'sticky top-0 z-10 border-b border-line bg-slate-50 px-4 py-3 text-left text-[11.5px] font-semibold tracking-[0.05em] whitespace-nowrap text-muted uppercase';
const TD = 'border-b border-slate-100 px-4 py-3 align-middle';

function StockPill({ stock }) {
  const tone = stock === 0 ? 'bg-red-50 text-red-700 ring-red-200' : stock <= LOW_STOCK_LIMIT ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-green-50 text-green-700 ring-green-200';
  return (
    <span className={cn('inline-flex min-w-[72px] justify-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 tabular-nums', tone)}>
      {stock === 0 ? 'Out' : `${stock} left`}
    </span>
  );
}

function StatusPill({ status }) {
  const on = status === 'active';
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', on ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600')}>
      <span className={cn('size-1.5 rounded-full', on ? 'bg-green-500' : 'bg-slate-400')} />
      {on ? 'Active' : 'Inactive'}
    </span>
  );
}

function SkeletonRows({ count = 6 }) {
  return Array.from({ length: count }, (_, i) => (
    <tr key={`sk${i}`}>
      <td className={TD}><span className="sk block h-3.5 w-5" /></td>
      <td className={TD}><div className="flex items-center gap-3"><span className="sk block size-10 rounded-[10px]" /><span className="grid gap-1.5"><span className="sk block h-3.5 w-40" /><span className="sk block h-3 w-20" /></span></div></td>
      <td className={TD}><span className="sk block h-3.5 w-24" /></td>
      <td className={TD}><span className="sk ml-auto block h-3.5 w-16" /></td>
      <td className={TD}><span className="sk mx-auto block h-5 w-16 rounded-full" /></td>
      <td className={TD}><span className="sk block h-5 w-16 rounded-full" /></td>
      <td className={TD}><span className="sk block h-3.5 w-16" /></td>
      <td className={TD}><span className="sk ml-auto block h-7 w-16" /></td>
    </tr>
  ));
}

export default function Products() {
  const dispatch = useAppDispatch();
  const toast = useToast();

  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState({});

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
      setLoading(true);
      setError('');
      try {
        const r = await api.get('/products', { page: next, limit: BATCH, status, search: q, sort });
        if (id !== request.current) return;
        setItems((list) => (next === 1 ? r.data : [...list, ...r.data]));
        setTotal(r.meta.total);
        setPage(next);
      } catch (e) {
        if (id === request.current) setError(errMsg(e));
      } finally {
        if (id === request.current) setLoading(false);
      }
    },
    [status, q, sort]
  );

  useEffect(() => {
    setItems([]);
    setPage(0);
    scroller.current?.scrollTo({ top: 0 });
    loadPage(1);
  }, [loadPage]);

  useEffect(() => {
    let live = true;
    Promise.all(TABS.map(([s]) => api.get('/products', { page: 1, limit: 1, status: s, search: q }).then((r) => r.meta.total)))
      .then((n) => live && setCounts(Object.fromEntries(TABS.map(([s], i) => [s, n[i]]))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [q]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || loading || error || page === 0) return undefined;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadPage(page + 1), {
      root: scroller.current,
      rootMargin: '200px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [page, done, loading, error, loadPage]);

  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await toast.promise(dispatch(deleteProduct(p._id)).unwrap(), {
        loading: `Deleting "${p.name}"…`,
        success: `Deleted "${p.name}"`,
        error: `Could not delete "${p.name}"`,
      });
      setItems((list) => list.filter((x) => x._id !== p._id));
      setTotal((n) => n - 1);
      setCounts((c) => ({ ...c, '': (c[''] || 1) - 1, [p.status]: (c[p.status] || 1) - 1 }));
    } catch {
    }
  }

  const filtered = Boolean(q);
  const clearFilters = () => {
    setSearch('');
    setQ('');
  };

  return (
    <div>
      <div className="mb-5 flex items-end justify-between gap-4 max-sm:flex-col max-sm:items-stretch">
        <div>
          <h2 className="m-0 text-[26px] max-md:text-[22px]">Products</h2>
          <p className="mt-1 mb-0 text-sm text-muted">
            {counts[''] != null ? `${counts['']} product${counts[''] === 1 ? '' : 's'}` : 'Loading…'} · manage the catalogue, pricing and stock
          </p>
        </div>
        <Link className="btn btn-primary" to="/admin/products/new"><FiPlus size={16} /> New product</Link>
      </div>

      <div className="card overflow-hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-line px-4" role="tablist">
          {TABS.map(([value, label]) => (
            <button
              key={value || 'all'}
              role="tab"
              aria-selected={status === value}
              className={cn('-mb-px inline-flex items-center gap-2 border-0 border-b-2 border-transparent bg-transparent px-3 py-3 text-sm font-semibold whitespace-nowrap text-muted hover:text-ink', status === value && 'border-primary text-primary hover:text-primary')}
              onClick={() => setStatus(value)}
            >
              {label}
              <span className={cn('rounded-full px-2 py-px text-[11px] tabular-nums', status === value ? 'bg-primary-soft text-primary' : 'bg-slate-100 text-slate-500')}>{counts[value] ?? '·'}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3.5">
          <div className="relative min-w-[220px] flex-1">
            <FiSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={15} aria-hidden />
            <input className="py-2! pl-9!" placeholder="Search name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />
          </div>
          <select className="w-auto! py-2! max-sm:w-full!" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {filtered && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}><FiX size={14} /> Clear</button>
          )}
        </div>

        <ErrorNote error={error} />

        <div ref={scroller} className="max-h-[calc(100vh-370px)] min-h-[300px] overflow-auto border-t border-line max-md:max-h-[70vh]">
          <table className="w-full min-w-[880px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className={cn(TH, 'w-12 text-center')}>#</th>
                <th className={TH}>Product</th>
                <th className={TH}>Category</th>
                <th className={cn(TH, 'text-right')}>Price</th>
                <th className={cn(TH, 'text-center')}>Stock</th>
                <th className={TH}>Status</th>
                <th className={TH}>Updated</th>
                <th className={cn(TH, 'text-right')}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p, i) => (
                <tr key={p._id} className="group transition-colors hover:bg-indigo-50/40">
                  <td className={cn(TD, 'text-center text-xs font-semibold text-slate-400 tabular-nums')}>{i + 1}</td>
                  <td className={TD}>
                    <Link to={`/admin/products/${p._id}/edit`} className="flex min-w-0 items-center gap-3 text-inherit hover:no-underline">
                      <ProductThumb name={p.name} image={p.image} size="xs" className="size-10 shrink-0 rounded-[10px]" />
                      <span className="min-w-0">
                        <strong className="block max-w-[260px] truncate text-ink group-hover:text-primary" title={p.name}>{p.name}</strong>
                        <span className="text-xs text-muted">{p.sku}</span>
                      </span>
                    </Link>
                  </td>
                  <td className={cn(TD, 'text-body')}>{p.category?.name || <span className="text-muted">—</span>}</td>
                  <td className={cn(TD, 'text-right whitespace-nowrap tabular-nums')}>
                    <span className="font-semibold text-ink">{money(p.effectivePrice)}</span>
                    {p.salePrice != null && p.salePrice < p.price && <s className="ml-1.5 text-xs text-muted">{money(p.price)}</s>}
                  </td>
                  <td className={cn(TD, 'text-center')}><StockPill stock={p.stock} /></td>
                  <td className={TD}><StatusPill status={p.status} /></td>
                  <td className={cn(TD, 'text-xs whitespace-nowrap text-muted')}>{timeAgo(p.updatedAt)}</td>
                  <td className={cn(TD, 'text-right whitespace-nowrap')}>
                    <Link className="icon-btn" to={`/admin/products/${p._id}/edit`} aria-label={`Edit ${p.name}`} title="Edit"><FiEdit2 size={15} /></Link>
                    <button type="button" className="icon-btn ml-1 hover:bg-red-50! hover:text-danger!" onClick={() => remove(p)} aria-label={`Delete ${p.name}`} title="Delete"><FiTrash2 size={15} /></button>
                  </td>
                </tr>
              ))}

              {loading && <SkeletonRows count={page === 0 ? 8 : 3} />}

              {!loading && page > 0 && items.length === 0 && (
                <tr>
                  <td colSpan="8" className="px-4 py-16 text-center">
                    <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400"><FiPackage size={22} /></span>
                    <p className="m-0 font-semibold text-ink">{filtered || status ? 'No products match these filters' : 'No products yet'}</p>
                    <p className="mt-1 mb-4 text-sm text-muted">{filtered || status ? 'Try another search.' : 'Add your first product to start selling.'}</p>
                    {filtered ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear filters</button>
                    ) : (
                      !status && <Link className="btn btn-primary btn-sm" to="/admin/products/new"><FiPlus size={14} /> New product</Link>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div ref={sentinel} className="h-px" aria-hidden="true" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-slate-50/60 px-4 py-2.5 text-xs text-muted">
          <span>
            {page === 0 ? 'Loading…' : `Showing ${items.length} of ${total}`}
            {filtered && ' (filtered)'}
          </span>
          {error ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => loadPage(page + 1)}>Try again</button>
          ) : done && items.length > BATCH ? (
            <button type="button" className="border-0 bg-transparent p-0 text-xs font-semibold text-primary" onClick={() => scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })}>Back to top ↑</button>
          ) : loading && page > 0 ? (
            <span>Loading more…</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
