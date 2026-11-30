import { Fragment, useCallback, useEffect, useState } from 'react';
import { api, dateTime, money } from '../api';
import { ErrorNote, Pager, Spinner, StatusBadge } from '../components/ui.jsx';

const next = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
const statuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

export default function Orders() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/orders', { page, limit: 8, status }).then(setData).catch((e) => setError(e.message));
  }, [page, status]);
  useEffect(load, [load]);

  async function move(id, to) {
    setError('');
    try {
      await api.patch(`/orders/${id}/status`, { status: to });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="admin-head"><div><h2>Orders</h2><p className="muted">Move orders along: pending, confirmed, processing, shipped, delivered.</p></div></div>
      <div className="card">
        <div className="tabs">
          {['', ...statuses].map((s) => (
            <button key={s} className={status === s ? 'active' : ''} onClick={() => { setStatus(s); setPage(1); }}>
              {s || 'All'}
            </button>
          ))}
        </div>
        <ErrorNote error={error} />
        {!data ? <Spinner /> : (
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th className="right">Total</th><th>Status</th><th className="right">Move to</th></tr></thead>
            <tbody>
              {data.data.map((o) => (
                <Fragment key={o._id}>
                  <tr className="clickable" onClick={() => setOpen(open === o._id ? null : o._id)}>
                    <td><strong>#{o._id.slice(-8).toUpperCase()}</strong><div className="muted small">{dateTime(o.createdAt)}</div></td>
                    <td>{o.user?.name}<div className="muted small">{o.user?.email}</div></td>
                    <td>{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                    <td className="right">{money(o.totalAmount)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="right" onClick={(e) => e.stopPropagation()}>
                      {next[o.status].length === 0 ? <span className="muted small">Final</span> : next[o.status].map((s) => (
                        <button key={s} className={`btn btn-sm ${s === 'cancelled' ? 'btn-ghost btn-danger' : 'btn-soft'}`} onClick={() => move(o._id, s)}>{s}</button>
                      ))}
                    </td>
                  </tr>
                  {open === o._id && (
                    <tr className="detail-row">
                      <td colSpan="6">
                        <div className="order-detail">
                          {o.items.map((i) => (
                            <div key={i.product}><span>{i.name} <span className="muted">({i.sku}) × {i.quantity}</span></span><span>{money(i.lineTotal)}</span></div>
                          ))}
                          <div className="muted small">Ship to: {o.shippingAddress || 'not given'}</div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {data.data.length === 0 && <tr><td colSpan="6" className="muted center">No orders here</td></tr>}
            </tbody>
          </table>
        )}
        <Pager meta={data?.meta} onPage={setPage} />
      </div>
    </div>
  );
}
