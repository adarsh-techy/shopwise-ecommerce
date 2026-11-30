import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { clearCart, removeItem, selectCartItems, selectCartSubtotal, setQty } from '../features/cart/cartSlice';
import { placeOrder } from '../features/orders/ordersSlice';
import { errMsg, money } from '../common/utils/format';
import { Empty, ErrorNote, ProductThumb } from '../common/components/ui.jsx';

export default function Cart() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const user = useAppSelector(selectUser);
  const navigate = useNavigate();
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (items.length === 0) {
    return (
      <Empty title="Your cart is empty" hint="Add a few things and they will show up here.">
        <Link to="/" className="btn btn-primary">Browse products</Link>
      </Empty>
    );
  }

  async function submitOrder() {
    if (!user) return navigate('/login', { state: { from: '/cart' } });
    if (user.role === 'admin') return setError('Admins cannot place orders. Use a customer account.');
    setBusy(true);
    setError('');
    try {
      await dispatch(
        placeOrder({
          items: items.map((i) => ({ productId: i._id, quantity: i.qty })),
          ...(address.trim() && { shippingAddress: address.trim() }),
        })
      ).unwrap();
      dispatch(clearCart());
      navigate('/orders', { state: { placed: true } });
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <ol className="steps">
        <li className="done">Cart</li>
        <li className={user ? 'done' : ''}>Details</li>
        <li>Confirmation</li>
      </ol>
      <h2 className="page-title">Shopping cart <span className="muted count">({items.length} item{items.length === 1 ? '' : 's'})</span></h2>
      <div className="cart-grid">
        <div className="card cart-list">
          {items.map((i) => (
            <div key={i._id} className="cart-item">
              <ProductThumb name={i.name} category={i.category} size="sm" />
              <div className="cart-info">
                <Link to={`/products/${i._id}`}>{i.name}</Link>
                <span className="muted">{i.sku}</span>
              </div>
              <div className="qty">
                <button onClick={() => dispatch(setQty({ id: i._id, qty: i.qty - 1 }))}>−</button>
                <span>{i.qty}</span>
                <button onClick={() => dispatch(setQty({ id: i._id, qty: i.qty + 1 }))}>+</button>
              </div>
              <strong className="line-total">{money(i.price * i.qty)}</strong>
              <button className="icon-btn" onClick={() => dispatch(removeItem(i._id))} aria-label="Remove">✕</button>
            </div>
          ))}
        </div>

        <aside className="card summary">
          <h4>Order summary</h4>
          <div className="sum-row"><span>Subtotal</span><span>{money(subtotal)}</span></div>
          <div className="sum-row"><span>Shipping</span><span>Free</span></div>
          <div className="sum-row total"><span>Total</span><span>{money(subtotal)}</span></div>
          <label className="field">
            <span>Shipping address</span>
            <textarea rows="3" placeholder="House, street, city, PIN" value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <ErrorNote error={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={submitOrder}>
            {busy ? 'Placing order...' : user ? 'Place order' : 'Log in to order'}
          </button>
          <p className="muted small">Final prices are confirmed by the server when the order is placed.</p>
        </aside>
      </div>
    </div>
  );
}
