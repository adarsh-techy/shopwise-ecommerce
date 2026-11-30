import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchDashboard } from '../features/dashboard/dashboardSlice';
import { dateTime, money, shortId } from '../common/utils/format';
import { StatusBadge } from '../common/components/ui.jsx';

export default function Dashboard() {
  const dispatch = useAppDispatch();
  const { stats, recent } = useAppSelector((s) => s.dashboard);

  useEffect(() => {
    dispatch(fetchDashboard());
  }, [dispatch]);

  const cards = stats && [
    ['Orders', stats.orders, 'All time', 'blue'],
    ['Pending', stats.pending, 'Need attention', 'amber'],
    ['Products', stats.products, 'Active in store', 'green'],
    ['Users', stats.users, 'Registered accounts', 'violet'],
  ];

  return (
    <div>
      <div className="admin-head">
        <div>
          <h2>Dashboard</h2>
          <p className="muted">A quick look at how the store is doing.</p>
        </div>
      </div>
      <div className="stat-grid">
        {cards?.map(([label, value, hint, tone]) => (
          <div key={label} className={`card stat stat-${tone}`}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head"><h4>Recent orders</h4><Link to="/admin/orders">View all</Link></div>
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th className="right">Total</th></tr></thead>
            <tbody>
              {recent.map((o) => (
                <tr key={o._id}>
                  <td data-label="Order"><strong>{shortId(o._id)}</strong><div className="muted small">{dateTime(o.createdAt)}</div></td>
                  <td data-label="Customer">{o.user?.name}</td>
                  <td data-label="Status"><StatusBadge status={o.status} /></td>
                  <td data-label="Total" className="right">{money(o.totalAmount)}</td>
                </tr>
              ))}
              {recent.length === 0 && <tr><td colSpan="4" className="muted center">No orders yet</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="card">
          <div className="card-head"><h4>Low stock</h4><Link to="/admin/products">Products</Link></div>
          <ul className="low-list">
            {stats?.low.map((p) => (
              <li key={p._id}>
                <span>{p.name}</span>
                <span className={p.stock === 0 ? 'stock out' : 'stock low'}>{p.stock} left</span>
              </li>
            ))}
            {stats && stats.low.length === 0 && <li className="muted">Everything is well stocked</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
