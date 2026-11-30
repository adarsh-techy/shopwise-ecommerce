import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, money } from '../api';
import { useCart } from '../cart.jsx';
import { ErrorNote, ProductThumb, Spinner } from '../components/ui.jsx';

export default function ProductDetail() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const { add } = useCart();

  useEffect(() => {
    api.get(`/products/${id}`).then((r) => setProduct(r.data)).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div><ErrorNote error={error} /><Link to="/">Back to shop</Link></div>;
  if (!product) return <Spinner />;

  const onSale = product.salePrice != null && product.salePrice < product.price;

  return (
    <div>
      <div className="crumbs">
        <Link to="/">Shop</Link> / <span>{product.category?.name}</span> / <span>{product.name}</span>
      </div>
      <div className="card detail">
        <ProductThumb name={product.name} size="lg" />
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
                add(product, qty);
                setAdded(true);
                setTimeout(() => setAdded(false), 1800);
              }}
            >
              {added ? 'Added ✓' : 'Add to cart'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
