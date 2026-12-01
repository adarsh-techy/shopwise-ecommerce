import { useEffect, useMemo, useState } from 'react';
import { FiArrowRight, FiSliders, FiX } from 'react-icons/fi';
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

const SIDE_HEAD = 'mb-2.5 text-[13px] tracking-[0.06em] text-muted uppercase';

export default function Shop() {
  const dispatch = useAppDispatch();
  const tree = useAppSelector((s) => s.categories.tree) || [];
  const { items, meta, listStatus, listError } = useAppSelector((s) => s.products);

  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [prices, setPrices] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  const [showFilters, setShowFilters] = useState(false);

  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page')) || 1;
  const q = params.get('search') || '';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';

  useEffect(() => {
    dispatch(fetchCategoryTree());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchProducts({ category, sort, page, limit: SHOP_PAGE_SIZE, search: q, minPrice, maxPrice }));
  }, [dispatch, category, sort, page, q, minPrice, maxPrice]);

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  const submitFilters = (e) => {
    e.preventDefault();
    update({ search: search.trim(), minPrice: prices.min, maxPrice: prices.max });
  };

  const hasFilters = q || minPrice || maxPrice || category;
  const loading = listStatus === 'loading' || listStatus === 'idle';
  const categoryName = useMemo(() => flattenTree(tree).find((c) => c._id === category)?.name, [tree, category]);

  useEffect(() => {
    document.body.style.overflow = showFilters ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showFilters]);

  const chips = [
    q && [`“${q}”`, { search: '' }, () => setSearch('')],
    category && [categoryName || 'Category', { category: '' }],
    (minPrice || maxPrice) && [minPrice && maxPrice ? `${money(minPrice)} – ${money(maxPrice)}` : minPrice ? `From ${money(minPrice)}` : `Up to ${money(maxPrice)}`, { minPrice: '', maxPrice: '' }, () => setPrices({ min: '', max: '' })],
  ].filter(Boolean);
  const clearAll = () => {
    setSearch('');
    setPrices({ min: '', max: '' });
    setParams({});
  };

  const filterPanel = (
    <>
      <h4 className={SIDE_HEAD}>Categories</h4>
      <CategoryTree tree={tree} selected={category} onSelect={(id) => { update({ category: id }); setShowFilters(false); }} />

      <h4 className={cn(SIDE_HEAD, 'mt-[22px]')}>Price range</h4>
      <form className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[13px] text-muted" onSubmit={(e) => { submitFilters(e); setShowFilters(false); }}>
        <input className="px-2.5 py-2" type="number" min="0" inputMode="numeric" placeholder="Min ₹" value={prices.min} onChange={(e) => setPrices({ ...prices, min: e.target.value })} aria-label="Minimum price" />
        <span>to</span>
        <input className="px-2.5 py-2" type="number" min="0" inputMode="numeric" placeholder="Max ₹" value={prices.max} onChange={(e) => setPrices({ ...prices, max: e.target.value })} aria-label="Maximum price" />
        <button className="btn btn-soft btn-block col-span-full">Apply price</button>
      </form>
      {hasFilters && (
        <button className="mt-3 w-full cursor-pointer rounded-lg border-0 bg-transparent py-1.5 text-[13px] font-semibold text-primary hover:bg-primary-soft" onClick={() => { clearAll(); setShowFilters(false); }}>
          Clear all filters
        </button>
      )}
    </>
  );

  return (
    <div>
      <section className="relative mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-8 overflow-hidden rounded-[24px] bg-[linear-gradient(120deg,#312e81_0%,#4f46e5_55%,#7c3aed_100%)] px-10 py-9 text-white after:pointer-events-none after:absolute after:-top-24 after:-right-16 after:size-[320px] after:rounded-full after:bg-white/8 after:content-[''] max-lg:px-8 max-md:mb-6 max-md:grid-cols-1 max-md:rounded-[20px] max-md:px-5 max-md:py-6">
        <div className="relative z-[1]">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-indigo-100 ring-1 ring-white/15">Free delivery on every order</span>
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
          <p className="mt-0.5 mb-0 text-[13px] text-muted">{meta && !loading ? `${meta.total} product${meta.total === 1 ? '' : 's'}` : 'Loading…'}</p>
        </div>
        <div className="flex items-center gap-2 max-md:w-full">
          <button className="btn btn-ghost hidden h-10 flex-1 bg-white max-md:inline-flex" onClick={() => setShowFilters(true)}>
            <FiSliders size={15} /> Filters{chips.length > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-white">{chips.length}</span>}
          </button>
          <label className="flex items-center gap-2 text-[13px] text-muted max-md:flex-1">
            <span className="max-md:sr-only">Sort by</span>
            <select className="h-10 w-auto py-0 max-md:w-full" value={sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort by">
              {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {chips.map(([label, patch, reset]) => (
            <button key={label} type="button" onClick={() => { reset?.(); update(patch); }} className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-primary-soft px-3 py-1 text-[12.5px] font-semibold text-primary hover:bg-indigo-100">
              {label} <FiX size={13} />
            </button>
          ))}
          <button type="button" onClick={clearAll} className="border-0 bg-transparent px-1 text-[12.5px] font-semibold text-muted hover:text-ink">Clear all</button>
        </div>
      )}

      <div className="grid grid-cols-[250px_minmax(0,1fr)] items-start gap-6 max-lg:grid-cols-[220px_minmax(0,1fr)] max-lg:gap-[18px] max-md:grid-cols-1">
        <aside className="card sticky top-[160px] p-5 max-md:hidden">{filterPanel}</aside>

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
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] animate-pop-in overflow-y-auto rounded-t-[22px] bg-white px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] shadow-pop">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" aria-hidden />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="m-0 text-lg">Filters</h3>
              <button className="icon-btn" onClick={() => setShowFilters(false)} aria-label="Close"><FiX size={20} /></button>
            </div>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
