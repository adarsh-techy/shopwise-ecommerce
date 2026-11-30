import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logout } from '../features/auth/authSlice';
import { selectCartCount } from '../features/cart/cartSlice';
import { selectUser } from '../features/auth/authSlice';

export default function StoreLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const count = useAppSelector(selectCartCount);
  const navigate = useNavigate();
  const location = useLocation();
  const [menu, setMenu] = useState(false);

  useEffect(() => setMenu(false), [location.pathname]);

  return (
    <div className="store">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">S</span>
            Shopwise
          </Link>
          <button className="icon-btn nav-toggle" onClick={() => setMenu(!menu)} aria-label="Menu">{menu ? '✕' : '☰'}</button>
          <nav className={`nav ${menu ? 'open' : ''}`}>
            <NavLink to="/" end>Shop</NavLink>
            {user && <NavLink to="/orders">My orders</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <div className="topbar-actions">
            <Link to="/cart" className="cart-link">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
              </svg>
              {count > 0 && <span className="cart-count">{count}</span>}
            </Link>
            {user ? (
              <div className="user-menu">
                <Link to="/profile" className="avatar" title="Profile">
                  {user.name[0].toUpperCase()}
                </Link>
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    dispatch(logout());
                    navigate('/');
                  }}
                >
                  Log out
                </button>
              </div>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">Log in</Link>
                <Link to="/register" className="btn btn-primary">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="container main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <div className="brand"><span className="brand-mark">S</span>Shopwise</div>
            <p>A small demo storefront built on the e-commerce REST API.</p>
          </div>
          <div>
            <h5>Shop</h5>
            <Link to="/">All products</Link>
            <Link to="/cart">Cart</Link>
            <Link to="/orders">My orders</Link>
          </div>
          <div>
            <h5>Account</h5>
            <Link to="/profile">Profile</Link>
            <Link to="/login">Log in</Link>
            <Link to="/register">Sign up</Link>
          </div>
        </div>
        <div className="container footer-base">Demo project, no real payments or deliveries.</div>
      </footer>
    </div>
  );
}
