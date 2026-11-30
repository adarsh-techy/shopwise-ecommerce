import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { cancelOrder, fetchMyOrders } from '../features/orders/ordersSlice';
import { ORDER_STEPS } from '../common/constants';
import { dateTime, errMsg, money, shortId } from '../common/utils/format';
import { Empty, ErrorNote, Pager, Spinner, StatusBadge } from '../common/components/ui.jsx';

function Progress({ status }) {
  if (status === 'cancelled') return <div className="cancelled-note">This order was cancelled</div>;
  const at = ORDER_STEPS.indexOf(status);
  return (
    <ol className="progress">
      {ORDER_STEPS.map((s, i) => (
        <li key={s} className={i <= at ? 'done' : ''}>
          <span className="dot" />
          {s}
        </li>
      ))}
    </ol>
  );
}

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
      <h2 className="page-title">My orders</h2>
      {location.state?.placed && <div className="alert success">Order placed. We will get it moving.</div>}
      <ErrorNote error={error || loadError} />
      {!loaded && <Spinner />}
      {loaded && items.length === 0 && <Empty title="No orders yet" hint="Orders you place will show up here." />}
      <div className="order-list">
        {items.map((o) => (
          <article key={o._id} className="card order">
            <header>
              <div>
                <strong>Order {shortId(o._id)}</strong>
                <span className="muted"> · {dateTime(o.createdAt)}</span>
              </div>
              <StatusBadge status={o.status} />
            </header>
            <Progress status={o.status} />
            <table className="lines">
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.product}>
                    <td>{i.name}<span className="muted"> × {i.quantity}</span></td>
                    <td className="right">{money(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <footer>
              <span className="muted">{o.shippingAddress || 'No shipping address'}</span>
              <div className="order-total">
                {o.status === 'pending' && <button className="btn btn-ghost btn-danger btn-sm" onClick={() => cancel(o._id)}>Cancel order</button>}
                <strong>Total {money(o.totalAmount)}</strong>
              </div>
            </footer>
          </article>
        ))}
      </div>
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}
