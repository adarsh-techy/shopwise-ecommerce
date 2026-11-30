import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logout, selectUser } from '../features/auth/authSlice';
import { can } from '../common/utils/access';
import Logo from '../common/components/Logo.jsx';

const links = [
  ['/admin', 'Dashboard', '▦', null, true],
  ['/admin/orders', 'Orders', '☰', 'orders.manage'],
  ['/admin/products', 'Products', '◧', 'products.manage'],
  ['/admin/categories', 'Categories', '⌥', 'categories.manage'],
  ['/admin/users', 'Users', '☺', 'users.manage'],
  ['/admin/roles', 'Roles', '⚿', 'roles.manage'],
  ['/admin/carts', 'Carts', '▤', 'carts.view'],
];

export default function AdminLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="admin">
      <header className="admin-topbar">
        <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">☰</button>
        <Logo />
        <div className="avatar sm">{user.name[0].toUpperCase()}</div>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`admin-side ${open ? 'open' : ''}`}>
        <Logo light />
        <span className="side-label">Manage</span>
        <nav>
          {links.filter(([, , , perm]) => !perm || can(user, perm)).map(([to, label, icon, , end]) => (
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
