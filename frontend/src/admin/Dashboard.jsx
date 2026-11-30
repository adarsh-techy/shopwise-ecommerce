import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, dateTime, money } from '../api';
import { StatusBadge } from '../components/ui.jsx';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/users', { limit: 1 }),
      api.get('/products', { limit: 1 }),
      api.get('/orders', { limit: 1 }),
      api.get('/orders', { limit: 1, status: 'pending' }),
      api.get('/orders', { limit: 6 }),
      api.get('/products', { limit: 100, sort: 'name_asc' }),
    ]).then(([u, p, o, pend, rec, all]) => {
      setStats({
        users: u.meta.total,
        products: p.meta.total,
        orders: o.meta.total,
        pending: pend.meta.total,
        low: all.data.filter((x) => x.stock <= 5),
      });
      setRecent(rec.data);
    });
  }, []);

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
                  <td><strong>#{o._id.slice(-8).toUpperCase()}</strong><div className="muted small">{dateTime(o.createdAt)}</div></td>
                  <td>{o.user?.name}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="right">{money(o.totalAmount)}</td>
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
