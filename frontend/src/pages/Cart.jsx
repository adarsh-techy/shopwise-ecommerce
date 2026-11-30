import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { removeItem, selectCartItems, selectCartSubtotal, setQty } from '../features/cart/cartSlice';
import { money } from '../common/utils/format';
import { Empty, ProductThumb } from '../common/components/ui.jsx';

export default function Cart() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const user = useAppSelector(selectUser);
  const navigate = useNavigate();
  if (items.length === 0) {
    return (
      <Empty title="Your cart is empty" hint="Add a few things and they will show up here.">
        <Link to="/" className="btn btn-primary">Browse products</Link>
      </Empty>
    );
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
              <ProductThumb name={i.name} category={i.category} size="sm" image={i.image} />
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
          <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/checkout')}>
            {user ? 'Proceed to checkout' : 'Log in to check out'}
          </button>
          <p className="muted small">Final prices are confirmed by the server when the order is placed.</p>
        </aside>
      </div>
    </div>
  );
}
