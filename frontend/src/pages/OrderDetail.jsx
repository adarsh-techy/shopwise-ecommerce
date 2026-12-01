import { FiArrowLeft } from 'react-icons/fi';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { cancelOrder, fetchOrder } from '../features/orders/ordersSlice';
import { PAYMENT_METHODS } from '../common/constants';
import { dateTime, errMsg, isNotFound, money, shortId } from '../common/utils/format';
import NotFound from './NotFound.jsx';
import { ErrorNote, ProductThumb, Spinner, StatusBadge } from '../common/components/ui.jsx';
import PayNowButton, { PaymentStatus } from '../common/components/PayNowButton.jsx';
import { OrderProgress, OrderTimeline } from '../common/components/OrderStatus.jsx';

const CARD = 'card p-[22px] max-xs:p-4';
const CARD_HEAD = 'mb-1 text-base';
const SUM_ROW = 'flex justify-between py-1.5';
const VALUE = 'max-w-[65%] text-right';
const LINE_TD = 'border-t border-slate-100 py-2';

export default function OrderDetail() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => dispatch(fetchOrder(id)).unwrap().then(setOrder).catch((e) => setLoadError(errMsg(e))),
    [dispatch, id]
  );
  useEffect(() => {
    load();
  }, [load]);

  async function cancel() {
    if (!window.confirm('Cancel this order? Items go back into stock.')) return;
    setError('');
    setBusy(true);
    try {
      setOrder(await dispatch(cancelOrder(id)).unwrap());
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  if (loadError && isNotFound(loadError)) {
    return <NotFound title="Order not found" message="We couldn’t find this order in your account. Check the link, or see all your orders." />;
  }
  if (loadError) {
    return (
      <div className="mx-auto max-w-[560px]">
        <ErrorNote error={loadError} />
        <Link to="/orders" className="btn btn-ghost"><FiArrowLeft /> Back to my orders</Link>
      </div>
    );
  }
  if (!order) return <Spinner />;

  const method = PAYMENT_METHODS.find((m) => m.value === order.paymentMethod);
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="grid gap-[18px]">
      <Link to="/orders" className="mb-2.5 inline-flex items-center gap-1.5 font-semibold"><FiArrowLeft /> My orders</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="mb-0.5 text-[26px] max-md:text-[22px]">Order {shortId(order._id)}</h2>
          <span className="text-muted">Placed {dateTime(order.createdAt)} · {itemCount} item{itemCount === 1 ? '' : 's'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PaymentStatus order={order} />
          <StatusBadge status={order.status} />
        </div>
      </div>

      <PayNowButton order={order} onPaid={setOrder} />

      <section className={CARD}>
        <h4 className={CARD_HEAD}>Order status</h4>
        <OrderProgress status={order.status} history={order.statusHistory} />
        <ErrorNote error={error} />
        {order.status === 'pending' && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <span className="text-[12.5px] text-muted">You can cancel until the store confirms the order.</span>
            <button className="btn btn-ghost btn-danger btn-sm" onClick={cancel} disabled={busy}>{busy ? 'Cancelling...' : 'Cancel order'}</button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-[1.6fr_1fr] items-start gap-[18px] max-md:grid-cols-1">
        <section className={CARD}>
          <h4 className={CARD_HEAD}>Items</h4>
          <table className="mb-3 w-full border-collapse">
            <tbody>
              {order.items.map((i) => (
                <tr key={i.product}>
                  <td className={LINE_TD}>
                    <div className="flex items-center gap-3">
                      <ProductThumb name={i.name} size="xs" />
                      <div className="min-w-0">
                        <Link to={`/products/${i.product}`} className="line-clamp-2">{i.name}</Link>
                        <div className="text-[12.5px] text-muted">{i.sku} · {money(i.unitPrice)} × {i.quantity}</div>
                      </div>
                    </div>
                  </td>
                  <td className={`${LINE_TD} pl-3 text-right whitespace-nowrap tabular-nums`}>{money(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 mb-[18px] flex justify-between border-t border-line pt-3.5 pb-1.5 text-lg font-extrabold text-ink"><span>Total</span><span>{money(order.totalAmount)}</span></div>
        </section>

        <div className="grid gap-[18px]">
          <section className={CARD}>
            <h4 className={CARD_HEAD}>Delivery</h4>
            <div className={SUM_ROW}><span className="text-muted">Deliver to</span><span className={VALUE}>{order.shippingAddress || 'Not given'}</span></div>
            {order.shipping?.phone && <div className={SUM_ROW}><span className="text-muted">Mobile</span><span>{order.shipping.phone}</span></div>}
            <div className={SUM_ROW}><span className="text-muted">Payment</span><span className="flex items-center gap-2">{method ? method.label : order.paymentMethod} <PaymentStatus order={order} /></span></div>
            {order.payment?.status === 'refunded' && <p className="mt-1 mb-0 text-[12.5px] text-muted">Your payment was refunded to the original method. Banks usually take 5–7 working days.</p>}
          </section>
          <section className={CARD}>
            <h4 className={CARD_HEAD}>History</h4>
            <OrderTimeline history={order.statusHistory} viewer="customer" />
          </section>
        </div>
      </div>
    </div>
  );
}
