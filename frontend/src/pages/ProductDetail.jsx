import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { addItem } from '../features/cart/cartSlice';
import { fetchProduct } from '../features/products/productsSlice';
import { money } from '../common/utils/format';
import { ErrorNote, ProductThumb, Spinner } from '../common/components/ui.jsx';

export default function ProductDetail() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const { current: product, related, currentError } = useAppSelector((s) => s.products);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setQty(1);
    dispatch(fetchProduct(id));
  }, [dispatch, id]);

  if (currentError) return <div><ErrorNote error={currentError} /><Link to="/">Back to shop</Link></div>;
  if (!product || product._id !== id) return <Spinner />;

  const onSale = product.salePrice != null && product.salePrice < product.price;

  return (
    <div>
      <div className="crumbs">
        <Link to="/">Shop</Link> / <span>{product.category?.name}</span> / <span>{product.name}</span>
      </div>
      <div className="card detail">
        <ProductThumb name={product.name} category={product.category?.name} size="lg" />
        <div className="detail-info">
          <span className="product-cat">{product.category?.name}</span>
          <h1>{product.name}</h1>
          <div className="price-row big">
            <strong>{money(product.effectivePrice)}</strong>
            {onSale && <s>{money(product.price)}</s>}
            {onSale && <span className="sale-tag static">{Math.round((1 - product.salePrice / product.price) * 100)}% off</span>}
          </div>
          <p className="desc">{product.description || 'No description yet.'}</p>
          <dl className="facts">
            <div><dt>SKU</dt><dd>{product.sku}</dd></div>
            <div><dt>Availability</dt><dd>{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</dd></div>
          </dl>
          <ul className="trust">
            <li>Free delivery on every order</li>
            <li>Price and stock confirmed when you order</li>
            <li>Cancel any time while the order is pending</li>
          </ul>
          <div className="buy-row">
            <div className="qty">
              <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <span>{qty}</span>
              <button onClick={() => setQty(Math.min(product.stock, qty + 1))}>+</button>
            </div>
            <button
              className="btn btn-primary btn-lg"
              disabled={product.stock < 1}
              onClick={() => {
                dispatch(addItem({ product, qty }));
                setAdded(true);
                setTimeout(() => setAdded(false), 1800);
              }}
            >
              {added ? 'Added ✓' : 'Add to cart'}
            </button>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="related">
          <h3>More from {product.category?.name}</h3>
          <div className="related-grid">
            {related.map((p) => (
              <Link key={p._id} to={`/products/${p._id}`} className="card related-card">
                <ProductThumb name={p.name} category={p.category?.name} size="sm" />
                <div>
                  <strong>{p.name}</strong>
                  <div className="muted">{money(p.effectivePrice)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
