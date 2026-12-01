import { useEffect, useMemo, useState } from 'react';
import { FiArrowRight, FiBarChart2, FiSliders, FiX } from 'react-icons/fi';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { fetchProducts } from '../features/products/productsSlice';
import { SHOP_PAGE_SIZE, SORT_OPTIONS } from '../common/constants';
import CategoryTree from '../common/components/CategoryTree.jsx';
import ProductCard from '../common/components/ProductCard.jsx';
import ProductRow from '../common/components/ProductRow.jsx';
import { Empty, PRODUCT_GRID, Pager, ProductThumb, SkeletonGrid } from '../common/components/ui.jsx';
import { flattenTree } from '../common/components/CategoryTree.jsx';
import { money } from '../common/utils/format';
import { cn } from '../common/utils/cn';

const SIDE_HEAD = 'mb-2.5 flex items-center justify-between text-[12px] font-bold tracking-[0.06em] text-muted uppercase';
const PRICE_RANGES = [
  ['', '1000', 'Under ₹1,000'],
  ['1000', '5000', '₹1,000 – ₹5,000'],
  ['5000', '20000', '₹5,000 – ₹20,000'],
  ['20000', '', 'Over ₹20,000'],
];

function Toggle({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
      <span className="min-w-0">
        <span className="block text-[14px] font-medium text-ink">{label}</span>
        <span className="block text-[12px] text-muted">{hint}</span>
      </span>
      <input type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export default function Shop() {
  const dispatch = useAppDispatch();
  const tree = useAppSelector((s) => s.categories.tree) || [];
  const { items, meta, listStatus, listError } = useAppSelector((s) => s.products);

  const [params, setParams] = useSearchParams();
  const [prices, setPrices] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  const [showFilters, setShowFilters] = useState(false);

  const category = params.get('category') || '';
  const sort = SORT_OPTIONS.some(([k]) => k === params.get('sort')) ? params.get('sort') : 'newest';
  const page = Number(params.get('page')) || 1;
  const q = params.get('search') || '';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const inStock = params.get('inStock') === '1';
  const onSale = params.get('onSale') === '1';

  useEffect(() => {
    dispatch(fetchCategoryTree());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchProducts({ category, sort, page, limit: SHOP_PAGE_SIZE, search: q, minPrice, maxPrice, inStock: inStock || undefined, onSale: onSale || undefined }));
  }, [dispatch, category, sort, page, q, minPrice, maxPrice, inStock, onSale]);

  useEffect(() => setPrices({ min: minPrice, max: maxPrice }), [minPrice, maxPrice]);

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  const priceError = prices.min && prices.max && Number(prices.min) > Number(prices.max) ? 'Min is more than max' : '';
  function applyPrice(e) {
    e.preventDefault();
    if (!priceError) update({ minPrice: prices.min, maxPrice: prices.max });
  }

  const loading = listStatus === 'loading' || listStatus === 'idle';
  const categoryName = useMemo(() => flattenTree(tree).find((c) => c._id === category)?.name, [tree, category]);

  useEffect(() => {
    document.body.style.overflow = showFilters ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showFilters]);

  const priceLabel = minPrice && maxPrice ? `${money(minPrice)} – ${money(maxPrice)}` : minPrice ? `Over ${money(minPrice)}` : `Under ${money(maxPrice)}`;
  const chips = [
    q && [`Search: “${q}”`, { search: '' }],
    category && [categoryName || 'Category', { category: '' }],
    (minPrice || maxPrice) && [priceLabel, { minPrice: '', maxPrice: '' }],
    inStock && ['In stock', { inStock: '' }],
    onSale && ['On sale', { onSale: '' }],
  ].filter(Boolean);
  const hasFilters = chips.length > 0;
  const clearAll = () => setParams(sort !== 'newest' ? { sort } : {});

  const filterPanel = (
    <div className="grid gap-5">
      <section>
        <h4 className={SIDE_HEAD}>Category</h4>
        <CategoryTree tree={tree} selected={category} onSelect={(id) => update({ category: id })} counts />
      </section>

      <section>
        <h4 className={SIDE_HEAD}>Price</h4>
        <div className="mb-3 grid gap-1">
          {PRICE_RANGES.map(([min, max, label]) => {
            const on = minPrice === min && maxPrice === max;
            return (
              <button
                key={label}
                type="button"
                onClick={() => update(on ? { minPrice: '', maxPrice: '' } : { minPrice: min, maxPrice: max })}
                aria-pressed={on}
                className={cn('flex items-center gap-2.5 rounded-lg border-0 bg-transparent px-2 py-1.5 text-left text-[14px] text-body hover:bg-slate-50', on && 'bg-primary-soft font-semibold text-primary hover:bg-primary-soft')}
              >
                <span className={cn('grid size-4 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary' : 'border-slate-300')}>{on && <span className="size-2 rounded-full bg-primary" />}</span>
                {label}
              </button>
            );
          })}
        </div>
        <form className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-1.5 text-[13px] text-muted" onSubmit={applyPrice}>
          <input className="h-9 px-2.5 py-0 text-[13px]" type="number" min="0" inputMode="numeric" placeholder="Min ₹" value={prices.min} onChange={(e) => setPrices({ ...prices, min: e.target.value })} aria-label="Minimum price" />
          <span>–</span>
          <input className="h-9 px-2.5 py-0 text-[13px]" type="number" min="0" inputMode="numeric" placeholder="Max ₹" value={prices.max} onChange={(e) => setPrices({ ...prices, max: e.target.value })} aria-label="Maximum price" />
          <button className="btn btn-soft h-9 px-3" disabled={Boolean(priceError) || (prices.min === minPrice && prices.max === maxPrice)}>Go</button>
        </form>
        {priceError && <p className="mt-1.5 mb-0 text-xs text-danger">{priceError}</p>}
      </section>

      <section>
        <h4 className={SIDE_HEAD}>Show only</h4>
        <div className="-mx-2 grid gap-0.5">
          <Toggle label="In stock" hint="Hide sold-out products" checked={inStock} onChange={(v) => update({ inStock: v ? '1' : '' })} />
          <Toggle label="On sale" hint="Products with a discount" checked={onSale} onChange={(v) => update({ onSale: v ? '1' : '' })} />
        </div>
      </section>
    </div>
  );

  return (
    <div>
      <section className="relative mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-8 overflow-hidden rounded-[24px] bg-[linear-gradient(120deg,#312e81_0%,#4f46e5_55%,#7c3aed_100%)] px-10 py-9 text-white after:pointer-events-none after:absolute after:-top-24 after:-right-16 after:size-[320px] after:rounded-full after:bg-white/8 after:content-[''] max-lg:px-8 max-md:mb-6 max-md:grid-cols-1 max-md:rounded-[20px] max-md:px-5 max-md:py-6">
        <div className="relative z-[1]">
          <h1 className="max-w-[480px] text-[34px] leading-[1.15] text-white max-lg:text-[28px] max-md:text-[24px]">Find something you will actually use</h1>
          <p className="mt-3 mb-0 max-w-[440px] text-indigo-200 max-md:text-[14px]">Browse the catalogue by category, compare prices and order in a couple of clicks.</p>
          <a href="#all-products" className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-indigo-700 shadow-[0_8px_20px_rgba(15,23,42,0.2)] hover:no-underline hover:bg-indigo-50 max-md:mt-4">
            Shop all products <FiArrowRight />
          </a>
        </div>
        {tree.length > 0 && (
          <div className="relative z-[1] grid grid-cols-2 gap-3 max-md:hidden">
            {tree.slice(0, 4).map((c) => (
              <Link key={c._id} to={`/?category=${c._id}`} className="group flex w-[170px] items-center gap-3 rounded-2xl bg-white/10 p-2.5 text-white ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/20 hover:no-underline max-lg:w-[150px]">
                <ProductThumb name={c.name} category={c.name} image={c.image} size="xs" className="size-11 rounded-xl" />
                <span className="min-w-0">
                  <strong className="block truncate text-[13.5px]">{c.name}</strong>
                  <span className="inline-flex items-center gap-1 text-[11px] text-indigo-200">Shop now <FiArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" /></span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {!hasFilters && (
        <div className="mb-[18px]">
          <ProductRow rowKey="new" title="New arrivals" hint="Fresh in the catalogue" params={{ sort: 'newest', limit: 10 }} />
          {tree.map((c) => (
            <ProductRow key={c._id} rowKey={`cat-${c._id}`} title={c.name} params={{ category: c._id, limit: 10 }} viewAll={`/?category=${c._id}`} />
          ))}
        </div>
      )}

      <div id="all-products" className="mb-4 flex scroll-mt-24 flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="m-0 text-[22px] max-md:text-[19px]">{categoryName || (q ? 'Search results' : 'All products')}</h2>
          <p className="mt-0.5 mb-0 text-[13px] text-muted">{meta && !loading ? `${meta.total} product${meta.total === 1 ? '' : 's'}${q && categoryName ? ` for “${q}”` : ''}` : 'Loading…'}</p>
        </div>
        <div className="flex items-center gap-2 max-md:w-full">
          <button className="btn btn-ghost hidden h-10 flex-1 bg-white max-md:inline-flex" onClick={() => setShowFilters(true)}>
            <FiSliders size={15} /> Filters{chips.length > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-white">{chips.length}</span>}
          </button>
          <label className="relative flex items-center max-md:flex-1">
            <span className="sr-only">Sort by</span>
            <FiBarChart2 size={15} className="pointer-events-none absolute left-3 rotate-90 text-slate-400" aria-hidden />
            <select className="h-10 w-auto py-0 pl-9 text-[13.5px] font-medium max-md:w-full" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })} aria-label="Sort by">
              {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{value === sort ? `Sort: ${label}` : label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {chips.map(([label, patch]) => (
            <button key={label} type="button" onClick={() => update(patch)} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-indigo-200 bg-primary-soft px-3 py-1 text-[12.5px] font-semibold text-primary hover:bg-indigo-100" aria-label={`Remove filter ${label}`}>
              <span className="truncate">{label}</span> <FiX size={13} className="shrink-0" />
            </button>
          ))}
          <button type="button" onClick={clearAll} className="border-0 bg-transparent px-1 text-[12.5px] font-semibold text-muted hover:text-ink">Clear all</button>
        </div>
      )}

      <div className="grid grid-cols-[250px_minmax(0,1fr)] items-start gap-6 max-lg:grid-cols-[220px_minmax(0,1fr)] max-lg:gap-[18px] max-md:grid-cols-1">
        <aside className="card sticky top-[92px] max-h-[calc(100vh-110px)] overflow-y-auto p-5 max-md:hidden">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <strong className="flex items-center gap-2 text-[15px] text-ink"><FiSliders size={15} /> Filters</strong>
            {hasFilters && <button className="border-0 bg-transparent p-0 text-[12.5px] font-semibold text-primary hover:underline" onClick={clearAll}>Clear all</button>}
          </div>
          {filterPanel}
        </aside>

        <section className="min-w-0">
          {listError && <div className="alert">{listError}</div>}
          {loading && !listError && <SkeletonGrid />}
          {!loading && !listError && items.length === 0 && (
            <Empty title="No products found" hint="Try a different category or clear the filters.">
              {hasFilters && <button className="btn btn-primary" onClick={clearAll}>Clear filters</button>}
            </Empty>
          )}

          {!loading && items.length > 0 && (
            <div className={PRODUCT_GRID}>
              {items.map((p) => <ProductCard key={p._id} product={p} />)}
            </div>
          )}
          <Pager meta={meta} onPage={(p) => update({ page: String(p) })} />
        </section>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-50 hidden max-md:block" role="dialog" aria-modal="true" aria-label="Filters">
          <button className="absolute inset-0 border-0 bg-slate-900/50" aria-label="Close filters" onClick={() => setShowFilters(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] animate-pop-in flex-col rounded-t-[22px] bg-white shadow-pop">
            <div className="shrink-0 px-5 pt-3">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" aria-hidden />
              <div className="mb-2 flex items-center justify-between">
                <h3 className="m-0 text-lg">Filters</h3>
                <button className="icon-btn" onClick={() => setShowFilters(false)} aria-label="Close"><FiX size={20} /></button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{filterPanel}</div>
            <div className="grid shrink-0 grid-cols-[auto_1fr] gap-2.5 border-t border-line px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
              <button className="btn btn-ghost h-11" onClick={clearAll} disabled={!hasFilters}>Clear all</button>
              <button className="btn btn-primary h-11" onClick={() => setShowFilters(false)}>
                {loading ? 'Updating…' : `Show ${meta?.total ?? 0} product${meta?.total === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
