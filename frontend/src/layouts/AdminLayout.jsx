import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logout, selectUser } from '../features/auth/authSlice';
import { fetchRecentNotifications } from '../features/notifications/notificationsSlice';
import Logo from '../common/components/Logo.jsx';
import { cn } from '../common/utils/cn';
import NotificationBell from '../common/components/NotificationBell.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { FiActivity, FiArrowLeft, FiBell, FiChevronRight, FiUser, FiFolder, FiGrid, FiMenu, FiPackage, FiShoppingBag, FiShield, FiShoppingCart, FiUsers } from 'react-icons/fi';

const POLL_MS = 30000;
const SIDE_LINK = 'flex items-center gap-3 rounded-lg px-3 py-2 text-[14.5px] font-medium text-zinc-400 transition-colors duration-[120ms] hover:text-white hover:no-underline';

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 60000 - (Date.now() % 60000));
    };
    timer = setTimeout(tick, 60000 - (Date.now() % 60000));
    return () => clearTimeout(timer);
  }, []);
  return (
    <time className="flex items-center gap-2 border-r border-line pr-3.5 text-[13px] whitespace-nowrap tabular-nums max-md:pr-2.5 max-md:text-xs" dateTime={now.toISOString()}>
      <span className="text-muted max-md:hidden">{now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
      <span className="font-bold text-ink uppercase">{now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
    </time>
  );
}

const sections = [
  ['Overview', [
    ['/admin', 'Dashboard', FiGrid, true],
    ['/admin/notifications', 'Notifications', FiBell],
  ]],
  ['Sales', [
    ['/admin/orders', 'Orders', FiShoppingBag],
    ['/admin/carts', 'Carts', FiShoppingCart],
  ]],
  ['Catalogue', [
    ['/admin/products', 'Products', FiPackage],
    ['/admin/categories', 'Categories', FiFolder],
  ]],
  ['Customers', [
    ['/admin/clients', 'Clients', FiUsers],
  ]],
  ['Team', [
    ['/admin/users', 'Admin users', FiShield],
    ['/admin/audit', 'Audit log', FiActivity],
    ['/admin/profile', 'My profile', FiUser],
  ]],
];

export default function AdminLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const toast = useToast();
  const { recent, unread, loaded } = useAppSelector((s) => s.notifications);
  const seen = useRef(null);

  useEffect(() => {
    const poll = () => dispatch(fetchRecentNotifications());
    poll();
    const timer = setInterval(() => document.visibilityState === 'visible' && poll(), POLL_MS);
    window.addEventListener('focus', poll);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', poll);
    };
  }, [dispatch]);

  useEffect(() => {
    if (!loaded) return;
    if (seen.current) {
      recent
        .filter((n) => !n.read && !seen.current.has(n._id))
        .reverse()
        .forEach((n) => (n.type === 'order_cancelled' ? toast.warning : toast.info)(n.message, n.title));
    }
    seen.current = new Set(recent.map((n) => n._id));
  }, [recent, loaded, toast]);

  const logOut = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <div className="grid min-h-screen grid-cols-[216px_1fr] max-md:grid-cols-1 max-md:grid-rows-[auto_1fr] max-md:content-start">
      {open && <div className="fixed inset-0 z-40 hidden bg-slate-900/50 max-md:block" onClick={() => setOpen(false)} />}
      <aside className={cn('sticky top-0 flex h-screen flex-col bg-black px-3 py-5 text-zinc-400 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:h-auto max-md:w-[240px] max-md:-translate-x-full max-md:overflow-y-auto max-md:transition-transform max-md:duration-200', open && 'max-md:translate-x-0 max-md:shadow-[0_0_40px_rgba(0,0,0,0.4)]')}>
        <Logo light className="px-2 pb-6" />
        <nav className="-mx-1 grid min-h-0 flex-1 content-start gap-5 overflow-y-auto px-1" aria-label="Admin">
          {sections.map(([heading, items]) => (
            <div key={heading}>
              <p className="m-0 px-3 pb-1.5 text-[11px] font-semibold tracking-[0.1em] text-zinc-600 uppercase">{heading}</p>
              <div className="grid gap-0.5">
                {items.map(([to, label, NavIcon, end]) => (
                  <NavLink key={to} to={to} end={end} className={({ isActive }) => cn(SIDE_LINK, isActive && 'font-bold text-indigo-300 hover:text-indigo-300')}>
                    <span className="inline-grid w-5 place-items-center opacity-90"><NavIcon size={16} /></span>
                    {label}
                    {to === '/admin/notifications' && unread > 0 && <b className="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-px text-center text-[11px] font-bold text-white">{unread > 99 ? '99+' : unread}</b>}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-4 grid gap-2.5 border-t border-zinc-800 pt-4">
          <NavLink to="/" className={SIDE_LINK}><FiArrowLeft size={14} /> View storefront</NavLink>
          <NavLink
            to="/admin/profile"
            title="My profile and password"
            className={({ isActive }) => cn('group flex min-w-0 items-center gap-2.5 rounded-xl bg-zinc-900 p-2.5 text-white ring-1 ring-transparent transition-colors hover:bg-zinc-800 hover:no-underline', isActive && 'ring-indigo-400/60')}
          >
            <div className="avatar">{user.name[0].toUpperCase()}</div>
            <div className="flex min-w-0 flex-1 flex-col">
              <strong className="truncate text-sm">{user.name}</strong>
              <small className="truncate text-xs text-zinc-400">{user.email}</small>
            </div>
            <FiChevronRight size={14} className="shrink-0 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-300" />
          </NavLink>
          <button className="rounded-[10px] border border-zinc-800 bg-transparent p-2 text-sm text-zinc-300 hover:border-red-500 hover:text-red-300" onClick={logOut}>Log out</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3.5 border-b border-line bg-white/90 px-9 backdrop-blur-[10px] max-md:h-[58px] max-md:gap-2.5 max-md:px-4">
          <button className="icon-btn hidden max-md:inline-grid max-md:text-xl" onClick={() => setOpen(true)} aria-label="Open menu"><FiMenu size={20} /></button>
          <div className="hidden max-md:block"><Logo className="text-[17px]" /></div>
          <div className="ml-auto flex items-center gap-3.5">
            <Clock />
            <NotificationBell />
          </div>
        </header>
        <main className="min-w-0 px-9 pt-7 pb-[60px] max-lg:px-6 max-lg:pb-[50px] max-md:px-4 max-md:pt-5 max-md:pb-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
