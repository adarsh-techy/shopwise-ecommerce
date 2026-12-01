import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchDashboard } from '@/features/dashboard/dashboardSlice';
import { selectUser } from '@/features/auth/authSlice';
import { money, shortId, timeAgo, plural } from '@/utils/format';
import { ErrorNote, ProductThumb, StatusBadge } from '@/components/ui/ui.jsx';
import { FiBarChart2, FiDollarSign, FiRefreshCw, FiShoppingBag, FiTriangle, FiUsers } from 'react-icons/fi';
import { cn } from '@/utils/cn';
import RangeCalendar, { defaultRange, formatRange, fromKey } from '@/components/admin/DateRangePicker.jsx';

const DELTA = 'inline-flex items-center gap-[3px] rounded-md px-1.5 py-px text-[11.5px] font-bold tabular-nums';
const DELTA_TONE = { up: 'bg-green-100 text-green-700', down: 'bg-red-100 text-red-700', flat: 'bg-slate-100 text-slate-500' };
const ROW = 'grid grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] items-stretch gap-3.5 max-md:grid-cols-1';
const ROW_3 = 'grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-3.5 max-xl:grid-cols-2 max-xl:[&>:first-child]:col-span-full max-md:grid-cols-1';
const TONE = {
  indigo: 'border-indigo-100 bg-indigo-50/70',
  sky: 'border-sky-100 bg-sky-50/70',
  amber: 'border-amber-100 bg-amber-50/70',
  emerald: 'border-emerald-100 bg-emerald-50/70',
  violet: 'border-violet-100 bg-violet-50/70',
  rose: 'border-rose-100 bg-rose-50/70',
};
const CARD = 'card min-w-0 px-4 py-3.5 shadow-none';
const card = (tone) => cn(CARD, TONE[tone]);
const CARD_HEAD = 'mb-3 flex items-start justify-between gap-2.5';
const CARD_TITLE = 'm-0 text-sm font-bold text-ink';
const HEAD_LINK = 'text-xs font-semibold whitespace-nowrap';
const SK_CARD = 'sk min-h-[280px] bg-white after:via-slate-100/90';
const EMPTY = 'm-0 px-2 py-[22px] text-center text-[12.5px] text-muted';
const FOOT = 'mt-2.5 mb-0 border-t border-line pt-2.5 text-[11.5px] text-slate-400';
const LIST_ITEM = 'not-first:border-t not-first:border-slate-100';
const LIST_LINK = '-mx-2 flex items-center gap-2.5 rounded-lg p-2 text-inherit hover:bg-white/80 hover:no-underline';
const MAIN = 'grid min-w-0 flex-1';
const MAIN_NAME = 'truncate text-[13px] font-semibold text-ink';
const MAIN_SUB = 'text-[11.5px] text-muted';
const NUM = 'text-[13px] text-ink tabular-nums';
const BADGE_SM = 'px-[7px] py-0.5 text-[10.5px]';
const GRID_LINE = 'block w-full border-t border-dashed border-slate-200 text-[10.5px] leading-[0] text-slate-400';
const STATUS_ORDER = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const compact = (n) => {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return `₹${Math.round(n)}`;
};
const bucketDate = (key, opts) => (key.length === 7 ? new Date(`${key}-01T00:00:00`) : fromKey(key)).toLocaleDateString('en-IN', opts);
const bucketLong = (key) => (key.length === 7 ? bucketDate(key, { month: 'long', year: 'numeric' }) : bucketDate(key, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));
const bucketShort = (key) => (key.length === 7 ? bucketDate(key, { month: 'short' }) : bucketDate(key, { day: 'numeric', month: 'short' }));

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function Delta({ now, before }) {
  if (!before && !now) return <span className={cn(DELTA, DELTA_TONE.flat)}>No change</span>;
  if (!before) return <span className={cn(DELTA, DELTA_TONE.up)}>New</span>;
  const pct = ((now - before) / before) * 100;
  if (Math.abs(pct) < 0.5) return <span className={cn(DELTA, DELTA_TONE.flat)}>0%</span>;
  const up = pct > 0;
  return (
    <span className={cn(DELTA, DELTA_TONE[up ? 'up' : 'down'])}>
      <FiTriangle size={10} fill="currentColor" className={up ? '' : 'rotate-180'} aria-hidden />
      {Math.abs(pct) >= 1000 ? '999+' : Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}%
      <span className="sr-only">{up ? 'up' : 'down'}</span>
    </span>
  );
}

const ICONS = {
  revenue: FiDollarSign,
  orders: FiShoppingBag,
  avg: FiBarChart2,
  customers: FiUsers,
};
const KPI_TONE = {
  revenue: ['indigo', 'bg-indigo-100 text-indigo-600'],
  orders: ['sky', 'bg-sky-100 text-sky-600'],
  avg: ['amber', 'bg-amber-100 text-amber-600'],
  customers: ['emerald', 'bg-emerald-100 text-emerald-600'],
};

function Kpi({ icon, label, value, now, before, note }) {
  const KpiIcon = ICONS[icon];
  const [tone, iconTone] = KPI_TONE[icon];
  return (
    <div className={cn('card grid gap-1.5 px-4 py-3.5 shadow-none max-[520px]:p-3', TONE[tone])}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted">{label}</span>
        <span className={cn('grid size-7 place-items-center rounded-lg', iconTone)} aria-hidden="true">
          <KpiIcon size={16} />
        </span>
      </div>
      <strong className="text-[22px] leading-[1.2] font-bold tracking-[-0.02em] wrap-anywhere text-ink tabular-nums max-[520px]:text-[18px]">{value}</strong>
      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-400">
        <Delta now={now} before={before} />
        <span>{note}</span>
      </div>
    </div>
  );
}

function SalesChart({ series, bucket, total, orders }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...series.map((d) => d.revenue), 0);
  const shown = hover != null ? series[hover] : null;
  const every = Math.max(1, Math.ceil(series.length / 7));

  return (
    <section className={card('indigo')}>
      <div className={CARD_HEAD}>
        <div>
          <h3 className={CARD_TITLE}>Sales</h3>
          <p className="mt-[3px] mb-0 min-h-[18px] text-xs text-muted">
            {shown ? (
              <><b className="text-ink tabular-nums">{money(shown.revenue)}</b> · {plural(shown.orders, 'order')} · {bucketLong(shown.date)}</>
            ) : (
              <><b className="text-ink tabular-nums">{money(total)}</b> · {plural(orders, 'order')} · by {bucket}</>
            )}
          </p>
        </div>
      </div>
      <div className="relative h-[190px] pl-10 max-[520px]:h-[160px]" onMouseLeave={() => setHover(null)}>
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          <span className={GRID_LINE}>{compact(max)}</span>
          <span className={GRID_LINE}>{compact(max / 2)}</span>
          <span className={cn(GRID_LINE, 'border-solid border-slate-300')}>₹0</span>
        </div>
        <div className="relative flex h-full items-end gap-0.5" role="list" aria-label={`Revenue by ${bucket}`}>
          {series.map((d, i) => (
            <button
              key={d.date}
              type="button"
              role="listitem"
              className={cn('flex h-full min-w-0 flex-1 cursor-default items-end justify-center rounded-t-[4px] border-0 bg-transparent px-0.5 hover:bg-primary/6', series.length > 45 && 'p-0', hover === i && 'bg-primary/6')}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${bucketLong(d.date)}: ${money(d.revenue)}, ${plural(d.orders, 'order')}`}
            >
              <span className={cn('block w-full max-w-[22px] rounded-t-[4px] bg-primary transition-[height,background-color] duration-[350ms,120ms] ease-[ease]', series.length > 45 && 'rounded-t-[2px]', hover === i && 'bg-indigo-800')} style={{ height: max ? `${Math.max((d.revenue / max) * 100, d.revenue ? 2 : 0)}%` : 0 }} />
            </button>
          ))}
        </div>
        {max === 0 && <p className="absolute inset-y-0 right-0 left-10 m-0 grid place-items-center text-[12.5px] text-muted">No sales in this period</p>}
      </div>
      <div className="mt-1.5 flex gap-0.5 pl-10" aria-hidden="true">
        {series.map((d, i) => (
          <span key={d.date} className="min-w-0 flex-1 overflow-visible text-left text-[10.5px] whitespace-nowrap text-slate-400">{i % every === 0 || i === series.length - 1 ? bucketShort(d.date) : ''}</span>
        ))}
      </div>
    </section>
  );
}

function StatusCard({ status, total }) {
  return (
    <section className={card('violet')}>
      <div className={CARD_HEAD}>
        <h3 className={CARD_TITLE}>Orders by status</h3>
        <Link to="/admin/orders" className={HEAD_LINK}>View all</Link>
      </div>
      <ul className="grid gap-2.5">
        {STATUS_ORDER.map((s) => (
          <li key={s} className="grid grid-cols-[88px_1fr_28px_34px] items-center gap-2">
            <StatusBadge status={s} className={BADGE_SM} />
            <span className="h-1.5 overflow-hidden rounded-full bg-white"><span className="block h-full rounded-full bg-primary transition-[width] duration-[350ms] ease-[ease]" style={{ width: `${total ? (status[s] / total) * 100 : 0}%` }} /></span>
            <b className="text-right text-[13px] text-ink tabular-nums">{status[s]}</b>
            <small className="text-right text-[11px] text-slate-400 tabular-nums">{total ? Math.round((status[s] / total) * 100) : 0}%</small>
          </li>
        ))}
      </ul>
      <p className={FOOT}>{plural(total, 'order')} in this period</p>
    </section>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-3.5" aria-busy="true" aria-label="Loading dashboard">
      <div className={ROW_3}>
        <div className={cn(CARD, SK_CARD)} />
        <div className={cn(CARD, SK_CARD)} />
        <div className={cn(CARD, SK_CARD)} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const { data, loading, error, updatedAt } = useAppSelector((s) => s.dashboard);
  const unread = useAppSelector((s) => s.notifications.unread);
  const newest = useAppSelector((s) => s.notifications.recent[0]?._id);
  const [params, setParams] = useSearchParams();

  const fallback = defaultRange();
  const qFrom = params.get('from');
  const qTo = params.get('to');
  const valid = ISO.test(qFrom || '') && ISO.test(qTo || '') && qFrom <= qTo;
  const from = valid ? qFrom : fallback.from;
  const to = valid ? qTo : fallback.to;
  const periodName =
    from === fallback.from && to === fallback.to ? 'in the last 30 days' : `${from === to ? 'on' : 'from'} ${formatRange(from, to)}`;
  const prevNote = `vs previous ${data ? plural(data.range.days, 'day') : 'period'}`;

  useEffect(() => {
    dispatch(fetchDashboard({ from, to }));
  }, [dispatch, from, to]);

  const lastSeen = useRef(newest);
  useEffect(() => {
    if (lastSeen.current && newest && newest !== lastSeen.current) dispatch(fetchDashboard({ from, to }));
    lastSeen.current = newest;
  }, [newest]);

  const setRange = (r) => setParams(r.from === fallback.from && r.to === fallback.to ? {} : r);

  return (
    <div className="text-[13px]">
      <div className="mb-[18px] flex flex-wrap items-end justify-between gap-4 max-[520px]:items-stretch">
        <div>
          <h2 className="m-0 text-[20px]">{greeting()}, {user.name.split(' ')[0]}</h2>
          <p className="mt-1 mb-0 text-[13px] text-muted">
            Here is how the store did {periodName}
            {updatedAt && <span className="text-slate-400"> · updated {timeAgo(updatedAt)}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2 max-[520px]:w-full">
          <button className="icon-btn size-9 rounded-[10px] border border-line bg-white text-body hover:border-slate-300 hover:bg-slate-100 hover:text-ink" onClick={() => dispatch(fetchDashboard({ from, to }))} disabled={loading} aria-label="Refresh" title="Refresh">
            <FiRefreshCw size={16} className={loading ? 'animate-spin [animation-duration:0.8s]' : ''} aria-hidden />
          </button>
        </div>
      </div>

      <ErrorNote error={error} />

      {data && (data.status.pending > 0 || unread > 0) && (
        <div className="mb-3.5 flex items-center gap-2.5 rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-[9px] text-[13px] text-amber-800 max-[520px]:items-start">
          <span className="size-[7px] shrink-0 rounded-full bg-warning shadow-[0_0_0_3px_#fde68a] max-[520px]:mt-[5px]" />
          <span className="min-w-0 flex-1">
            {data.status.pending > 0 && <><b className="text-amber-900">{data.status.pending}</b> {data.status.pending === 1 ? 'order is' : 'orders are'} waiting for confirmation</>}
            {data.status.pending > 0 && unread > 0 && ' · '}
            {unread > 0 && <><b className="text-amber-900">{unread}</b> unread notification{unread === 1 ? '' : 's'}</>}
          </span>
          <Link to={data.status.pending > 0 ? '/admin/orders' : '/admin/notifications'} className="font-bold whitespace-nowrap text-amber-800">Review →</Link>
        </div>
      )}

      <div className="mb-3.5">
        {data ? (
          <div className={cn('grid grid-cols-4 gap-3.5 transition-opacity duration-200 max-md:grid-cols-2 max-md:gap-2.5', loading && 'pointer-events-none opacity-60')}>
            <Kpi icon="revenue" label="Revenue" value={money(data.revenue)} now={data.revenue} before={data.previous.revenue} note={prevNote} />
            <Kpi icon="orders" label="Orders" value={data.orders} now={data.orders} before={data.previous.orders} note={prevNote} />
            <Kpi icon="avg" label="Average order" value={money(Math.round(data.avgOrder))} now={data.avgOrder} before={data.previous.avgOrder} note={prevNote} />
            <Kpi icon="customers" label="New customers" value={data.customers.inRange} now={data.customers.inRange} before={data.previous.customers} note={`${data.customers.total} in total`} />
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-3.5 max-md:grid-cols-2 max-md:gap-2.5">{[0, 1, 2, 3].map((i) => <div key={i} className="card sk grid min-h-[108px] gap-1.5 bg-white px-4 py-3.5 shadow-none after:via-slate-100/90 max-[520px]:p-3" />)}</div>
        )}
      </div>

      <div className={cn(ROW, 'mb-3.5')}>
        {data ? (
          <SalesChart series={data.series} bucket={data.range.bucket} total={data.revenue} orders={data.paidOrders} />
        ) : (
          <div className={cn(CARD, SK_CARD)} />
        )}
        <RangeCalendar from={from} to={to} onChange={setRange} />
      </div>

      {!data ? (
        loading || !error ? <Skeleton /> : null
      ) : (
        <div className={cn('grid gap-3.5 transition-opacity duration-200', loading && 'pointer-events-none opacity-60')}>
          <div className={ROW_3}>
            <StatusCard status={data.status} total={data.orders} />
            <section className={card('sky')}>
              <div className={CARD_HEAD}>
                <h3 className={CARD_TITLE}>Top products</h3>
                <Link to="/admin/products" className={HEAD_LINK}>Products</Link>
              </div>
              {data.topProducts.length === 0 ? (
                <p className={EMPTY}>No sales in this period</p>
              ) : (
                <ol>
                  {data.topProducts.map((p, i) => (
                    <li key={p._id} className={cn(LIST_ITEM, 'flex items-center gap-2.5 py-2')}>
                      <span className="grid size-[22px] place-items-center rounded-md bg-white text-[11px] font-extrabold text-slate-600">{i + 1}</span>
                      <ProductThumb name={p.name} size="xs" image={p.image} className="size-[30px] rounded-lg" />
                      <span className={MAIN}><strong className={MAIN_NAME}>{p.name}</strong><small className={MAIN_SUB}>{p.sold} sold</small></span>
                      <b className={NUM}>{money(p.revenue)}</b>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className={card('amber')}>
              <div className={CARD_HEAD}>
                <h3 className={CARD_TITLE}>Low stock</h3>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] whitespace-nowrap text-muted">{data.products.out} out of stock</span>
              </div>
              {data.products.low.length === 0 ? (
                <p className={EMPTY}>Everything is well stocked</p>
              ) : (
                <ul>
                  {data.products.low.map((p) => (
                    <li key={p._id} className={LIST_ITEM}>
                      <Link to={`/admin/products/${p._id}/edit`} className={LIST_LINK}>
                        <ProductThumb name={p.name} size="xs" image={p.image} className="size-[30px] rounded-lg" />
                        <span className={MAIN}><strong className={MAIN_NAME}>{p.name}</strong><small className={MAIN_SUB}>{p.sku}</small></span>
                        <span className={cn('text-xs font-semibold whitespace-nowrap', p.stock === 0 ? 'text-danger' : 'text-warning')}>{p.stock === 0 ? 'Out' : `${p.stock} left`}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <p className={FOOT}>Showing products with {data.products.lowLimit} or fewer in stock · {data.products.active}/{data.products.total} active</p>
            </section>
          </div>

            <section className={card('emerald')}>
              <div className={CARD_HEAD}>
                <h3 className={CARD_TITLE}>Recent orders</h3>
                <Link to="/admin/orders" className={HEAD_LINK}>View all</Link>
              </div>
              {data.recent.length === 0 ? (
                <p className={EMPTY}>No orders in this period</p>
              ) : (
                <ul>
                  {data.recent.map((o) => (
                    <li key={o._id} className={LIST_ITEM}>
                      <Link to={`/admin/orders/${o._id}`} className={LIST_LINK}>
                        <span className="avatar avatar-sm size-7 text-xs">{(o.user?.name || '?')[0].toUpperCase()}</span>
                        <span className={MAIN}>
                          <strong className={MAIN_NAME}>{o.user?.name || 'Deleted user'}</strong>
                          <small className={MAIN_SUB}>{shortId(o._id)} · {plural(o.items, 'item')} · {timeAgo(o.createdAt)}</small>
                        </span>
                        <span className="grid justify-items-end gap-[3px]">
                          <b className={NUM}>{money(o.totalAmount)}</b>
                          <StatusBadge status={o.status} className={BADGE_SM} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

        </div>
      )}
    </div>
  );
}
