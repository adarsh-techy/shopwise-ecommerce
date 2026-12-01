import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logout, selectUser } from '../features/auth/authSlice';
import { selectCartCount } from '../features/cart/cartSlice';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { isAdmin } from '../common/utils/access';
import Logo from '../common/components/Logo.jsx';
import { ProductThumb } from '../common/components/ui.jsx';
import { cn } from '../common/utils/cn';
import { FiChevronDown, FiGrid, FiLogOut, FiMenu, FiPackage, FiRotateCcw, FiSearch, FiShield, FiShoppingBag, FiShoppingCart, FiTruck, FiUser, FiX } from 'react-icons/fi';

const env = import.meta.env;
const STORE = {
  promo: env.VITE_STORE_PROMO || '',
  tagline: env.VITE_STORE_TAGLINE || '',
  email: env.VITE_STORE_EMAIL || '',
  phone: env.VITE_STORE_PHONE || '',
};

const ICON = { size: 22, strokeWidth: 1.8, 'aria-hidden': true };

const CONTAINER = 'mx-auto max-w-[1180px] px-6 max-lg:px-5 max-xs:px-3.5';
const TOP_ICON = 'relative flex flex-col items-center gap-px rounded-[10px] border-0 bg-transparent px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:bg-slate-100 hover:no-underline max-[520px]:px-2';
const TOP_LABEL = 'text-muted max-[520px]:hidden';
const FOOT_LINK = 'block py-1 text-slate-400 hover:text-white hover:no-underline';
const FOOT_HEAD = 'mb-3 text-sm text-white';
const navLink = ({ isActive }) =>
  cn('rounded-[9px] px-3.5 py-2 text-sm font-semibold hover:no-underline', isActive ? 'bg-primary-soft text-primary' : 'text-body hover:bg-slate-100');
const CAT_CHIP = 'group/chip flex w-[84px] shrink-0 flex-col items-center gap-[5px] text-body no-underline! max-[520px]:w-[74px]';
const CAT_CIRCLE = 'grid size-[52px] place-items-center overflow-hidden rounded-full border-2 border-transparent bg-white p-0.5 transition-[border-color,transform] duration-150 group-hover/chip:-translate-y-px group-hover/chip:border-primary max-[520px]:size-12';
const CAT_LABEL = 'block w-full truncate text-center text-xs font-semibold';
const MENU_ITEM = 'flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-3 py-2 text-left text-[13.5px] font-medium text-body hover:bg-slate-100 hover:text-ink hover:no-underline';

const perks = [
  ['Free delivery', 'On every order, tracked to your door', FiTruck],
  ['Easy cancellation', 'Cancel any time while pending', FiRotateCcw],
  ['Secure checkout', 'Prices and stock checked on the server', FiShield],
  ['Live stock', 'What you see is what we have', FiPackage],
];

function AccountMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" className={TOP_ICON} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label="Account menu">
        <span className="relative">
          <FiUser {...ICON} />
        </span>
        <span className={cn(TOP_LABEL, 'inline-flex items-center gap-0.5')}>Account <FiChevronDown size={11} /></span>
      </button>
      {open && (
        <div role="menu" className="absolute top-[calc(100%+8px)] right-0 z-30 w-64 animate-pop-in rounded-2xl border border-line bg-white p-1.5 shadow-pop">
          <div className="flex items-center gap-3 border-b border-slate-100 px-3 pt-2 pb-3">
            <span className="avatar size-9 text-sm">{(user.name || '?')[0].toUpperCase()}</span>
            <span className="min-w-0">
              <strong className="block truncate text-sm text-ink">{user.name}</strong>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
          </div>
          <div className="grid gap-0.5 pt-1.5">
            <Link to="/profile" role="menuitem" className={MENU_ITEM}><FiUser size={15} /> My account</Link>
            <Link to="/orders" role="menuitem" className={MENU_ITEM}><FiShoppingBag size={15} /> My orders</Link>
            {isAdmin(user) && <Link to="/admin" role="menuitem" className={MENU_ITEM}><FiGrid size={15} /> Admin panel</Link>}
            <button type="button" role="menuitem" className={cn(MENU_ITEM, 'text-danger hover:bg-red-50 hover:text-danger')} onClick={onLogout}><FiLogOut size={15} /> Log out</button>
          </div>
        </div>
      )}
    </div>
  );
}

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
    <div>
      {STORE.promo && <div className="bg-[linear-gradient(90deg,#312e81,#4f46e5,#7c3aed)] px-4 py-[7px] text-center text-[13px] font-semibold tracking-[0.01em] text-indigo-100 max-[520px]:text-xs">{STORE.promo}</div>}
      <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur-[8px]">
        <div className={cn(CONTAINER, 'flex h-[68px] items-center gap-[22px] max-md:h-auto max-md:flex-wrap max-md:gap-2.5 max-md:py-2.5')}>
          {user && <button className="icon-btn hidden max-md:inline-block max-md:text-lg" onClick={() => setMenu(!menu)} aria-label="Menu">{menu ? <FiX size={20} /> : <FiMenu size={20} />}</button>}
          <Logo />
          {user && (
          <nav
            className={cn(
              'flex flex-initial gap-1 max-md:absolute max-md:top-full max-md:right-0 max-md:left-0 max-md:hidden max-md:flex-col max-md:border-b max-md:border-line max-md:bg-white max-md:px-5 max-md:pt-2.5 max-md:pb-3.5 max-md:shadow-[0_10px_20px_rgba(15,23,42,0.06)]',
              menu && 'max-md:z-20 max-md:flex'
            )}
          >
            {user && <NavLink to="/orders" className={navLink}>My orders</NavLink>}
            {isAdmin(user) && <NavLink to="/admin" className={navLink}>Admin</NavLink>}
          </nav>
          )}
          <form
            className="flex max-w-[520px] flex-1 items-center gap-2.5 rounded-full border border-transparent bg-slate-100 px-4 text-muted transition-all focus-within:border-primary focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(79,70,229,0.12)] max-lg:max-w-[320px] max-md:order-3 max-md:max-w-none max-md:flex-[1_0_100%]"
            onSubmit={search}
            role="search"
          >
            <FiSearch size={18} aria-hidden />
            <input className="border-0 bg-transparent px-0 py-2.5 focus:ring-0" placeholder="Search products or SKU" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search" />
          </form>
          <div className="ml-auto flex items-center gap-1.5 whitespace-nowrap max-md:order-2">
            {user ? (
              <AccountMenu
                user={user}
                onLogout={() => {
                  dispatch(logout());
                  navigate('/');
                }}
              />
            ) : (
              <Link to="/login" className={TOP_ICON} aria-label="Log in">
                <FiUser {...ICON} />
                <span className={TOP_LABEL}>Log in</span>
              </Link>
            )}
            <Link to="/cart" className={TOP_ICON} aria-label={count ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart'}>
              <FiShoppingCart {...ICON} />
              {count > 0 && <b className="absolute top-0 right-1 grid h-[18px] min-w-[18px] place-items-center rounded-[9px] bg-primary px-1 text-[11px] font-bold text-white">{count}</b>}
              <span className={TOP_LABEL}>Cart</span>
            </Link>
          </div>
        </div>
      </header>
        {tree.length > 0 && (
          <div className="border-b border-line bg-white">
            <div className={cn(CONTAINER, 'flex gap-1 overflow-x-auto pt-2.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden')}>
              <Link to="/" className={CAT_CHIP}>
                <span className={cn(CAT_CIRCLE, 'bg-primary-soft text-sm font-extrabold text-primary', activeCategory === '' && '-translate-y-px border-primary')}>All</span>
                <small className={cn(CAT_LABEL, activeCategory === '' && 'text-primary')}>Everything</small>
              </Link>
              {tree.map((c) => (
                <Link key={c._id} to={`/?category=${c._id}`} className={CAT_CHIP}>
                  <span className={cn(CAT_CIRCLE, activeCategory === c._id && '-translate-y-px border-primary')}>
                    <ProductThumb name={c.name} category={c.name} image={c.image} size="xs" className="size-full rounded-full" iconClassName="size-[55%]" />
                  </span>
                  <small className={cn(CAT_LABEL, activeCategory === c._id && 'text-primary')} title={c.name}>{c.name}</small>
                </Link>
              ))}
            </div>
          </div>
        )}

      <main className={cn(CONTAINER, 'min-h-[55vh] pt-[26px] pb-[50px] max-md:pt-5 max-md:pb-10')}>
        <Outlet />
      </main>

      <section className="mt-[30px] border-t border-line bg-white">
        <div className={cn(CONTAINER, 'grid grid-cols-4 gap-[18px] py-[22px] max-md:grid-cols-2 max-md:gap-3.5 max-md:py-4')}>
          {perks.map(([title, hint, PerkIcon]) => (
            <div key={title} className="flex items-center gap-3">
              <span className="grid size-[42px] shrink-0 place-items-center rounded-xl bg-primary-soft text-primary max-md:size-9"><PerkIcon {...ICON} /></span>
              <div className="min-w-0"><strong className="block text-sm text-ink max-md:text-[13px]">{title}</strong><small className="text-[12.5px] text-muted max-[520px]:hidden">{hint}</small></div>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-ink pt-11 text-left text-sm text-slate-400 max-md:pt-8">
        <div className={cn(CONTAINER, 'grid grid-cols-[1.6fr_1fr_1fr_1fr] gap-9 max-lg:grid-cols-3 max-lg:gap-x-6 max-lg:gap-y-7 max-[560px]:grid-cols-2 max-[560px]:text-[13px]')}>
          <div className="max-lg:col-span-full">
            <Logo light />
            {STORE.tagline && <p className="mt-2.5 mb-0 max-w-[300px]">{STORE.tagline}</p>}
            {(STORE.email || STORE.phone) && (
              <div className="mt-3.5 grid gap-1 text-[13.5px]">
                {STORE.email && <a href={`mailto:${STORE.email}`} className="text-slate-400 hover:text-white">{STORE.email}</a>}
                {STORE.phone && <a href={`tel:${STORE.phone.replace(/[^\d+]/g, '')}`} className="text-slate-400 hover:text-white">{STORE.phone}</a>}
              </div>
            )}
          </div>
          <div>
            <h5 className={FOOT_HEAD}>Shop</h5>
            {tree.slice(0, 6).map((c) => <Link key={c._id} to={`/?category=${c._id}`} className={FOOT_LINK}>{c.name}</Link>)}
            <Link to="/" className={FOOT_LINK}>All products</Link>
          </div>
          <div>
            <h5 className={FOOT_HEAD}>Account</h5>
            <Link to="/orders" className={FOOT_LINK}>Track orders</Link>
            <Link to="/cart" className={FOOT_LINK}>Cart</Link>
            <Link to="/profile" className={FOOT_LINK}>Profile</Link>
            <Link to="/login" className={FOOT_LINK}>Log in</Link>
          </div>
          <div>
            <h5 className={FOOT_HEAD}>Help</h5>
            <Link to="/" className={FOOT_LINK}>Shipping and returns</Link>
            <Link to="/" className={FOOT_LINK}>FAQ</Link>
            <Link to="/" className={FOOT_LINK}>Contact us</Link>
            <Link to="/" className={FOOT_LINK}>Privacy and terms</Link>
          </div>
        </div>
        <div className="mx-auto mt-[34px] flex max-w-[1180px] flex-wrap justify-between gap-x-3 gap-y-1 border-t border-slate-800 px-6 py-[18px] text-[13px] max-lg:px-5 max-md:mt-7 max-xs:px-3.5 max-xs:text-xs">
          <span>&copy; {new Date().getFullYear()} Shopwise. All rights reserved.</span>
          <span>Prices in INR, taxes included</span>
        </div>
      </footer>
    </div>
  );
}
