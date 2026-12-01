import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiChevronDown, FiClock, FiPackage, FiSearch, FiShoppingCart, FiTrendingUp, FiUser, FiX } from 'react-icons/fi';
import { api } from '@/api/client';
import { ADMIN_PAGE_SIZE } from '@/constants';
import { dateTime, errMsg, money, plural, timeAgo } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Empty, ErrorNote, Pager, ProductThumb } from '@/components/ui/ui.jsx';
import ThumbStack from '@/components/ui/ThumbStack.jsx';
import SummaryCard from '@/components/admin/SummaryCard';

const SORTS = [
  ['recent', 'Recently active'],
  ['oldest', 'Longest idle'],
  ['value_desc', 'Highest value'],
  ['items_desc', 'Most items'],
];
const ROW = 'grid grid-cols-[32px_minmax(0,1.5fr)_minmax(0,1fr)_110px_150px_20px] items-center gap-4 max-lg:grid-cols-[24px_minmax(0,1fr)_110px_20px] max-lg:gap-3';
const NUM = 'text-center text-[13px] text-muted tabular-nums';
const DAY_MS = 24 * 60 * 60 * 1000;

function Pill({ tone, icon: Icon, children }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', tone)}>{Icon && <Icon size={11} />}{children}</span>;
}

function StockNote({ item }) {
  if (item.status !== 'active') return <Pill tone="bg-red-50 text-red-700">Not on sale</Pill>;
  if (item.stock === 0) return <Pill tone="bg-red-50 text-red-700">Out of stock</Pill>;
  if (!item.available) return <Pill tone="bg-amber-50 text-amber-700">Only {item.stock} left</Pill>;
  return <Pill tone="bg-green-50 text-green-700">In stock</Pill>;
}

function SkeletonRows() {
  return Array.from({ length: 5 }, (_, i) => (
    <div key={i} className={cn(ROW, 'border-b border-line px-5 py-4 last:border-b-0')}>
      <span className="sk mx-auto block h-3.5 w-4" />
      <div className="flex items-center gap-3"><span className="sk block size-9 rounded-full" /><span className="grid gap-1.5"><span className="sk block h-3.5 w-32" /><span className="sk block h-3 w-44" /></span></div>
      <span className="sk block h-8 w-28 max-lg:hidden" />
      <span className="sk ml-auto block h-4 w-20" />
      <span className="sk block h-3.5 w-24 max-lg:hidden" />
      <span />
    </div>
  ));
}

function CartItems({ cart }) {
  return (
    <div className="border-t border-line bg-slate-50/70 px-5 py-4 max-sm:px-3">
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {cart.items.map((i) => (
          <div key={i.product} className="grid grid-cols-[minmax(0,1fr)_110px_70px_110px] items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0 max-md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 items-center gap-3">
              <ProductThumb name={i.name} image={i.image} size="xs" className="size-11 shrink-0 rounded-[10px]" />
              <div className="min-w-0">
                <Link to={`/admin/products/${i.product}`} className="line-clamp-1 text-sm font-semibold text-ink hover:text-primary">{i.name}</Link>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted"><span>{i.sku}</span><StockNote item={i} /></div>
              </div>
            </div>
            <span className="text-right text-[13px] text-muted tabular-nums max-md:hidden">{money(i.unitPrice)}</span>
            <span className="text-right text-[13px] text-muted tabular-nums max-md:hidden">× {i.quantity}</span>
            <span className="text-right text-sm font-semibold text-ink tabular-nums">
              {money(i.lineTotal)}
              <span className="hidden text-xs font-normal text-muted max-md:block">{money(i.unitPrice)} × {i.quantity}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted">Last updated {dateTime(cart.updatedAt)}</span>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted">Cart total <strong className="ml-1 text-base text-ink tabular-nums">{money(cart.total)}</strong></span>
          <Link to={`/admin/clients/${cart.user._id}`} className="btn btn-ghost btn-sm"><FiUser size={14} /> View client</Link>
        </div>
      </div>
    </div>
  );
}

export default function Carts() {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], meta: null, summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState('');
  const latest = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const id = ++latest.current;
    setLoading(true);
    api
      .get('/carts', { page, limit: ADMIN_PAGE_SIZE, sort, ...(q && { search: q }) })
      .then((r) => {
        if (id !== latest.current) return;
        setData({ items: r.data, meta: r.meta, summary: r.summary });
        setError('');
      })
      .catch((e) => id === latest.current && setError(errMsg(e)))
      .finally(() => id === latest.current && setLoading(false));
  }, [page, sort, q]);

  const { items, meta, summary } = data;
  const idleBefore = Date.now() - (summary?.idleDays || 3) * DAY_MS;
  const firstLoad = loading && !summary;

  return (
    <div>
      <div className="mb-5">
        <h2 className="m-0 text-[26px] max-md:text-[22px]">Carts</h2>
        <p className="mt-1 mb-0 text-sm text-muted">What customers have saved but not ordered yet, with live prices and stock.</p>
      </div>

      <div className="mb-5 grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:gap-2.5">
        <SummaryCard icon={FiShoppingCart} label="Active carts" value={summary?.carts} tone="bg-primary-soft text-primary" />
        <SummaryCard icon={FiPackage} label="Items in carts" value={summary?.units} tone="bg-sky-50 text-sky-700" />
        <SummaryCard icon={FiTrendingUp} label="Potential sales" value={summary && money(summary.value)} tone="bg-green-50 text-green-700" />
        <SummaryCard icon={FiAlertTriangle} label="Stock problems" value={summary?.issues} tone="bg-amber-50 text-amber-700" />
      </div>

      <div className="card overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3.5">
          <div className="relative min-w-[220px] flex-1">
            <FiSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={15} aria-hidden />
            <input className="py-2! pl-9!" placeholder="Search customer name or email" maxLength={100} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search carts" />
          </div>
          <select className="w-auto! py-2! max-sm:w-full!" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} aria-label="Sort">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {search && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSearch('')}><FiX size={14} /> Clear</button>}
        </div>

        <ErrorNote error={error} />

        <div className={cn(ROW, 'border-b border-line bg-slate-50 px-5 py-2.5 text-[11px] font-semibold tracking-[0.05em] text-muted uppercase')}>
          <span className="text-center">#</span>
          <span>Customer</span>
          <span className="max-lg:hidden">Products</span>
          <span className="text-right">Value</span>
          <span className="max-lg:hidden">Last active</span>
          <span />
        </div>

        {firstLoad ? <SkeletonRows /> : items.length === 0 ? (
          <div className="py-6">
            <Empty title={q ? 'No carts match your search' : 'No active carts'} hint={q ? 'Try another name or email.' : 'Carts show up here once a customer adds something.'} />
          </div>
        ) : (
          <div className={cn('transition-opacity', loading && 'opacity-60')}>
            {items.map((c, index) => {
              const isOpen = open === c.user._id;
              const idle = new Date(c.updatedAt).getTime() < idleBefore;
              const problems = c.items.filter((i) => !i.available).length;
              return (
                <div key={c.user._id} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    className={cn(ROW, 'w-full cursor-pointer border-0 bg-transparent px-5 py-3.5 text-left hover:bg-slate-50', isOpen && 'bg-slate-50')}
                    onClick={() => setOpen(isOpen ? '' : c.user._id)}
                    aria-expanded={isOpen}
                  >
                    <span className={NUM}>{((meta?.page || 1) - 1) * (meta?.limit || ADMIN_PAGE_SIZE) + index + 1}</span>
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="avatar avatar-sm shrink-0">{(c.user.name || '?')[0].toUpperCase()}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2"><strong className="truncate text-sm text-ink">{c.user.name}</strong>{problems > 0 && <Pill tone="bg-amber-50 text-amber-700" icon={FiAlertTriangle}>{plural(problems, 'issue')}</Pill>}</div>
                        <div className="truncate text-xs text-muted">{c.user.email}</div>
                      </div>
                    </div>
                    <div className="flex min-w-0 items-center gap-2.5 max-lg:hidden">
                      <ThumbStack items={c.items} />
                      <span className="text-xs text-muted">{plural(c.itemCount, 'item')}</span>
                    </div>
                    <div className="text-right">
                      <strong className="block text-sm text-ink tabular-nums">{money(c.total)}</strong>
                      <span className="hidden text-xs text-muted max-lg:block">{plural(c.itemCount, 'item')} · {timeAgo(c.updatedAt)}</span>
                    </div>
                    <div className="flex flex-col items-start gap-1 max-lg:hidden">
                      <span className="text-[13px] text-body">{timeAgo(c.updatedAt)}</span>
                      {idle && <Pill tone="bg-slate-100 text-slate-600" icon={FiClock}>Idle</Pill>}
                    </div>
                    <FiChevronDown size={16} className={cn('text-muted transition-transform', isOpen && 'rotate-180')} />
                  </button>
                  {isOpen && <CartItems cart={c} />}
                </div>
              );
            })}
          </div>
        )}

        <div className="px-4 pb-3"><Pager meta={meta} onPage={setPage} /></div>
      </div>
    </div>
  );
}
