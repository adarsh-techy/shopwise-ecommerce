import { useEffect, useState } from 'react';
import { FiCreditCard, FiDollarSign, FiLock, FiMapPin, FiSmartphone } from 'react-icons/fi';
import CheckoutSteps from '../common/components/CheckoutSteps.jsx';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { clearCart, selectCartItems } from '../features/cart/cartSlice';
import { placeOrder } from '../features/orders/ordersSlice';
import { fetchProduct } from '../features/products/productsSlice';
import { PAYMENT_METHODS } from '../common/constants';
import { errMsg, money } from '../common/utils/format';
import { Empty, ErrorNote, ProductThumb, Spinner } from '../common/components/ui.jsx';
import { cn } from '../common/utils/cn';

const PAY_ICON = { cod: FiDollarSign, upi: FiSmartphone, card: FiCreditCard };
const SUMMARY = 'card sticky top-[170px] p-[22px] max-md:static';
const SUM_HEAD = 'mb-3.5 text-[17px]';
const SUM_ROW = 'flex justify-between py-1.5 text-[14px]';
const SUM_TOTAL = 'mt-2 mb-[18px] flex justify-between border-t border-line pt-3.5 pb-1.5 text-lg font-extrabold text-ink';
const NOTE = 'text-[12.5px] text-muted';
const CARD_HEAD = 'mb-1 flex items-center gap-2 text-base';


export default function Checkout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(selectUser);
  const cartItems = useAppSelector(selectCartItems);
  const { current, currentError } = useAppSelector((s) => s.products);
  const [params] = useSearchParams();

  const buyId = params.get('buy');
  const buyQty = Math.max(1, Number(params.get('qty')) || 1);

  const [address, setAddress] = useState(user.address || '');
  const [payment, setPayment] = useState('cod');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (buyId) dispatch(fetchProduct(buyId));
  }, [dispatch, buyId]);

  let items = cartItems;
  if (buyId) {
    if (currentError) return <Empty title="Product not found" hint={currentError}><Link to="/" className="btn btn-primary">Back to shop</Link></Empty>;
    if (!current || current._id !== buyId) return <Spinner />;
    items = [
      {
        _id: current._id,
        name: current.name,
        sku: current.sku,
        image: current.image,
        category: current.category?.name || '',
        price: current.effectivePrice,
        stock: current.stock,
        qty: Math.min(buyQty, current.stock),
      },
    ];
  }

  if (items.length === 0) {
    return (
      <Empty title="Nothing to check out" hint="Add something to your cart first.">
        <Link to="/" className="btn btn-primary">Browse products</Link>
      </Empty>
    );
  }

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  async function submit(e) {
    e.preventDefault();
    if (user.role !== 'customer') return setError('Only customer accounts can place orders.');
    setBusy(true);
    setError('');
    try {
      const order = await dispatch(
        placeOrder({
          items: items.map((i) => ({ productId: i._id, quantity: i.qty })),
          shippingAddress: address.trim(),
          paymentMethod: payment,
        })
      ).unwrap();
      if (!buyId) dispatch(clearCart());
      navigate(`/order-confirmation/${order._id}`, { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const units = items.reduce((n, i) => n + i.qty, 0);

  return (
    <div className="max-md:pb-20">
      <CheckoutSteps current={1} />
      <h2 className="mb-5 text-[26px] max-md:text-[22px]">Checkout</h2>
      <form id="checkout-form" className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-6 max-lg:grid-cols-[minmax(0,1fr)_320px] max-md:grid-cols-1" onSubmit={submit}>
        <div className="grid min-w-0 gap-[18px]">
          <section className="card p-[22px] max-xs:p-4">
            <h4 className={CARD_HEAD}><FiMapPin size={16} className="text-primary" /> Delivery address</h4>
            <p className={`${NOTE} mt-0.5 mb-3`}>{user.name}{user.phone ? ` · ${user.phone}` : ''}</p>
            <label className="field mb-0">
              <span className="sr-only">Address</span>
              <textarea rows="3" required minLength={10} placeholder="House, street, city, PIN" value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" />
            </label>
          </section>

          <section className="card p-[22px] max-xs:p-4">
            <h4 className={CARD_HEAD}><FiLock size={15} className="text-primary" /> Payment method</h4>
            <div className="my-3 grid gap-2.5">
              {PAYMENT_METHODS.map((m) => {
                const Icon = PAY_ICON[m.value] || FiDollarSign;
                return (
                  <label key={m.value} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3 transition-all hover:border-indigo-200', payment === m.value && 'border-primary bg-primary-soft ring-1 ring-primary')}>
                    <input type="radio" name="payment" value={m.value} checked={payment === m.value} onChange={() => setPayment(m.value)} className="shrink-0" />
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', payment === m.value ? 'bg-white text-primary' : 'bg-slate-100 text-slate-500')}><Icon size={17} /></span>
                    <span className="min-w-0">
                      <strong className="block text-[14.5px] text-ink">{m.label}</strong>
                      <small className="block text-muted">{m.hint}</small>
                    </span>
                  </label>
                );
              })}
            </div>
            <p className={`${NOTE} mb-0`}>Nothing is charged online. You pay when your order arrives.</p>
          </section>
        </div>

        <aside className={SUMMARY}>
          <h4 className={SUM_HEAD}>Order summary</h4>
          <div className="my-3.5 grid max-h-[320px] gap-1 overflow-y-auto">
            {items.map((i) => (
              <div key={i._id} className="flex items-center gap-3 py-1.5">
                <ProductThumb name={i.name} category={i.category} size="xs" image={i.image} />
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-sm text-ink" title={i.name}>{i.name}</strong>
                  <span className={NOTE}>Qty {i.qty}</span>
                </div>
                <span className="text-[14px] whitespace-nowrap tabular-nums">{money(i.price * i.qty)}</span>
              </div>
            ))}
          </div>
          <div className={SUM_ROW}><span className="text-muted">Subtotal</span><span>{money(subtotal)}</span></div>
          <div className={SUM_ROW}><span className="text-muted">Delivery</span><span className="font-semibold text-success">Free</span></div>
          <div className={SUM_TOTAL}><span>Total</span><span>{money(subtotal)}</span></div>
          <ErrorNote error={error} />
          <button className="btn btn-primary btn-lg btn-block max-md:hidden" disabled={busy}>{busy ? 'Placing order…' : 'Place order'}</button>
          <p className={`${NOTE} mt-3 mb-0`}>Prices and stock are checked again when you place the order.</p>
        </aside>
      </form>

      <div className="fixed inset-x-0 bottom-0 z-20 hidden border-t border-line bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur max-md:block">
        <div className="mx-auto flex max-w-[640px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <span className="block text-[11.5px] text-muted">Total · {units} item{units === 1 ? '' : 's'}</span>
            <strong className="block text-lg leading-tight text-ink">{money(subtotal)}</strong>
          </div>
          <button type="submit" form="checkout-form" className="btn btn-primary h-11 px-5" disabled={busy}>{busy ? 'Placing…' : 'Place order'}</button>
        </div>
      </div>
    </div>
  );
}
