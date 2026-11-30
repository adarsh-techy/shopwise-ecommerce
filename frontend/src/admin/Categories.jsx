import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { flattenTree } from '../components/CategoryTree.jsx';
import { ErrorNote, Modal, Spinner } from '../components/ui.jsx';

function descendantIds(node, out = new Set()) {
  out.add(node._id);
  node.children.forEach((c) => descendantIds(c, out));
  return out;
}

function findNode(tree, id) {
  for (const n of tree) {
    if (n._id === id) return n;
    const f = findNode(n.children, id);
    if (f) return f;
  }
  return null;
}

function Row({ node, depth, onAdd, onEdit, onDelete }) {
  return (
    <>
      <div className="cat-row" style={{ paddingLeft: 16 + depth * 26 }}>
        <span className="cat-branch">{depth > 0 ? '└' : '●'}</span>
        <div className="cat-name">
          <strong>{node.name}</strong>
          {!node.isActive && <span className="badge badge-gray">hidden</span>}
          {node.children.length > 0 && <span className="muted small">{node.children.length} sub</span>}
        </div>
        <div className="row-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => onAdd(node._id)}>+ Sub</button>
          <button className="btn btn-ghost btn-sm" onClick={() => onEdit(node)}>Edit</button>
          <button className="btn btn-ghost btn-danger btn-sm" onClick={() => onDelete(node)}>Delete</button>
        </div>
      </div>
      {node.children.map((c) => (
        <Row key={c._id} node={c} depth={depth + 1} onAdd={onAdd} onEdit={onEdit} onDelete={onDelete} />
      ))}
    </>
  );
}

export default function Categories() {
  const [tree, setTree] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // { id?, name, description, parent, isActive }
  const [formError, setFormError] = useState('');

  const load = useCallback(() => {
    api.get('/categories/tree').then((r) => setTree(r.data)).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const openNew = (parent = '') => { setFormError(''); setModal({ name: '', description: '', parent, isActive: true }); };
  const openEdit = (n) => { setFormError(''); setModal({ id: n._id, name: n.name, description: n.description || '', parent: n.parent || '', isActive: n.isActive }); };

  async function save() {
    const body = { name: modal.name, description: modal.description, parent: modal.parent || null, isActive: modal.isActive };
    try {
      if (modal.id) await api.put(`/categories/${modal.id}`, body);
      else await api.post('/categories', body);
      setModal(null);
      load();
    } catch (e) {
      setFormError(e.message);
    }
  }

  async function remove(n) {
    if (!window.confirm(`Delete "${n.name}"?`)) return;
    setError('');
    try {
      await api.del(`/categories/${n._id}`);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  // when editing, a category can't be moved under itself or its own children
  const blocked = modal?.id && tree ? descendantIds(findNode(tree, modal.id) || { _id: modal.id, children: [] }) : new Set();
  const options = tree ? flattenTree(tree).filter((o) => !blocked.has(o._id)) : [];

  return (
    <div>
      <div className="admin-head">
        <div><h2>Categories</h2><p className="muted">Nest them as deep as you like. Moving a category moves everything under it.</p></div>
        <button className="btn btn-primary" onClick={() => openNew()}>+ New category</button>
      </div>
      <ErrorNote error={error} />
      <div className="card cat-card">
        {!tree ? <Spinner /> : tree.length === 0 ? <div className="empty"><h4>No categories yet</h4></div> : (
          tree.map((n) => <Row key={n._id} node={n} depth={0} onAdd={openNew} onEdit={openEdit} onDelete={remove} />)
        )}
      </div>

      {modal && (
        <Modal
          title={modal.id ? 'Edit category' : 'New category'}
          onClose={() => setModal(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={!modal.name.trim()}>Save</button></>}
        >
          <label className="field"><span>Name</span><input autoFocus value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} /></label>
          <label className="field">
            <span>Parent</span>
            <select value={modal.parent} onChange={(e) => setModal({ ...modal, parent: e.target.value })}>
              <option value="">None (top level)</option>
              {options.map((o) => <option key={o._id} value={o._id}>{'— '.repeat(o.depth)}{o.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Description</span><textarea rows="2" value={modal.description} onChange={(e) => setModal({ ...modal, description: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={modal.isActive} onChange={(e) => setModal({ ...modal, isActive: e.target.checked })} /> Visible in the store</label>
          <ErrorNote error={formError} />
        </Modal>
      )}
    </div>
  );
}
