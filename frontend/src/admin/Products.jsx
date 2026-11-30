import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { deleteProduct, fetchProducts, saveProduct } from '../features/products/productsSlice';
import { ADMIN_PAGE_SIZE, LOW_STOCK_LIMIT } from '../common/constants';
import { api } from '../common/api/client';
import { errMsg, money } from '../common/utils/format';
import { flattenTree } from '../common/components/CategoryTree.jsx';
import { Badge, ErrorNote, Modal, Pager, ProductThumb, Spinner } from '../common/components/ui.jsx';

const blank = { name: '', sku: '', description: '', image: '', price: '', salePrice: '', stock: 0, category: '', status: 'active' };

export default function Products() {
  const dispatch = useAppDispatch();
  const { items, meta, listStatus, listError } = useAppSelector((s) => s.products);
  const tree = useAppSelector((s) => s.categories.tree) || [];
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    dispatch(fetchCategoryTree());
  }, [dispatch]);

  const load = useCallback(
    () => dispatch(fetchProducts({ page, limit: ADMIN_PAGE_SIZE, search: q, status, sort: 'newest' })),
    [dispatch, page, q, status]
  );
  useEffect(() => {
    load();
  }, [load]);

  const cats = flattenTree(tree);

  const openNew = () => { setFormError(''); setModal({ ...blank, category: cats[0]?._id || '' }); };
  const openEdit = (p) => {
    setFormError('');
    setModal({ id: p._id, name: p.name, sku: p.sku, description: p.description || '', image: p.image || '', price: p.price, salePrice: p.salePrice ?? '', stock: p.stock, category: p.category?._id || '', status: p.status });
  };

  async function save() {
    const body = {
      name: modal.name,
      sku: modal.sku,
      description: modal.description,
      image: modal.image,
      price: Number(modal.price),
      salePrice: modal.salePrice === '' ? null : Number(modal.salePrice),
      stock: Number(modal.stock),
      category: modal.category,
      status: modal.status,
    };
    try {
      await dispatch(saveProduct({ id: modal.id, body })).unwrap();
      setModal(null);
      load();
    } catch (e) {
      setFormError(errMsg(e));
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await dispatch(deleteProduct(p._id)).unwrap();
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  async function pickImage(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    const data = new FormData();
    data.append('image', file);
    try {
      const r = await api.upload('/uploads', data);
      setModal((m) => ({ ...m, image: r.data.url }));
    } catch (err) {
      setFormError(errMsg(err));
    }
  }

  const set = (k) => (e) => setModal({ ...modal, [k]: e.target.value });

  return (
    <div>
      <div className="admin-head">
        <div><h2>Products</h2><p className="muted">Manage the catalogue, pricing and stock.</p></div>
        <button className="btn btn-primary" onClick={openNew}>+ New product</button>
      </div>
      <div className="card">
        <div className="filters">
          <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(search); }}>
            <input placeholder="Search name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <ErrorNote error={error || listError} />
        {listStatus !== 'ready' ? <Spinner /> : (
          <table className="table">
            <thead><tr><th>Product</th><th>Category</th><th className="right">Price</th><th className="right">Stock</th><th>Status</th><th className="right">Actions</th></tr></thead>
            <tbody>
              {items.map((p) => (
                <tr key={p._id}>
                  <td data-label="Product"><div className="user-cell"><ProductThumb name={p.name} size="xs" image={p.image} /><div><strong>{p.name}</strong><div className="muted small">{p.sku}</div></div></div></td>
                  <td data-label="Category">{p.category?.name}</td>
                  <td data-label="Price" className="right">
                    {money(p.effectivePrice)}
                    {p.salePrice != null && <div className="muted small"><s>{money(p.price)}</s></div>}
                  </td>
                  <td data-label="Stock" className="right"><span className={p.stock === 0 ? 'stock out' : p.stock <= LOW_STOCK_LIMIT ? 'stock low' : ''}>{p.stock}</span></td>
                  <td data-label="Status"><Badge tone={p.status === 'active' ? 'green' : 'gray'}>{p.status}</Badge></td>
                  <td data-label="Actions" className="right">
                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Edit</button>
                    <button className="btn btn-ghost btn-danger btn-sm" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager meta={meta} onPage={setPage} />
      </div>

      {modal && (
        <Modal
          title={modal.id ? 'Edit product' : 'New product'}
          onClose={() => setModal(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save product</button></>}
        >
          <div className="grid-2">
            <label className="field"><span>Name</span><input value={modal.name} onChange={set('name')} /></label>
            <label className="field"><span>SKU</span><input value={modal.sku} onChange={set('sku')} /></label>
          </div>
          <label className="field"><span>Description</span><textarea rows="3" value={modal.description} onChange={set('description')} /></label>
          <div className="image-field">
            <ProductThumb name={modal.name || 'Product'} category="" size="sm" image={modal.image} />
            <div className="image-inputs">
              <label className="field">
                <span>Image URL or upload</span>
                <input value={modal.image} onChange={set('image')} placeholder="https://... or /images/..." />
              </label>
              <label className="btn btn-ghost btn-sm upload-btn">
                Upload image
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pickImage} hidden />
              </label>
            </div>
          </div>
          <div className="grid-3">
            <label className="field"><span>Price (₹)</span><input type="number" min="0" value={modal.price} onChange={set('price')} /></label>
            <label className="field"><span>Sale price (₹)</span><input type="number" min="0" value={modal.salePrice} onChange={set('salePrice')} placeholder="Optional" /></label>
            <label className="field"><span>Stock</span><input type="number" min="0" value={modal.stock} onChange={set('stock')} /></label>
          </div>
          <div className="grid-2">
            <label className="field">
              <span>Category</span>
              <select value={modal.category} onChange={set('category')}>
                <option value="">Select...</option>
                {cats.map((o) => <option key={o._id} value={o._id}>{'— '.repeat(o.depth)}{o.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select value={modal.status} onChange={set('status')}><option value="active">Active</option><option value="inactive">Inactive</option></select>
            </label>
          </div>
          <ErrorNote error={formError} />
        </Modal>
      )}
    </div>
  );
}
