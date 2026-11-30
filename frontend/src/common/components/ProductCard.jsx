import { Link } from 'react-router-dom';
import { useAddToCart } from '../../app/hooks';
import { LOW_STOCK_LIMIT } from '../constants';
import { money } from '../utils/format';
import { ProductThumb } from './ui.jsx';

export default function ProductCard({ product: p }) {
  const addToCart = useAddToCart();
  const onSale = p.salePrice != null && p.salePrice < p.price;
  const low = p.stock > 0 && p.stock <= LOW_STOCK_LIMIT;

  return (
    <article className="card product-card">
      <Link to={`/products/${p._id}`} className="product-media">
        <ProductThumb name={p.name} category={p.category?.name} image={p.image} />
        {onSale && <span className="sale-tag">{Math.round((1 - p.salePrice / p.price) * 100)}% off</span>}
      </Link>
      <div className="product-body">
        <span className="product-cat">{p.category?.name}</span>
        <Link to={`/products/${p._id}`} className="product-name">{p.name}</Link>
        <div className="price-row">
          <strong>{money(p.effectivePrice)}</strong>
          {onSale && <s>{money(p.price)}</s>}
        </div>
        <div className="product-foot">
          <span className={p.stock > 0 ? (low ? 'stock low' : 'stock') : 'stock out'}>
            {p.stock > 0 ? (low ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}
          </span>
          <button className="btn btn-primary btn-sm" disabled={p.stock < 1} onClick={() => addToCart(p)}>
            Add to cart
          </button>
        </div>
      </div>
    </article>
  );
}
