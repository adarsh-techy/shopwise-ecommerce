import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { clearCart, selectCartItems } from '../features/cart/cartSlice';
import { placeOrder } from '../features/orders/ordersSlice';
import { fetchProduct } from '../features/products/productsSlice';
import { PAYMENT_METHODS } from '../common/constants';
import { errMsg, money } from '../common/utils/format';
import { Empty, ErrorNote, ProductThumb, Spinner } from '../common/components/ui.jsx';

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

  return (
    <div>
      <ol className="steps">
        <li className="done">Cart</li>
        <li className="done">Details</li>
        <li>Confirmation</li>
      </ol>
      <h2 className="page-title">Checkout</h2>
      <form className="checkout-grid" onSubmit={submit}>
        <div className="checkout-main">
          <section className="card pad">
            <h4>Delivery address</h4>
            <p className="muted small">{user.name}{user.phone ? ` · ${user.phone}` : ''}</p>
            <label className="field">
              <span>Address</span>
              <textarea rows="3" required minLength={10} placeholder="House, street, city, PIN" value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
          </section>

          <section className="card pad">
            <h4>Payment method</h4>
            <div className="pay-options">
              {PAYMENT_METHODS.map((m) => (
                <label key={m.value} className={`pay-option ${payment === m.value ? 'selected' : ''}`}>
                  <input type="radio" name="payment" value={m.value} checked={payment === m.value} onChange={() => setPayment(m.value)} />
                  <div>
                    <strong>{m.label}</strong>
                    <small>{m.hint}</small>
                  </div>
                </label>
              ))}
            </div>
            <p className="muted small">This is a demo store. No money is taken online.</p>
          </section>
        </div>

        <aside className="card summary">
          <h4>Order summary</h4>
          <div className="sum-items">
            {items.map((i) => (
              <div key={i._id} className="sum-item">
                <ProductThumb name={i.name} category={i.category} size="xs" image={i.image} />
                <div>
                  <strong>{i.name}</strong>
                  <span className="muted small">Qty {i.qty}</span>
                </div>
                <span>{money(i.price * i.qty)}</span>
              </div>
            ))}
          </div>
          <div className="sum-row"><span>Subtotal</span><span>{money(subtotal)}</span></div>
          <div className="sum-row"><span>Shipping</span><span>Free</span></div>
          <div className="sum-row total"><span>Total</span><span>{money(subtotal)}</span></div>
          <ErrorNote error={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Placing order...' : 'Place order'}</button>
          <p className="muted small">Final prices are confirmed by the server when the order is placed.</p>
        </aside>
      </form>
    </div>
  );
}
