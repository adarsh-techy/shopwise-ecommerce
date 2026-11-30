import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, money } from '../api';
import { useCart } from '../cart.jsx';
import CategoryTree from '../components/CategoryTree.jsx';
import { Empty, Pager, ProductThumb, Spinner } from '../components/ui.jsx';

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [tree, setTree] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(params.get('search') || '');
  const [prices, setPrices] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  const { add } = useCart();

  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page')) || 1;
  const q = params.get('search') || '';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';

  useEffect(() => {
    api.get('/categories/tree').then((r) => setTree(r.data));
  }, []);

  useEffect(() => {
    setData(null);
    api
      .get('/products', { category, sort, page, limit: 9, search: q, minPrice, maxPrice })
      .then((r) => {
        setData(r);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [category, sort, page, q, minPrice, maxPrice]);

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

      <div className="shop-grid">
        <aside className="card sidebar">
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
            <span className="muted">{data ? `${data.meta.total} product${data.meta.total === 1 ? '' : 's'}` : ' '}</span>
            <label className="sort">
              Sort by
              <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
                <option value="newest">Newest</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                <option value="name_asc">Name: A to Z</option>
                <option value="name_desc">Name: Z to A</option>
              </select>
            </label>
          </div>

          {error && <div className="alert">{error}</div>}
          {!data && !error && <Spinner />}
          {data && data.data.length === 0 && <Empty title="No products found" hint="Try a different category or clear the filters." />}

          {data && data.data.length > 0 && (
            <div className="product-grid">
              {data.data.map((p) => {
                const onSale = p.salePrice != null && p.salePrice < p.price;
                return (
                  <article key={p._id} className="card product-card">
                    <Link to={`/products/${p._id}`} className="product-media">
                      <ProductThumb name={p.name} />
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
                        <span className={p.stock > 0 ? (p.stock <= 5 ? 'stock low' : 'stock') : 'stock out'}>
                          {p.stock > 0 ? (p.stock <= 5 ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}
                        </span>
                        <button className="btn btn-primary btn-sm" disabled={p.stock < 1} onClick={() => add(p)}>
                          Add to cart
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <Pager meta={data?.meta} onPage={(p) => update({ page: String(p) })} />
        </section>
      </div>
    </div>
  );
}
