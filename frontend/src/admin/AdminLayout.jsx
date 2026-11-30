import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const links = [
  ['/admin', 'Dashboard', '▦', true],
  ['/admin/orders', 'Orders', '☰'],
  ['/admin/products', 'Products', '◧'],
  ['/admin/categories', 'Categories', '⌥'],
  ['/admin/users', 'Users', '☺'],
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="brand light"><span className="brand-mark">S</span>Shopwise</div>
        <span className="side-label">Manage</span>
        <nav>
          {links.map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end}>
              <span className="nav-icon">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <NavLink to="/">← View storefront</NavLink>
          <div className="side-user">
            <div className="avatar">{user.name[0].toUpperCase()}</div>
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>
          <button
            className="side-logout"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Log out
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
