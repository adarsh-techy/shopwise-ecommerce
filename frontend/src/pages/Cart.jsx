import { FiArrowLeft, FiArrowRight, FiShield, FiTrash2 } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { removeItem, selectCartItems, selectCartSubtotal, setQty } from '../features/cart/cartSlice';
import { money } from '../common/utils/format';
import { Empty, ProductThumb } from '../common/components/ui.jsx';
import CheckoutSteps from '../common/components/CheckoutSteps.jsx';

const QTY = 'inline-flex h-9 items-center overflow-hidden rounded-[10px] border border-slate-300 bg-white';
const QTY_BTN = 'h-full w-9 cursor-pointer border-0 bg-transparent text-lg text-body hover:bg-slate-100 disabled:opacity-40';
const QTY_VAL = 'min-w-8 text-center text-sm font-bold text-ink tabular-nums';
const SUM_ROW = 'flex justify-between py-1.5 text-[14px]';

export default function Cart() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const user = useAppSelector(selectUser);
  const navigate = useNavigate();
  const units = items.reduce((n, i) => n + i.qty, 0);
  const cta = user ? 'Proceed to checkout' : 'Log in to check out';

  if (items.length === 0) {
    return (
      <Empty title="Your cart is empty" hint="Add a few things and they will show up here.">
        <Link to="/" className="btn btn-primary">Browse products</Link>
      </Empty>
    );
  }

  return (
    <div className="max-md:pb-20">
      <CheckoutSteps current={0} />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <h2 className="m-0 text-[26px] max-md:text-[22px]">Shopping cart <span className="text-base font-medium text-muted">({units} item{units === 1 ? '' : 's'})</span></h2>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold"><FiArrowLeft size={14} /> Continue shopping</Link>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-6 max-lg:grid-cols-[minmax(0,1fr)_320px] max-md:grid-cols-1">
        <div className="card overflow-hidden">
          {items.map((i) => (
            <div key={i._id} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-4 border-b border-line px-5 py-4 last:border-0 max-sm:grid-cols-[auto_minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-2.5 max-sm:p-3.5">
              <Link to={`/products/${i._id}`} className="row-span-1 max-sm:row-span-2"><ProductThumb name={i.name} category={i.category} size="sm" image={i.image} /></Link>
              <div className="min-w-0">
                <Link to={`/products/${i._id}`} className="line-clamp-2 font-bold text-ink hover:text-primary hover:no-underline" title={i.name}>{i.name}</Link>
                <span className="block text-[12.5px] text-muted">{money(i.price)} each · {i.sku}</span>
              </div>
              <div className={`${QTY} max-sm:col-start-2 max-sm:row-start-2 max-sm:w-fit`}>
                <button className={QTY_BTN} onClick={() => dispatch(setQty({ id: i._id, qty: i.qty - 1 }))} disabled={i.qty <= 1} aria-label="Fewer">−</button>
                <span className={QTY_VAL}>{i.qty}</span>
                <button className={QTY_BTN} onClick={() => dispatch(setQty({ id: i._id, qty: i.qty + 1 }))} disabled={i.stock != null && i.qty >= i.stock} aria-label="More">+</button>
              </div>
              <strong className="min-w-[90px] text-right text-ink tabular-nums max-sm:col-start-3 max-sm:row-start-2 max-sm:min-w-0">{money(i.price * i.qty)}</strong>
              <button className="icon-btn hover:bg-red-50 hover:text-danger max-sm:col-start-3 max-sm:row-start-1 max-sm:self-start max-sm:justify-self-end" onClick={() => dispatch(removeItem(i._id))} aria-label={`Remove ${i.name}`}><FiTrash2 size={16} /></button>
            </div>
          ))}
        </div>

        <aside className="card sticky top-[170px] p-[22px] max-md:static">
          <h4 className="mb-3.5 text-[17px]">Order summary</h4>
          <div className={SUM_ROW}><span className="text-muted">Subtotal ({units} item{units === 1 ? '' : 's'})</span><span>{money(subtotal)}</span></div>
          <div className={SUM_ROW}><span className="text-muted">Delivery</span><span className="font-semibold text-success">Free</span></div>
          <div className="mt-2 mb-[18px] flex justify-between border-t border-line pt-3.5 text-lg font-extrabold text-ink"><span>Total</span><span>{money(subtotal)}</span></div>
          <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/checkout')}>{cta} <FiArrowRight /></button>
          <p className="mt-3 mb-0 flex items-start gap-2 text-[12.5px] text-muted"><FiShield size={14} className="mt-0.5 shrink-0" /> Prices and stock are checked again when you place the order.</p>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 hidden border-t border-line bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur max-md:block">
        <div className="mx-auto flex max-w-[640px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <span className="block text-[11.5px] text-muted">Total · {units} item{units === 1 ? '' : 's'}</span>
            <strong className="block text-lg leading-tight text-ink">{money(subtotal)}</strong>
          </div>
          <button className="btn btn-primary h-11 px-5" onClick={() => navigate('/checkout')}>{user ? 'Checkout' : 'Log in'} <FiArrowRight /></button>
        </div>
      </div>
    </div>
  );
}
