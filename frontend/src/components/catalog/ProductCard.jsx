import { Link } from 'react-router-dom';
import { FiShoppingCart } from 'react-icons/fi';
import { useAddToCart } from '@/app/hooks';
import { LOW_STOCK_LIMIT } from '@/constants';
import { money } from '@/utils/format';
import { ProductThumb } from '@/components/ui/ui.jsx';
import { cn } from '@/utils/cn';

export default function ProductCard({ product: p }) {
  const addToCart = useAddToCart();
  const onSale = p.salePrice != null && p.salePrice < p.price;
  const low = p.stock > 0 && p.stock <= LOW_STOCK_LIMIT;

  return (
    <article className="card group flex flex-col overflow-hidden rounded-2xl transition-[transform,box-shadow] duration-150 hover:-translate-y-[3px] hover:shadow-[0_8px_28px_rgba(15,23,42,0.1)]">
      <Link to={`/products/${p._id}`} className="relative block">
        <ProductThumb name={p.name} category={p.category?.name} image={p.image} />
        {onSale && <span className="absolute top-3 left-3 rounded-full bg-white px-2.5 py-[3px] text-xs font-bold text-danger">{Math.round((1 - p.salePrice / p.price) * 100)}% off</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-4 max-xs:p-3">
        <span className="text-xs font-semibold tracking-[0.05em] text-primary uppercase">{p.category?.name}</span>
        <Link to={`/products/${p._id}`} title={p.name} className="line-clamp-2 min-h-[2.6em] text-base leading-[1.3] font-bold text-ink hover:text-primary hover:no-underline max-xs:text-[14px]">{p.name}</Link>
        <div className="flex items-baseline gap-2 max-xs:flex-wrap max-xs:gap-x-2 max-xs:gap-y-0.5">
          <strong className="text-[19px] text-ink max-xs:text-base">{money(p.effectivePrice)}</strong>
          {onSale && <s>{money(p.price)}</s>}
        </div>
        <div className="mt-auto flex items-center justify-between pt-2.5 max-xs:flex-col max-xs:items-stretch max-xs:gap-2">
          <span className={cn('inline-flex items-center gap-1.5 text-[12.5px] font-semibold', p.stock > 0 ? (low ? 'text-warning' : 'text-success') : 'text-danger')}>
            <span className={cn('size-1.5 rounded-full', p.stock > 0 ? (low ? 'bg-warning' : 'bg-success') : 'bg-danger')} />
            {p.stock > 0 ? (low ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}
          </span>
          <button className="btn btn-primary btn-sm max-xs:w-full" disabled={p.stock < 1} onClick={() => addToCart(p)}>
            <FiShoppingCart size={13} /> {p.stock < 1 ? 'Sold out' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
}
