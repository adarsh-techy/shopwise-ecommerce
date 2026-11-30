import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, dateTime, money } from '../api';
import { Empty, ErrorNote, Pager, Spinner, StatusBadge } from '../components/ui.jsx';

const steps = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

function Progress({ status }) {
  if (status === 'cancelled') return <div className="cancelled-note">This order was cancelled</div>;
  const at = steps.indexOf(status);
  return (
    <ol className="progress">
      {steps.map((s, i) => (
        <li key={s} className={i <= at ? 'done' : ''}>
          <span className="dot" />
          {s}
        </li>
      ))}
    </ol>
  );
}

export default function Orders() {
  const location = useLocation();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/orders', { page, limit: 5 }).then(setData).catch((e) => setError(e.message));
  }, [page]);
  useEffect(load, [load]);

  async function cancel(id) {
    if (!window.confirm('Cancel this order?')) return;
    try {
      await api.patch(`/orders/${id}/cancel`);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <h2 className="page-title">My orders</h2>
      {location.state?.placed && <div className="alert success">Order placed. We will get it moving.</div>}
      <ErrorNote error={error} />
      {!data && !error && <Spinner />}
      {data && data.data.length === 0 && <Empty title="No orders yet" hint="Orders you place will show up here." />}
      <div className="order-list">
        {data?.data.map((o) => (
          <article key={o._id} className="card order">
            <header>
              <div>
                <strong>Order #{o._id.slice(-8).toUpperCase()}</strong>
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
      <Pager meta={data?.meta} onPage={setPage} />
    </div>
  );
}
