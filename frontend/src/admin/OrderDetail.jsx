import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  FiArrowLeft, FiCalendar, FiCheckCircle, FiClock, FiCopy, FiCreditCard, FiHash, FiMail, FiMapPin,
  FiPackage, FiPhone, FiShoppingBag, FiUser, FiXCircle,
} from 'react-icons/fi';
import { api } from '../common/api/client';
import { NEXT_STATUS, PAYMENT_METHODS } from '../common/constants';
import { dateTime, isNotFound, money, shortId, timeAgo } from '../common/utils/format';
import { ProductThumb, StatusBadge } from '../common/components/ui.jsx';
import { OrderProgress, OrderTimeline } from '../common/components/OrderStatus.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';
import NotFound from '../pages/NotFound.jsx';
import { MoveButtons, useMoveOrder } from './Orders.jsx';

const CARD = 'card p-5 max-md:p-4';
const CARD_TITLE = 'mb-4 flex items-center gap-2 text-[12.5px] font-bold tracking-[0.06em] text-muted uppercase';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Row({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm [&+&]:border-t [&+&]:border-slate-100">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 text-right font-medium wrap-anywhere text-ink">{children}</span>
    </div>
  );
}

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

function StockNote({ info }) {
  if (!info) return <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">Removed from store</span>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {info.status !== 'active' && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">Hidden</span>}
      <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-semibold', info.stock === 0 ? 'bg-red-50 text-red-700' : info.stock <= 5 ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-700')}>
        {info.stock === 0 ? 'Out of stock' : `${info.stock} in stock`}
      </span>
    </span>
  );
}

function ProductCell({ item, info }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductThumb name={item.name} image={info?.image} size="xs" className="size-11 shrink-0 rounded-[10px]" />
      <div className="min-w-0">
        {info ? (
          <Link to={`/admin/products/${item.product}/edit`} className="line-clamp-2 font-semibold text-ink hover:text-primary">{item.name}</Link>
        ) : (
          <span className="line-clamp-2 font-semibold text-ink">{item.name}</span>
        )}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span>SKU {item.sku}</span>
          <StockNote info={info} />
        </div>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="grid gap-5">
      <div className="sk h-28 rounded-2xl" />
      <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="sk h-20 rounded-card" />)}</div>
      <div className="grid grid-cols-[1.6fr_1fr] gap-5 max-lg:grid-cols-1">
        <div className="sk h-80 rounded-card" />
        <div className="sk h-80 rounded-card" />
      </div>
    </div>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const move = useMoveOrder();
  const { state } = useLocation();
  const preview = state?.order?._id === id ? state.order : null;
  const [order, setOrder] = useState(preview);
  const [missing, setMissing] = useState(false);

  const load = () =>
    api
      .get(`/orders/${id}`)
      .then((r) => setOrder(r.data))
      .catch((e) => (isNotFound(e) ? setMissing(true) : toast.error(e)));

  useEffect(() => {
    setOrder((o) => (o?._id === id ? o : null));
    setMissing(false);
    load();
  }, [id]);

  async function onMove(orderId, to) {
    const updated = await move(orderId, to);
    if (updated) load();
  }

  const copy = (text, what) => navigator.clipboard?.writeText(text).then(() => toast.success(`${what} copied`));

  if (missing) {
    return <NotFound admin title="Order not found" message={`There is no order ${shortId(id)}. It may have been removed, or the link is wrong.`} />;
  }
  if (!order) return <Loading />;

  const units = order.items.reduce((n, i) => n + i.quantity, 0);
  const subtotal = order.items.reduce((n, i) => n + i.lineTotal, 0);
  const payment = PAYMENT_METHODS.find((m) => m.value === order.paymentMethod);
  const info = order.productInfo || {};
  const stats = order.customerStats;
  const user = order.user;
  const final = NEXT_STATUS[order.status].length === 0;
  const online = order.paymentMethod === 'razorpay';
  const ONLINE_STATE = {
    paid: { text: 'Paid online', cls: 'text-success' },
    refunded: { text: 'Refunded', cls: 'text-muted' },
    failed: { text: 'Payment failed', cls: 'text-danger' },
    pending: { text: order.status === 'cancelled' ? 'Not paid' : 'Awaiting payment', cls: order.status === 'cancelled' ? 'text-muted' : 'text-warning' },
  };
  const paymentState = online
    ? ONLINE_STATE[order.payment?.status] || ONLINE_STATE.pending
    : order.status === 'cancelled'
      ? { text: 'Not charged', cls: 'text-muted' }
      : order.status === 'delivered'
        ? { text: 'Collected on delivery', cls: 'text-success' }
        : { text: 'Due on delivery', cls: 'text-warning' };

  return (
    <div className="grid gap-5">
      <Link to="/admin/orders" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary hover:no-underline">
        <FiArrowLeft size={15} /> All orders
      </Link>

      <header className="card flex flex-wrap items-center justify-between gap-4 px-6 py-5 max-md:px-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="m-0 text-[24px] max-md:text-[20px]">Order {shortId(order._id)}</h2>
            <StatusBadge status={order.status} className="px-3 py-1 text-[13px]" />
          </div>
          <p className="mt-1.5 mb-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5"><FiCalendar size={13} /> Placed {dateTime(order.createdAt)}</span>
            <span className="inline-flex items-center gap-1.5"><FiClock size={13} /> Updated {timeAgo(order.updatedAt)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {final ? (
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold', order.status === 'cancelled' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700')}>
              {order.status === 'cancelled' ? <FiXCircle size={15} /> : <FiCheckCircle size={15} />}
              {order.status === 'cancelled' ? 'Order cancelled' : 'Order completed'}
            </span>
          ) : (
            <>
              <span className="mr-1 text-xs font-semibold text-muted max-sm:w-full">Move to</span>
              <MoveButtons order={order} onMove={onMove} size="md" />
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:gap-2.5">
        <Stat icon={FiShoppingBag} label="Order total" value={money(order.totalAmount)} hint="Delivery free" />
        <Stat icon={FiPackage} label="Items" value={plural(units, 'unit')} hint={plural(order.items.length, 'product')} />
        <Stat icon={FiCreditCard} label="Payment" value={payment?.label || order.paymentMethod} hint={paymentState.text} />
        <Stat icon={FiUser} label="Customer" value={user?.name || 'Deleted user'} hint={stats ? `${plural(stats.orders, 'order')} so far` : undefined} />
      </div>

      <section className={CARD}>
        <h3 className={CARD_TITLE}>Progress</h3>
        <OrderProgress status={order.status} history={order.statusHistory} />
      </section>

      <div className="grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] items-start gap-5 max-lg:grid-cols-1">
        <div className="grid min-w-0 gap-5">
          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiPackage size={15} /> Items <span className="font-semibold text-slate-400">· {order.items.length}</span></h3>

            <table className="w-full table-fixed border-collapse text-sm max-sm:hidden">
              <colgroup>
                <col className="w-9" />
                <col />
                <col className="w-[104px]" />
                <col className="w-[64px]" />
                <col className="w-[112px]" />
              </colgroup>
              <thead>
                <tr className="border-b border-line text-[11.5px] font-semibold tracking-[0.05em] text-muted uppercase">
                  <th className="pb-2.5 text-left font-semibold">#</th>
                  <th className="pb-2.5 text-left font-semibold">Product</th>
                  <th className="pb-2.5 text-right font-semibold">Unit price</th>
                  <th className="pb-2.5 text-center font-semibold">Qty</th>
                  <th className="pb-2.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((i, n) => (
                  <tr key={`${i.product}-${n}`} className="border-b border-slate-100 last:border-b-0">
                    <td className="py-3.5 align-middle text-muted tabular-nums">{n + 1}</td>
                    <td className="py-3.5 pr-4 align-middle"><ProductCell item={i} info={info[i.product]} /></td>
                    <td className="py-3.5 text-right align-middle tabular-nums">{money(i.unitPrice)}</td>
                    <td className="py-3.5 text-center align-middle tabular-nums">
                      <span className="inline-block min-w-8 rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-ink">{i.quantity}</span>
                    </td>
                    <td className="py-3.5 text-right align-middle font-semibold text-ink tabular-nums">{money(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="m-0 hidden list-none gap-3 p-0 max-sm:grid">
              {order.items.map((i, n) => (
                <li key={`${i.product}-${n}`} className="rounded-xl border border-slate-100 p-3">
                  <ProductCell item={i} info={info[i.product]} />
                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm">
                    <span className="text-muted tabular-nums">{money(i.unitPrice)} × {i.quantity}</span>
                    <strong className="text-ink tabular-nums">{money(i.lineTotal)}</strong>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 ml-auto grid max-w-sm border-t border-line pt-3 max-sm:max-w-none">
              <Row label={`Subtotal · ${plural(units, 'unit')}`}>{money(subtotal)}</Row>
              <Row label="Delivery"><span className="text-success">Free</span></Row>
              <div className="mt-2 flex items-center justify-between rounded-xl bg-primary-soft px-4 py-3">
                <span className="font-semibold text-ink">Total</span>
                <strong className="text-xl text-ink tabular-nums">{money(order.totalAmount)}</strong>
              </div>
            </div>
          </section>

          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiClock size={15} /> History</h3>
            <OrderTimeline history={order.statusHistory} viewer="admin" />
          </section>
        </div>

        <div className="grid min-w-0 gap-5">
          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiUser size={15} /> Customer</h3>
            <div className="flex items-center gap-3">
              <span className="avatar avatar-lg">{(user?.name || '?')[0].toUpperCase()}</span>
              <div className="min-w-0">
                <strong className="block truncate text-[15px] text-ink">{user?.name || 'Deleted user'}</strong>
                {user?.createdAt && <span className="text-xs text-muted">Customer since {day(user.createdAt)}</span>}
                {user && user.isActive === false && <span className="ml-1.5 rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">Deactivated</span>}
              </div>
            </div>
            {user && (
              <div className="mt-4 grid gap-2 text-sm">
                {user.email && (
                  <a href={`mailto:${user.email}`} className="flex min-w-0 items-center gap-2.5 text-ink hover:text-primary hover:no-underline">
                    <FiMail size={15} className="shrink-0 text-muted" /> <span className="truncate">{user.email}</span>
                  </a>
                )}
                {user.phone ? (
                  <a href={`tel:${user.phone}`} className="flex items-center gap-2.5 text-ink hover:text-primary hover:no-underline">
                    <FiPhone size={15} className="shrink-0 text-muted" /> {user.phone}
                  </a>
                ) : (
                  <span className="flex items-center gap-2.5 text-muted"><FiPhone size={15} className="shrink-0" /> No phone number</span>
                )}
              </div>
            )}
            {stats && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                  <p className="m-0 text-[11.5px] text-muted">Orders</p>
                  <p className="m-0 font-bold text-ink tabular-nums">{stats.orders}</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                  <p className="m-0 text-[11.5px] text-muted">Total spent</p>
                  <p className="m-0 font-bold text-ink tabular-nums">{money(stats.spent)}</p>
                </div>
              </div>
            )}
          </section>

          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiMapPin size={15} /> Shipping address</h3>
            {order.shipping ? (
              <>
                <p className="m-0 text-sm leading-relaxed text-ink">{order.shipping.address}</p>
                <p className="mt-1 mb-0 text-sm text-ink">{order.shipping.district}, {order.shipping.state} - <span className="font-semibold tabular-nums">{order.shipping.pincode}</span></p>
                <a href={`tel:${order.shipping.phone}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                  <FiPhone size={13} /> {order.shipping.phone}
                </a>
                <div>
                  <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => copy(`${order.shippingAddress}\nPhone: ${order.shipping.phone}`, 'Address')}>
                    <FiCopy size={13} /> Copy address
                  </button>
                </div>
              </>
            ) : order.shippingAddress ? (
              <>
                <p className="m-0 text-sm leading-relaxed whitespace-pre-line text-ink">{order.shippingAddress}</p>
                <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => copy(order.shippingAddress, 'Address')}>
                  <FiCopy size={13} /> Copy address
                </button>
              </>
            ) : (
              <p className="m-0 text-sm text-muted">No address given</p>
            )}
          </section>

          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiCreditCard size={15} /> Payment</h3>
            <Row label="Method">{payment?.label || order.paymentMethod}</Row>
            <Row label="Amount">{money(order.totalAmount)}</Row>
            <Row label="Status"><span className={paymentState.cls}>{paymentState.text}</span></Row>
            {online && order.payment?.razorpayPaymentId && <Row label="Razorpay payment"><span className="font-mono text-xs">{order.payment.razorpayPaymentId}</span></Row>}
            {online && order.payment?.razorpayOrderId && <Row label="Razorpay order"><span className="font-mono text-xs">{order.payment.razorpayOrderId}</span></Row>}
            {online && order.payment?.paidAt && <Row label="Paid at">{dateTime(order.payment.paidAt)}</Row>}
            {online && order.payment?.refundId && <Row label="Refund"><span className="font-mono text-xs">{order.payment.refundId}</span></Row>}
            {online && order.payment?.status === 'pending' && order.status === 'pending' && order.payment.expiresAt && (
              <Row label="Pay before">{dateTime(order.payment.expiresAt)}</Row>
            )}
            {order.payment?.error && <p className="mt-2 mb-0 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{order.payment.error}</p>}
            {!online && payment?.hint && <p className="mt-2 mb-0 rounded-lg bg-slate-50 px-3 py-2 text-xs text-muted">{payment.hint}</p>}
          </section>

          <section className={CARD}>
            <h3 className={CARD_TITLE}><FiHash size={15} /> Order info</h3>
            <Row label="Order ID">
              <button type="button" onClick={() => copy(order._id, 'Order ID')} className="inline-flex max-w-full items-center gap-1.5 border-0 bg-transparent p-0 font-mono text-[12px] text-ink hover:text-primary" title="Copy order ID">
                <span className="truncate">{order._id}</span> <FiCopy size={12} className="shrink-0" />
              </button>
            </Row>
            <Row label="Placed">{dateTime(order.createdAt)}</Row>
            <Row label="Last updated">{dateTime(order.updatedAt)}</Row>
            <Row label="Status changes">{order.statusHistory.length}</Row>
          </section>
        </div>
      </div>
    </div>
  );
}
