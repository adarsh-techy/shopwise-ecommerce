import { FiCheck } from 'react-icons/fi';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { fetchOrder } from '../features/orders/ordersSlice';
import { PAYMENT_METHODS } from '../common/constants';
import { dateTime, errMsg, isNotFound, money } from '../common/utils/format';
import NotFound from './NotFound.jsx';
import { ErrorNote, Spinner, StatusBadge } from '../common/components/ui.jsx';
import CheckoutSteps from '../common/components/CheckoutSteps.jsx';
import PayNowButton, { PaymentStatus } from '../common/components/PayNowButton.jsx';

const SUM_ROW = 'flex justify-between gap-4 py-1.5 text-[14px]';
const VALUE = 'max-w-[60%] text-right max-[520px]:max-w-[55%]';

export default function OrderConfirmation() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dispatch(fetchOrder(id)).unwrap().then(setOrder).catch((e) => setError(errMsg(e)));
  }, [dispatch, id]);

  if (error && isNotFound(error)) {
    return <NotFound title="Order not found" message="We couldn’t find this order in your account. Check the link, or see all your orders." />;
  }
  if (error) return <div><ErrorNote error={error} /><Link to="/orders">My orders</Link></div>;
  if (!order) return <Spinner />;

  const method = PAYMENT_METHODS.find((m) => m.value === order.paymentMethod);

  return (
    <div className="mx-auto max-w-[560px] text-center">
      <div className="flex justify-center"><CheckoutSteps current={2} /></div>
      <div className="mx-auto mt-2.5 mb-3.5 grid size-[72px] place-items-center rounded-full bg-green-100 text-success shadow-[0_0_0_8px_#f0fdf4]">
        <FiCheck size={34} strokeWidth={3} />
      </div>
      <h2 className="text-[26px] max-md:text-[22px]">Order placed</h2>
      <p className="text-muted">Thank you. We will start getting it ready. Order <strong>#{order._id.slice(-8).toUpperCase()}</strong></p>

      <PayNowButton order={order} onPaid={setOrder} className="mt-4 text-left" />
      <div className="card my-[22px] p-[22px] text-left max-xs:p-4">
        <div className={SUM_ROW}><span>Status</span><StatusBadge status={order.status} /></div>
        <div className={SUM_ROW}><span>Placed</span><span>{dateTime(order.createdAt)}</span></div>
        <div className={SUM_ROW}><span>Payment</span><span className="flex items-center gap-2">{method ? method.label : order.paymentMethod} <PaymentStatus order={order} /></span></div>
        <div className={SUM_ROW}><span>Deliver to</span><span className={VALUE}>{order.shippingAddress}</span></div>
        {order.shipping?.phone && <div className={SUM_ROW}><span>Mobile</span><span>{order.shipping.phone}</span></div>}
        <hr className="my-3 border-t border-line" />
        {order.items.map((i) => (
          <div key={i._id || i.product} className={SUM_ROW}><span className="min-w-0 wrap-anywhere">{i.name} <span className="text-muted">× {i.quantity}</span></span><span className="whitespace-nowrap tabular-nums">{money(i.lineTotal)}</span></div>
        ))}
        <div className="mt-2 mb-[18px] flex justify-between border-t border-line pt-3.5 pb-1.5 text-lg font-extrabold text-ink"><span>Total</span><span>{money(order.totalAmount)}</span></div>
      </div>

      <div className="flex flex-wrap justify-center gap-2.5 max-sm:grid max-sm:grid-cols-1">
        <Link to={`/orders/${order._id}`} className="btn btn-primary">Track this order</Link>
        <Link to="/orders" className="btn btn-ghost">My orders</Link>
        <Link to="/" className="btn btn-ghost">Continue shopping</Link>
      </div>
    </div>
  );
}
