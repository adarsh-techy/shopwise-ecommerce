import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api';
import { flattenTree } from '../components/CategoryTree.jsx';
import { Badge, ErrorNote, Modal, Pager, ProductThumb, Spinner } from '../components/ui.jsx';

const blank = { name: '', sku: '', description: '', price: '', salePrice: '', stock: 0, category: '', status: 'active' };

export default function Products() {
  const [data, setData] = useState(null);
  const [tree, setTree] = useState([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState('');

  useEffect(() => { api.get('/categories/tree').then((r) => setTree(r.data)); }, []);

  const load = useCallback(() => {
    api.get('/products', { page, limit: 10, search: q, status, sort: 'newest' }).then(setData).catch((e) => setError(e.message));
  }, [page, q, status]);
  useEffect(load, [load]);

  const cats = flattenTree(tree);

  const openNew = () => { setFormError(''); setModal({ ...blank, category: cats[0]?._id || '' }); };
  const openEdit = (p) => {
    setFormError('');
    setModal({ id: p._id, name: p.name, sku: p.sku, description: p.description || '', price: p.price, salePrice: p.salePrice ?? '', stock: p.stock, category: p.category?._id || '', status: p.status });
  };

  async function save() {
    const body = {
      name: modal.name,
      sku: modal.sku,
      description: modal.description,
      price: Number(modal.price),
      salePrice: modal.salePrice === '' ? null : Number(modal.salePrice),
      stock: Number(modal.stock),
      category: modal.category,
      status: modal.status,
    };
    try {
      if (modal.id) await api.put(`/products/${modal.id}`, body);
      else await api.post('/products', body);
      setModal(null);
      load();
    } catch (e) {
      setFormError(e.message);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await api.del(`/products/${p._id}`);
      load();
    } catch (e) {
      setError(e.message);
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
        <ErrorNote error={error} />
        {!data ? <Spinner /> : (
          <table className="table">
            <thead><tr><th>Product</th><th>Category</th><th className="right">Price</th><th className="right">Stock</th><th>Status</th><th className="right">Actions</th></tr></thead>
            <tbody>
              {data.data.map((p) => (
                <tr key={p._id}>
                  <td><div className="user-cell"><ProductThumb name={p.name} size="xs" /><div><strong>{p.name}</strong><div className="muted small">{p.sku}</div></div></div></td>
                  <td>{p.category?.name}</td>
                  <td className="right">
                    {money(p.effectivePrice)}
                    {p.salePrice != null && <div className="muted small"><s>{money(p.price)}</s></div>}
                  </td>
                  <td className="right"><span className={p.stock === 0 ? 'stock out' : p.stock <= 5 ? 'stock low' : ''}>{p.stock}</span></td>
                  <td><Badge tone={p.status === 'active' ? 'green' : 'gray'}>{p.status}</Badge></td>
                  <td className="right">
                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Edit</button>
                    <button className="btn btn-ghost btn-danger btn-sm" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager meta={data?.meta} onPage={setPage} />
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
