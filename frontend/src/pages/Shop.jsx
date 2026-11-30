import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { addItem } from '../features/cart/cartSlice';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { fetchProducts } from '../features/products/productsSlice';
import { SHOP_PAGE_SIZE, SORT_OPTIONS, LOW_STOCK_LIMIT } from '../common/constants';
import { money } from '../common/utils/format';
import CategoryTree from '../common/components/CategoryTree.jsx';
import { Empty, Pager, ProductThumb, SkeletonGrid } from '../common/components/ui.jsx';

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
        <form className="searchbar" onSubmit={submitFilters}>
          <input placeholder="Search products or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn btn-primary">Search</button>
        </form>
      </section>

      <div className="perks">
        <div><span className="perk-ico">🚚</span><div><strong>Free delivery</strong><small>On every order</small></div></div>
        <div><span className="perk-ico">🔒</span><div><strong>Secure checkout</strong><small>Prices checked on the server</small></div></div>
        <div><span className="perk-ico">↩</span><div><strong>Easy cancellation</strong><small>Cancel while pending</small></div></div>
        <div><span className="perk-ico">✔</span><div><strong>Live stock</strong><small>No overselling</small></div></div>
      </div>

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
              {items.map((p) => {
                const onSale = p.salePrice != null && p.salePrice < p.price;
                return (
                  <article key={p._id} className="card product-card">
                    <Link to={`/products/${p._id}`} className="product-media">
                      <ProductThumb name={p.name} category={p.category?.name} />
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
                        <span className={p.stock > 0 ? (p.stock <= LOW_STOCK_LIMIT ? 'stock low' : 'stock') : 'stock out'}>
                          {p.stock > 0 ? (p.stock <= LOW_STOCK_LIMIT ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}
                        </span>
                        <button className="btn btn-primary btn-sm" disabled={p.stock < 1} onClick={() => dispatch(addItem({ product: p }))}>
                          Add to cart
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <Pager meta={meta} onPage={(p) => update({ page: String(p) })} />
        </section>
      </div>
    </div>
  );
}
