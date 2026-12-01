import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  FiArrowLeft, FiCalendar, FiClock, FiMail, FiMapPin, FiPhone, FiShoppingBag, FiTrendingUp, FiAward,
} from 'react-icons/fi';
import { useAppDispatch } from '../app/hooks';
import { setUserActive } from '../features/users/usersSlice';
import { api } from '../common/api/client';
import { PAYMENT_METHODS } from '../common/constants';
import { dateTime, isNotFound, money, shortId, timeAgo } from '../common/utils/format';
import { StatusBadge } from '../common/components/ui.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';
import NotFound from '../pages/NotFound.jsx';

const CARD = 'card p-5 max-md:p-4';
const CARD_TITLE = 'mb-4 flex items-center gap-2 text-[12.5px] font-bold tracking-[0.06em] text-muted uppercase';
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon size={18} /></span>
      <div className="min-w-0">
        <p className="m-0 text-xs font-semibold text-muted">{label}</p>
        <p className="m-0 truncate text-[17px] font-bold text-ink tabular-nums">{value}</p>
        {hint && <p className="m-0 truncate text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export default function ClientDetail() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { state } = useLocation();
  const preview = state?.client?._id === id ? { ...state.client, orders: null, topProducts: null } : null;
  const [client, setClient] = useState(preview);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setClient((c) => (c?._id === id ? c : null));
    setMissing(false);
    api
      .get(`/clients/${id}`)
      .then((r) => setClient(r.data))
      .catch((e) => (isNotFound(e) ? setMissing(true) : toast.error(e)));
  }, [id, toast]);

  async function toggle() {
    const turnOn = !client.isActive;
    setBusy(true);
    try {
      await toast.promise(dispatch(setUserActive({ id: client._id, isActive: turnOn })).unwrap(), {
        loading: 'Saving…',
        success: turnOn ? `${client.name} can log in again` : `${client.name} can no longer log in`,
        error: 'Could not update the client',
      });
      setClient((c) => ({ ...c, isActive: turnOn }));
    } catch {
    } finally {
      setBusy(false);
    }
  }

  if (missing) return <NotFound admin title="Client not found" message="This client does not exist, or the account belongs to an admin." />;
  if (!client) {
    return (
      <div className="grid gap-5">
        <div className="sk h-32 rounded-2xl" />
        <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="sk h-20 rounded-card" />)}</div>
        <div className="sk h-72 rounded-card" />
      </div>
    );
  }

  const { stats } = client;
  const avg = !client.orders ? null : stats.orders ? stats.spent / Math.max(1, client.orders.filter((o) => o.status !== 'cancelled').length) : 0;

  return (
    <div className="grid gap-5">
      <Link to="/admin/clients" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary hover:no-underline">
        <FiArrowLeft size={15} /> All clients
      </Link>

      <header className="card flex flex-wrap items-center gap-5 px-6 py-5 max-md:px-4">
        <span className="avatar size-16 text-[26px]">{(client.name || '?')[0].toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="m-0 truncate text-[24px] max-md:text-[20px]">{client.name}</h2>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', client.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')}>
              <span className={cn('size-1.5 rounded-full', client.isActive ? 'bg-green-500' : 'bg-red-500')} />
              {client.isActive ? 'Active' : 'Deactivated'}
            </span>
          </div>
          <p className="mt-1.5 mb-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
            <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 text-muted hover:text-primary"><FiMail size={13} /> {client.email}</a>
            {client.phone && <a href={`tel:${client.phone}`} className="inline-flex items-center gap-1.5 text-muted hover:text-primary"><FiPhone size={13} /> {client.phone}</a>}
            <span className="inline-flex items-center gap-1.5"><FiCalendar size={13} /> Client since {day(client.createdAt)}</span>
          </p>
        </div>
        <button type="button" className={cn('btn', client.isActive ? 'btn-ghost btn-danger' : 'btn-soft')} onClick={toggle} disabled={busy}>
          {client.isActive ? 'Deactivate account' : 'Activate account'}
        </button>
      </header>

      <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:gap-2.5">
        <Stat icon={FiShoppingBag} label="Orders" value={stats.orders} hint={stats.open ? `${stats.open} still open` : 'None open'} />
        <Stat icon={FiTrendingUp} label="Total spent" value={money(stats.spent)} hint="Cancelled orders excluded" />
        <Stat icon={FiAward} label="Average order" value={avg === null ? '…' : money(Math.round(avg))} />
        <Stat icon={FiClock} label="Last order" value={stats.lastOrderAt ? timeAgo(stats.lastOrderAt) : 'Never'} hint={stats.lastOrderAt ? day(stats.lastOrderAt) : 'No orders yet'} />
      </div>

      <div className="grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] items-start gap-5 max-lg:grid-cols-1">
        <section className={cn(CARD, 'min-w-0')}>
          <h3 className={CARD_TITLE}><FiShoppingBag size={15} /> Orders <span className="font-semibold text-slate-400">· {client.orders ? client.orders.length : stats.orders}</span></h3>
          {!client.orders ? (
            <div className="grid gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="sk h-11 w-full" />)}</div>
          ) : client.orders.length === 0 ? (
            <p className="m-0 py-10 text-center text-sm text-muted">{client.name} has not ordered anything yet.</p>
          ) : (
            <div className="max-h-[480px] overflow-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[520px] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr className="text-[11.5px] font-semibold tracking-[0.05em] text-muted uppercase">
                    {['Order', 'Date', 'Items', 'Payment', 'Status', 'Total'].map((h, i) => (
                      <th key={h || i} className={cn('sticky top-0 border-b border-line bg-slate-50 px-3 py-2.5 text-left font-semibold', h === 'Total' && 'text-right', h === 'Items' && 'text-center')}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {client.orders.map((o) => (
                    <tr key={o._id} className="cursor-pointer transition-colors hover:bg-indigo-50/40" onClick={() => navigate(`/admin/orders/${o._id}`)}>
                      <td className="border-b border-slate-100 px-3 py-3 font-semibold text-ink">{shortId(o._id)}</td>
                      <td className="border-b border-slate-100 px-3 py-3 text-xs whitespace-nowrap text-muted" title={dateTime(o.createdAt)}>{day(o.createdAt)}</td>
                      <td className="border-b border-slate-100 px-3 py-3 text-center tabular-nums">{o.units}</td>
                      <td className="border-b border-slate-100 px-3 py-3 text-xs whitespace-nowrap text-muted">{(PAYMENT_METHODS.find((m) => m.value === o.paymentMethod)?.label || o.paymentMethod).replace(' on delivery', '')}</td>
                      <td className="border-b border-slate-100 px-3 py-3"><StatusBadge status={o.status} /></td>
                      <td className="border-b border-slate-100 px-3 py-3 text-right font-semibold whitespace-nowrap text-ink tabular-nums">{money(o.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid min-w-0 gap-5">
          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiMapPin size={15} /> Saved address</h3>
            <p className="m-0 text-sm leading-relaxed whitespace-pre-line text-ink">{client.address || <span className="text-muted">No address saved</span>}</p>
          </section>

          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiAward size={15} /> Favourite products</h3>
            {!client.topProducts ? (
              <div className="grid gap-2">{[0, 1, 2].map((i) => <div key={i} className="sk h-9 w-full" />)}</div>
            ) : client.topProducts.length === 0 ? (
              <p className="m-0 text-sm text-muted">Nothing bought yet.</p>
            ) : (
              <ol className="m-0 grid list-none gap-0 p-0">
                {client.topProducts.map((p, i) => (
                  <li key={p._id} className="flex items-center gap-3 border-b border-slate-100 py-2.5 last:border-b-0">
                    <span className="grid size-6 shrink-0 place-items-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm text-ink">{p.name}</strong>
                      <span className="text-xs text-muted">{plural(p.sold, 'unit')}</span>
                    </span>
                    <span className="text-sm font-semibold text-ink tabular-nums">{money(p.spent)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
