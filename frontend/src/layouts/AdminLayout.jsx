import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logout, selectUser } from '../features/auth/authSlice';

const links = [
  ['/admin', 'Dashboard', '▦', true],
  ['/admin/orders', 'Orders', '☰'],
  ['/admin/products', 'Products', '◧'],
  ['/admin/categories', 'Categories', '⌥'],
  ['/admin/users', 'Users', '☺'],
];

export default function AdminLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // close the drawer after navigating
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="admin">
      <header className="admin-topbar">
        <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">☰</button>
        <div className="brand"><span className="brand-mark">S</span>Shopwise</div>
        <div className="avatar sm">{user.name[0].toUpperCase()}</div>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`admin-side ${open ? 'open' : ''}`}>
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
              dispatch(logout());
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
