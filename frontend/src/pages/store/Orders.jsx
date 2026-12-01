import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiChevronRight, FiMapPin, FiShoppingBag } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { cancelOrder, fetchMyOrders } from '@/features/orders/ordersSlice';
import { dateTime, errMsg, money, shortId } from '@/utils/format';
import { Empty, ErrorNote, Pager, ProductThumb, Spinner, StatusBadge } from '@/components/ui/ui.jsx';
import { OrderProgress } from '@/components/orders/OrderStatus.jsx';


export default function Orders() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const { items, meta, loaded, error: loadError } = useAppSelector((s) => s.orders.mine);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback(() => dispatch(fetchMyOrders({ page, limit: 5 })), [dispatch, page]);
  useEffect(() => {
    load();
  }, [load]);

  async function cancel(id) {
    if (!window.confirm('Cancel this order?')) return;
    try {
      await dispatch(cancelOrder(id)).unwrap();
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="m-0 text-[26px] max-md:text-[22px]">My orders</h2>
          {meta && <p className="mt-0.5 mb-0 text-[13px] text-muted">{meta.total} order{meta.total === 1 ? '' : 's'}</p>}
        </div>
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold">Continue shopping <FiChevronRight size={14} /></Link>
      </div>
      {location.state?.placed && <div className="alert alert-success">Order placed. We will get it moving.</div>}
      <ErrorNote error={error || loadError} />
      {!loaded && <Spinner />}
      {loaded && items.length === 0 && (
        <Empty title="No orders yet" hint="Orders you place will show up here.">
          <Link to="/" className="btn btn-primary"><FiShoppingBag size={15} /> Start shopping</Link>
        </Empty>
      )}
      <div className="grid gap-4">
        {items.map((o) => {
          const units = o.items.reduce((n, i) => n + i.quantity, 0);
          return (
            <article key={o._id} className="card overflow-hidden">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3 max-sm:px-4">
                <div className="min-w-0">
                  <Link to={`/orders/${o._id}`} className="font-bold text-ink hover:text-primary hover:no-underline">Order {shortId(o._id)}</Link>
                  <span className="block text-[12px] text-muted">{dateTime(o.createdAt)} · {units} item{units === 1 ? '' : 's'}</span>
                </div>
                <StatusBadge status={o.status} />
              </header>

              <div className="px-5 pb-4 max-sm:px-4">
                <OrderProgress status={o.status} history={o.statusHistory} />
                <ul className="m-0 grid list-none gap-2.5 p-0">
                  {o.items.map((i) => (
                    <li key={i.product} className="flex items-center gap-3">
                      <ProductThumb name={i.name} size="xs" image={i.image} />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[14px] text-ink">{i.name}</span>
                        <span className="text-[12px] text-muted">Qty {i.quantity}</span>
                      </span>
                      <span className="text-[14px] font-semibold whitespace-nowrap text-ink tabular-nums">{money(i.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <footer className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-t border-slate-100 px-5 py-3.5 max-sm:grid-cols-1 max-sm:px-4">
                <span className="flex min-w-0 items-start gap-1.5 text-[12.5px] text-muted"><FiMapPin size={13} className="mt-0.5 shrink-0" /><span className="line-clamp-2">{o.shippingAddress || 'No delivery address'}</span></span>
                <div className="flex items-center gap-2.5 max-sm:grid max-sm:grid-cols-2">
                  <strong className="mr-1.5 text-[15px] whitespace-nowrap text-ink max-sm:col-span-2 max-sm:mr-0 max-sm:flex max-sm:justify-between">
                    <span className="font-medium text-muted sm:hidden">Total</span> {money(o.totalAmount)}
                  </strong>
                  {o.status === 'pending' && <button className="btn btn-ghost btn-danger btn-sm whitespace-nowrap" onClick={() => cancel(o._id)}>Cancel order</button>}
                  <Link to={`/orders/${o._id}`} className={`btn btn-soft btn-sm whitespace-nowrap ${o.status === 'pending' ? '' : 'max-sm:col-span-2'}`}>View details</Link>
                </div>
              </footer>
            </article>
          );
        })}
      </div>
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}
