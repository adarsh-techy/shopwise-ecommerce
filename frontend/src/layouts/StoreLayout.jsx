import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logout, selectUser } from '../features/auth/authSlice';
import { selectCartCount } from '../features/cart/cartSlice';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { isStaff } from '../common/utils/access';
import Logo from '../common/components/Logo.jsx';
import { ProductThumb } from '../common/components/ui.jsx';

const Icon = ({ children }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const perks = [
  ['Free delivery', 'On every order, tracked to your door', <path key="a" d="M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a1.5 1.5 0 1 0 0-.01M17 19a1.5 1.5 0 1 0 0-.01" />],
  ['Easy cancellation', 'Cancel any time while pending', <path key="a" d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" />],
  ['Secure checkout', 'Prices and stock checked on the server', <path key="a" d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4" />],
  ['Live stock', 'What you see is what we have', <path key="a" d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10" />],
];

export default function StoreLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const count = useAppSelector(selectCartCount);
  const tree = useAppSelector((s) => s.categories.tree) || [];
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [menu, setMenu] = useState(false);
  const [term, setTerm] = useState('');

  useEffect(() => setMenu(false), [location.pathname]);
  useEffect(() => {
    dispatch(fetchCategoryTree());
  }, [dispatch]);
  useEffect(() => {
    setTerm(location.pathname === '/' ? params.get('search') || '' : '');
  }, [location.pathname, params]);

  const activeCategory = location.pathname === '/' ? params.get('category') || '' : null;

  function search(e) {
    e.preventDefault();
    navigate(term.trim() ? `/?search=${encodeURIComponent(term.trim())}` : '/');
  }

  return (
    <div className="store">
      <div className="promo">Free delivery on every order. Demo store, no real payments.</div>
      <header className="topbar">
        <div className="container topbar-inner">
          <button className="icon-btn nav-toggle" onClick={() => setMenu(!menu)} aria-label="Menu">{menu ? '✕' : '☰'}</button>
          <Logo />
          <nav className={`nav ${menu ? 'open' : ''}`}>
            <NavLink to="/" end>Shop</NavLink>
            {user && <NavLink to="/orders">My orders</NavLink>}
            {isStaff(user) && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <form className="top-search" onSubmit={search} role="search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input placeholder="Search products or SKU" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search" />
          </form>
          <div className="topbar-actions">
            {user ? (
              <Link to="/profile" className="top-icon">
                <Icon><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></Icon>
                <span>Account</span>
              </Link>
            ) : (
              <Link to="/login" className="top-icon">
                <Icon><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></Icon>
                <span>Login</span>
              </Link>
            )}
            {user && (
              <button
                className="top-icon"
                onClick={() => {
                  dispatch(logout());
                  navigate('/');
                }}
              >
                <Icon><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" /></Icon>
                <span>Log out</span>
              </button>
            )}
            <Link to="/cart" className="top-icon">
              <Icon>
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
              </Icon>
              {count > 0 && <b className="cart-count">{count}</b>}
              <span>Cart</span>
            </Link>
          </div>
        </div>
        {tree.length > 0 && (
          <div className="cat-strip">
            <div className="container cat-strip-inner">
              <Link to="/" className={`cat-chip ${activeCategory === '' ? 'active' : ''}`}>
                <span className="cat-circle all">All</span>
                <small>Everything</small>
              </Link>
              {tree.map((c) => (
                <Link key={c._id} to={`/?category=${c._id}`} className={`cat-chip ${activeCategory === c._id ? 'active' : ''}`}>
                  <span className="cat-circle"><ProductThumb name={c.name} category={c.name} size="xs" /></span>
                  <small>{c.name}</small>
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="container main">
        <Outlet />
      </main>

      <section className="perk-band">
        <div className="container perk-band-grid">
          {perks.map(([title, hint, path]) => (
            <div key={title}>
              <span className="perk-ico"><Icon>{path}</Icon></span>
              <div><strong>{title}</strong><small>{hint}</small></div>
            </div>
          ))}
        </div>
      </section>

      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <Logo />
            <p>Everyday electronics, home and books, with prices and stock checked on the server.</p>
            <div className="footer-contact">
              <span>support@shopwise.example</span>
              <span>+91 00000 00000</span>
            </div>
          </div>
          <div>
            <h5>Shop</h5>
            {tree.slice(0, 6).map((c) => <Link key={c._id} to={`/?category=${c._id}`}>{c.name}</Link>)}
            <Link to="/">All products</Link>
          </div>
          <div>
            <h5>Account</h5>
            <Link to="/orders">Track orders</Link>
            <Link to="/cart">Cart</Link>
            <Link to="/profile">Profile</Link>
            <Link to="/login">Log in</Link>
          </div>
          <div>
            <h5>Help</h5>
            <Link to="/">Shipping and returns</Link>
            <Link to="/">FAQ</Link>
            <Link to="/">Contact us</Link>
            <Link to="/">Privacy and terms</Link>
          </div>
        </div>
        <div className="container footer-base">
          <span>&copy; {new Date().getFullYear()} Shopwise. All rights reserved.</span>
          <span>Prices in INR, taxes included</span>
        </div>
      </footer>
    </div>
  );
}
