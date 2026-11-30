import { Fragment, useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchAllOrders, updateOrderStatus } from '../features/orders/ordersSlice';
import { NEXT_STATUS, ORDER_STATUSES } from '../common/constants';
import { dateTime, errMsg, money, shortId } from '../common/utils/format';
import { ErrorNote, Pager, Spinner, StatusBadge } from '../common/components/ui.jsx';

export default function Orders() {
  const dispatch = useAppDispatch();
  const { items, meta, loaded, error: loadError } = useAppSelector((s) => s.orders.all);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => dispatch(fetchAllOrders({ page, limit: 8, status })), [dispatch, page, status]);
  useEffect(() => {
    load();
  }, [load]);

  async function move(id, to) {
    setError('');
    try {
      await dispatch(updateOrderStatus({ id, status: to })).unwrap();
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <div>
      <div className="admin-head"><div><h2>Orders</h2><p className="muted">Move orders along: pending, confirmed, processing, shipped, delivered.</p></div></div>
      <div className="card">
        <div className="tabs">
          {['', ...ORDER_STATUSES].map((s) => (
            <button key={s} className={status === s ? 'active' : ''} onClick={() => { setStatus(s); setPage(1); }}>
              {s || 'All'}
            </button>
          ))}
        </div>
        <ErrorNote error={error || loadError} />
        {!loaded ? <Spinner /> : (
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th className="right">Total</th><th>Status</th><th className="right">Move to</th></tr></thead>
            <tbody>
              {items.map((o) => (
                <Fragment key={o._id}>
                  <tr className="clickable" onClick={() => setOpen(open === o._id ? null : o._id)}>
                    <td data-label="Order"><strong>{shortId(o._id)}</strong><div className="muted small">{dateTime(o.createdAt)}</div></td>
                    <td data-label="Customer">{o.user?.name}<div className="muted small">{o.user?.email}</div></td>
                    <td data-label="Items">{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                    <td data-label="Total" className="right">{money(o.totalAmount)}</td>
                    <td data-label="Status"><StatusBadge status={o.status} /></td>
                    <td data-label="Move to" className="right" onClick={(e) => e.stopPropagation()}>
                      {NEXT_STATUS[o.status].length === 0 ? <span className="muted small">Final</span> : NEXT_STATUS[o.status].map((s) => (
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
              {items.length === 0 && <tr><td colSpan="6" className="muted center">No orders here</td></tr>}
            </tbody>
          </table>
        )}
        <Pager meta={meta} onPage={setPage} />
      </div>
    </div>
  );
}
