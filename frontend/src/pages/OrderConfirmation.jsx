import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { fetchOrder } from '../features/orders/ordersSlice';
import { PAYMENT_METHODS } from '../common/constants';
import { dateTime, errMsg, money } from '../common/utils/format';
import { ErrorNote, Spinner, StatusBadge } from '../common/components/ui.jsx';

export default function OrderConfirmation() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dispatch(fetchOrder(id)).unwrap().then(setOrder).catch((e) => setError(errMsg(e)));
  }, [dispatch, id]);

  if (error) return <div><ErrorNote error={error} /><Link to="/orders">My orders</Link></div>;
  if (!order) return <Spinner />;

  const method = PAYMENT_METHODS.find((m) => m.value === order.paymentMethod);

  return (
    <div className="narrow confirm">
      <div className="confirm-badge">
        <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
      </div>
      <h2>Order placed</h2>
      <p className="muted">Thank you. We will start getting it ready. Order <strong>#{order._id.slice(-8).toUpperCase()}</strong></p>

      <div className="card pad confirm-card">
        <div className="sum-row"><span>Status</span><StatusBadge status={order.status} /></div>
        <div className="sum-row"><span>Placed</span><span>{dateTime(order.createdAt)}</span></div>
        <div className="sum-row"><span>Payment</span><span>{method ? method.label : order.paymentMethod}</span></div>
        <div className="sum-row"><span>Deliver to</span><span className="right">{order.shippingAddress}</span></div>
        <hr />
        {order.items.map((i) => (
          <div key={i._id || i.product} className="sum-row"><span>{i.name} x {i.quantity}</span><span>{money(i.lineTotal)}</span></div>
        ))}
        <div className="sum-row total"><span>Total</span><span>{money(order.totalAmount)}</span></div>
      </div>

      <div className="confirm-actions">
        <Link to="/orders" className="btn btn-primary">View my orders</Link>
        <Link to="/" className="btn btn-ghost">Continue shopping</Link>
      </div>
    </div>
  );
}
