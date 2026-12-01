import { FiCheck, FiChevronRight, FiRotateCcw, FiShield, FiShoppingCart, FiTruck, FiZap } from 'react-icons/fi';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAddToCart, useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchProduct } from '../features/products/productsSlice';
import { isNotFound, money } from '../common/utils/format';
import NotFound from './NotFound.jsx';
import { ErrorNote, PRODUCT_GRID, ProductThumb, Spinner } from '../common/components/ui.jsx';
import ProductCard from '../common/components/ProductCard.jsx';
import { LOW_STOCK_LIMIT } from '../common/constants';
import { cn } from '../common/utils/cn';

const QTY = 'inline-flex h-11 items-center overflow-hidden rounded-xl border border-slate-300 bg-white';
const QTY_BTN = 'h-full w-11 cursor-pointer border-0 bg-transparent text-lg text-body hover:bg-slate-100 disabled:opacity-40';
const QTY_VAL = 'min-w-10 text-center font-bold text-ink tabular-nums';
const FACT = 'flex gap-4';
const FACT_DT = 'w-[110px] text-muted';
const FACT_DD = 'font-semibold text-ink';
const PERKS = [
  [FiTruck, 'Free delivery', 'On every order'],
  [FiShield, 'Checked prices', 'Confirmed when you order'],
  [FiRotateCcw, 'Easy cancel', 'While the order is pending'],
];


export default function ProductDetail() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const addToCart = useAddToCart();
  const navigate = useNavigate();
  const { current: product, related, currentError } = useAppSelector((s) => s.products);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [shown, setShown] = useState('');

  useEffect(() => {
    setQty(1);
    setShown('');
    dispatch(fetchProduct(id));
  }, [dispatch, id]);

  if (currentError && isNotFound(currentError)) {
    return <NotFound title="Product not found" message="This product is no longer available. It may have been removed or hidden from the store." />;
  }
  if (currentError) return <div><ErrorNote error={currentError} /><Link to="/">Back to shop</Link></div>;
  if (!product || product._id !== id) return <Spinner />;

  const onSale = product.salePrice != null && product.salePrice < product.price;
  const images = product.images?.length ? product.images : product.image ? [product.image] : [];
  const main = images.includes(shown) ? shown : images[0] || '';
  const soldOut = product.stock < 1;
  const low = !soldOut && product.stock <= LOW_STOCK_LIMIT;
  const add = () => {
    if (!addToCart(product, qty)) return;
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };
  const buy = () => navigate(`/checkout?buy=${product._id}&qty=${qty}`);
  const addLabel = added ? <><FiCheck /> Added</> : <><FiShoppingCart /> Add to cart</>;

  return (
    <div className="max-md:pb-20">
      <nav className="mb-4 flex flex-wrap items-center gap-1 text-[13px] text-muted" aria-label="Breadcrumb">
        <Link to="/">Shop</Link>
        {product.category && (
          <>
            <FiChevronRight size={13} className="text-slate-300" />
            <Link to={`/?category=${product.category._id}`}>{product.category.name}</Link>
          </>
        )}
        <FiChevronRight size={13} className="text-slate-300" />
        <span className="max-w-[60vw] truncate text-ink">{product.name}</span>
      </nav>

      <div className="card grid grid-cols-[minmax(0,460px)_minmax(0,1fr)] gap-10 rounded-[20px] p-7 max-lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] max-lg:gap-7 max-md:grid-cols-1 max-md:gap-5 max-md:p-4">
        <div className="min-w-0">
          <ProductThumb key={main} name={product.name} category={product.category?.name} size="lg" image={main} className="max-md:mx-auto max-md:aspect-square max-md:max-w-[420px]" />
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 max-md:justify-center">
              {images.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setShown(url)}
                  aria-label="Show this picture"
                  className={cn('size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white p-0 transition-colors max-xs:size-14', url === main ? 'border-primary' : 'border-line hover:border-indigo-300')}
                >
                  <img src={url} alt="" className="size-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0">
          {product.category && (
            <Link to={`/?category=${product.category._id}`} className="text-xs font-semibold tracking-[0.05em] text-primary uppercase">{product.category.name}</Link>
          )}
          <h1 className="mt-1.5 mb-3 text-[30px] leading-tight wrap-anywhere max-lg:text-[26px] max-md:text-[22px]">{product.name}</h1>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <strong className="text-[32px] leading-none text-ink max-md:text-[26px]">{money(product.effectivePrice)}</strong>
            {onSale && <s className="text-base">{money(product.price)}</s>}
            {onSale && <span className="rounded-full bg-red-100 px-2.5 py-[3px] text-xs font-bold text-danger">{Math.round((1 - product.salePrice / product.price) * 100)}% off</span>}
          </div>
          <p className="mt-1.5 mb-0 text-xs text-muted">Inclusive of all taxes · Free delivery</p>

          <p className="my-5 max-w-[560px] leading-relaxed text-body">{product.description || 'No description yet.'}</p>

          <div className="mb-5 grid grid-cols-3 gap-2.5 max-[420px]:grid-cols-1">
            {PERKS.map(([Icon, title, hint]) => (
              <div key={title} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-primary shadow-sm"><Icon size={15} /></span>
                <span className="min-w-0">
                  <strong className="block truncate text-[12.5px] text-ink">{title}</strong>
                  <span className="block truncate text-[11px] text-muted">{hint}</span>
                </span>
              </div>
            ))}
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-[13px] font-semibold text-ink">Quantity</span>
            <div className={QTY}>
              <button className={QTY_BTN} onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1 || soldOut} aria-label="Fewer">−</button>
              <span className={QTY_VAL}>{soldOut ? 0 : qty}</span>
              <button className={QTY_BTN} onClick={() => setQty(Math.min(product.stock, qty + 1))} disabled={qty >= product.stock || soldOut} aria-label="More">+</button>
            </div>
            <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-semibold', soldOut ? 'text-danger' : low ? 'text-warning' : 'text-success')}>
              <span className={cn('size-2 rounded-full', soldOut ? 'bg-danger' : low ? 'bg-warning' : 'bg-success')} />
              {soldOut ? 'Out of stock' : low ? `Only ${product.stock} left` : `${product.stock} in stock`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 max-md:hidden">
            <button className="btn btn-ghost-primary btn-lg" disabled={soldOut} onClick={add}>{addLabel}</button>
            <button className="btn btn-dark btn-lg" disabled={soldOut} onClick={buy}><FiZap /> Buy now</button>
          </div>

          <dl className="mt-6 mb-0 grid gap-2 border-t border-line pt-4 text-[13px]">
            <div className="flex gap-4"><dt className="w-24 shrink-0 text-muted">SKU</dt><dd className="m-0 font-semibold text-ink">{product.sku}</dd></div>
            {product.category && <div className="flex gap-4"><dt className="w-24 shrink-0 text-muted">Category</dt><dd className="m-0 font-semibold text-ink">{product.category.name}</dd></div>}
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-10 max-md:mt-8">
          <div className="mb-3.5 flex items-end justify-between gap-3">
            <h3 className="m-0 text-xl max-md:text-lg">More from {product.category?.name}</h3>
            {product.category && <Link to={`/?category=${product.category._id}`} className="text-sm font-semibold">View all</Link>}
          </div>
          <div className={PRODUCT_GRID.replace('grid-cols-3', 'grid-cols-4')}>
            {related.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 hidden border-t border-line bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur max-md:block">
        <div className="mx-auto flex max-w-[640px] items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <strong className="block truncate text-lg leading-tight text-ink">{money(product.effectivePrice * (soldOut ? 1 : qty))}</strong>
            <span className="block truncate text-[11.5px] text-muted">{soldOut ? 'Out of stock' : `${qty} × ${money(product.effectivePrice)}`}</span>
          </div>
          <button className="btn btn-ghost-primary h-11 px-3.5 max-[360px]:px-2.5" disabled={soldOut} onClick={add}>{added ? <FiCheck size={18} /> : <FiShoppingCart size={18} />}<span className="max-[380px]:hidden">{added ? 'Added' : 'Add'}</span></button>
          <button className="btn btn-dark h-11 px-4" disabled={soldOut} onClick={buy}>Buy now</button>
        </div>
      </div>
    </div>
  );
}
