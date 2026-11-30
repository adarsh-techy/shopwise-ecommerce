import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { fetchProducts } from '../features/products/productsSlice';
import { SHOP_PAGE_SIZE, SORT_OPTIONS } from '../common/constants';
import CategoryTree from '../common/components/CategoryTree.jsx';
import ProductCard from '../common/components/ProductCard.jsx';
import ProductRow from '../common/components/ProductRow.jsx';
import { Empty, Pager, SkeletonGrid } from '../common/components/ui.jsx';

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

  return (
    <div className="shop">
      <section className="hero">
        <div>
          <h1>Find something you will actually use</h1>
          <p>Browse the catalogue by category, compare prices and order in a couple of clicks.</p>
        </div>
      </section>

      {!hasFilters && (
        <div className="rows">
          <ProductRow rowKey="new" title="New arrivals" hint="Fresh in the catalogue" params={{ sort: 'newest', limit: 10 }} />
          {tree.map((c) => (
            <ProductRow key={c._id} rowKey={`cat-${c._id}`} title={c.name} params={{ category: c._id, limit: 10 }} viewAll={`/?category=${c._id}`} />
          ))}
        </div>
      )}

      <div className="shop-grid">
        <button className="btn btn-ghost filter-toggle" onClick={() => setShowFilters(!showFilters)}>
          {showFilters ? 'Hide filters' : 'Filters'}{hasFilters ? ' •' : ''}
        </button>
        <aside className={`card sidebar ${showFilters ? 'open' : ''}`}>
          <h4>Categories</h4>
          <CategoryTree tree={tree} selected={category} onSelect={(id) => update({ category: id })} />

          <h4 className="mt">Price range</h4>
          <form className="price-form" onSubmit={submitFilters}>
            <input type="number" min="0" placeholder="Min" value={prices.min} onChange={(e) => setPrices({ ...prices, min: e.target.value })} />
            <span>to</span>
            <input type="number" min="0" placeholder="Max" value={prices.max} onChange={(e) => setPrices({ ...prices, max: e.target.value })} />
            <button className="btn btn-soft btn-block">Apply</button>
          </form>
          {hasFilters && (
            <button
              className="link-btn"
              onClick={() => {
                setSearch('');
                setPrices({ min: '', max: '' });
                setParams({});
              }}
            >
              Clear all filters
            </button>
          )}
        </aside>

        <section>
          <div className="toolbar">
            <span className="muted">{meta && !loading ? `${meta.total} product${meta.total === 1 ? '' : 's'}` : ' '}</span>
            <label className="sort">
              Sort by
              <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
                {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          {listError && <div className="alert">{listError}</div>}
          {loading && !listError && <SkeletonGrid />}
          {!loading && !listError && items.length === 0 && <Empty title="No products found" hint="Try a different category or clear the filters." />}

          {!loading && items.length > 0 && (
            <div className="product-grid">
              {items.map((p) => <ProductCard key={p._id} product={p} />)}
            </div>
          )}
          <Pager meta={meta} onPage={(p) => update({ page: String(p) })} />
        </section>
      </div>
    </div>
  );
}
