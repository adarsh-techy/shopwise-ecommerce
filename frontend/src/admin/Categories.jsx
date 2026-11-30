import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { deleteCategory, fetchCategoryTree, saveCategory } from '../features/categories/categoriesSlice';
import { errMsg } from '../common/utils/format';
import { flattenTree } from '../common/components/CategoryTree.jsx';
import { Badge, ErrorNote, Modal, Spinner } from '../common/components/ui.jsx';

function findNode(tree, id) {
  for (const n of tree) {
    if (n._id === id) return n;
    const f = findNode(n.children, id);
    if (f) return f;
  }
  return null;
}

function collectIds(node, out = new Set()) {
  out.add(node._id);
  node.children.forEach((c) => collectIds(c, out));
  return out;
}

function pathTo(tree, id, trail = []) {
  for (const n of tree) {
    const next = [...trail, n.name];
    if (n._id === id) return next;
    const found = pathTo(n.children, id, next);
    if (found) return found;
  }
  return null;
}

function countAll(tree) {
  return tree.reduce((n, c) => n + 1 + countAll(c.children), 0);
}

function depthOf(tree) {
  return tree.reduce((d, c) => Math.max(d, 1 + depthOf(c.children)), 0);
}

// keeps a node if it matches or any child matches
function filterTree(nodes, q) {
  if (!q) return nodes;
  return nodes
    .map((n) => {
      const kids = filterTree(n.children, q);
      const self = n.name.toLowerCase().includes(q);
      return self || kids.length ? { ...n, children: self ? n.children : kids } : null;
    })
    .filter(Boolean);
}

function Row({ node, depth, expanded, toggle, forceOpen, onAdd, onEdit, onDelete }) {
  const hasKids = node.children.length > 0;
  const open = forceOpen || expanded.has(node._id);
  return (
    <>
      <div className="cat-row" style={{ paddingLeft: 12 + depth * 28 }}>
        <button className={`tree-toggle ${hasKids ? '' : 'invisible'}`} onClick={() => toggle(node._id)} aria-label="Expand or collapse">
          {open ? '▾' : '▸'}
        </button>
        <div className="cat-name">
          <strong>{node.name}</strong>
          {!node.isActive && <Badge tone="gray">hidden</Badge>}
        </div>
        <div className="cat-meta">
          <span className="chip" title="Products in this category and everything below it">{node.totalProducts} product{node.totalProducts === 1 ? '' : 's'}</span>
          {hasKids && <span className="chip chip-soft">{node.children.length} sub</span>}
        </div>
        <div className="row-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => onAdd(node._id)}>+ Sub</button>
          <button className="btn btn-ghost btn-sm" onClick={() => onEdit(node)}>Edit</button>
          <button className="btn btn-ghost btn-danger btn-sm" onClick={() => onDelete(node)}>Delete</button>
        </div>
      </div>
      {hasKids && open &&
        node.children.map((c) => (
          <Row key={c._id} node={c} depth={depth + 1} expanded={expanded} toggle={toggle} forceOpen={forceOpen} onAdd={onAdd} onEdit={onEdit} onDelete={onDelete} />
        ))}
    </>
  );
}

export default function Categories() {
  const dispatch = useAppDispatch();
  const tree = useAppSelector((s) => s.categories.tree);
  const loadError = useAppSelector((s) => s.categories.error);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(new Set());
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const load = useCallback(() => dispatch(fetchCategoryTree()), [dispatch]);
  useEffect(() => {
    load();
  }, [load]);

  const q = search.trim().toLowerCase();
  const visible = useMemo(() => (tree ? filterTree(tree, q) : []), [tree, q]);

  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const expandAll = () => setExpanded(new Set(flattenTree(tree).map((n) => n._id)));
  const collapseAll = () => setExpanded(new Set());

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  function openNew(parent = '') {
    setFormError('');
    if (parent) setExpanded((p) => new Set(p).add(parent));
    setModal({ name: '', description: '', parent, isActive: true });
  }
  function openEdit(n) {
    setFormError('');
    setModal({ id: n._id, name: n.name, description: n.description || '', parent: n.parent || '', isActive: n.isActive, original: n });
  }

  async function save() {
    const body = { name: modal.name.trim(), description: modal.description, parent: modal.parent || null, isActive: modal.isActive };
    try {
      await dispatch(saveCategory({ id: modal.id, body })).unwrap();
      setModal(null);
      flash(modal.id ? 'Category updated' : 'Category created');
      load();
    } catch (e) {
      setFormError(errMsg(e));
    }
  }

  async function confirmDelete() {
    try {
      await dispatch(deleteCategory(toDelete._id)).unwrap();
      setToDelete(null);
      flash('Category deleted');
      load();
    } catch (e) {
      setDeleteError(errMsg(e));
    }
  }

  const total = tree ? countAll(tree) : 0;
  const blockedIds = modal?.id && tree ? collectIds(findNode(tree, modal.id) || { _id: modal.id, children: [] }) : new Set();
  const options = tree ? flattenTree(tree).filter((o) => !blockedIds.has(o._id)) : [];
  const newPath = modal?.parent && tree ? pathTo(tree, modal.parent) : null;
  const moving = modal?.id && String(modal.parent || '') !== String(modal.original?.parent || '');

  const del = toDelete;
  const delKids = del ? del.children.length : 0;
  const delProducts = del ? del.productCount : 0;
  const blocked = delKids > 0 || delProducts > 0;

  return (
    <div>
      <div className="admin-head">
        <div>
          <h2>Categories</h2>
          <p className="muted">Organise the catalogue as a tree, as deep as you need.</p>
        </div>
        <button className="btn btn-primary" onClick={() => openNew()}>+ New category</button>
      </div>

      {tree && (
        <div className="mini-stats">
          <div className="card"><strong>{total}</strong><span>Categories</span></div>
          <div className="card"><strong>{tree.length}</strong><span>Top level</span></div>
          <div className="card"><strong>{depthOf(tree)}</strong><span>Levels deep</span></div>
          <div className="card"><strong>{tree.reduce((n, c) => n + c.totalProducts, 0)}</strong><span>Products filed</span></div>
        </div>
      )}

      {notice && <div className="alert success">{notice}</div>}
      <ErrorNote error={error || loadError} />

      <div className="card cat-card">
        <div className="cat-toolbar">
          <input className="cat-search" placeholder="Search categories" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="cat-toolbar-actions">
            <button className="btn btn-ghost btn-sm" onClick={expandAll}>Expand all</button>
            <button className="btn btn-ghost btn-sm" onClick={collapseAll}>Collapse all</button>
          </div>
        </div>
        {!tree ? (
          <Spinner />
        ) : visible.length === 0 ? (
          <div className="empty"><h4>{q ? 'No category matches that search' : 'No categories yet'}</h4><p>{q ? 'Try a different name.' : 'Create the first one to get started.'}</p></div>
        ) : (
          visible.map((n) => (
            <Row key={n._id} node={n} depth={0} expanded={expanded} toggle={toggle} forceOpen={!!q} onAdd={openNew} onEdit={openEdit} onDelete={(c) => { setDeleteError(''); setToDelete(c); }} />
          ))
        )}
      </div>

      {modal && (
        <Modal
          title={modal.id ? `Edit "${modal.original.name}"` : 'New category'}
          onClose={() => setModal(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={!modal.name.trim()}>{modal.id ? 'Save changes' : 'Create category'}</button>
            </>
          }
        >
          <label className="field"><span>Name</span><input autoFocus value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} placeholder="e.g. Laptops" /></label>
          <label className="field">
            <span>Parent category</span>
            <select value={modal.parent} onChange={(e) => setModal({ ...modal, parent: e.target.value })}>
              <option value="">None (top level)</option>
              {options.map((o) => <option key={o._id} value={o._id}>{'\u00A0\u00A0'.repeat(o.depth)}{o.depth ? '└ ' : ''}{o.name}</option>)}
            </select>
          </label>
          <div className="path-preview">
            <span className="muted small">Will be placed at</span>
            <div>{newPath ? [...newPath, modal.name.trim() || '(new)'].join('  ›  ') : `Top level  ›  ${modal.name.trim() || '(new)'}`}</div>
          </div>
          {moving && modal.original.children.length > 0 && (
            <div className="alert warn">Moving this category also moves its {modal.original.children.length} subcategor{modal.original.children.length === 1 ? 'y' : 'ies'} and all their products.</div>
          )}
          {modal.id && <p className="muted small hint">Categories below this one are not offered as a parent, that would create a loop.</p>}
          <label className="field"><span>Description</span><textarea rows="2" value={modal.description} onChange={(e) => setModal({ ...modal, description: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={modal.isActive} onChange={(e) => setModal({ ...modal, isActive: e.target.checked })} /> Visible in the store</label>
          <ErrorNote error={formError} />
        </Modal>
      )}

      {del && (
        <Modal
          title={blocked ? `Cannot delete "${del.name}" yet` : `Delete "${del.name}"?`}
          onClose={() => setToDelete(null)}
          footer={
            blocked ? (
              <button className="btn btn-primary" onClick={() => setToDelete(null)}>Got it</button>
            ) : (
              <>
                <button className="btn btn-ghost" onClick={() => setToDelete(null)}>Cancel</button>
                <button className="btn btn-danger-solid" onClick={confirmDelete}>Delete category</button>
              </>
            )
          }
        >
          {blocked ? (
            <div className="block-list">
              {delKids > 0 && <p>It has <strong>{delKids} subcategor{delKids === 1 ? 'y' : 'ies'}</strong> ({del.children.map((c) => c.name).join(', ')}). Delete them first, or move them to another parent with Edit.</p>}
              {delProducts > 0 && <p>It still holds <strong>{delProducts} product{delProducts === 1 ? '' : 's'}</strong>. Move them to another category from the Products page, or delete them.</p>}
            </div>
          ) : (
            <p>This removes the category for good. It has no subcategories and no products, so nothing else is affected.</p>
          )}
          <ErrorNote error={deleteError} />
        </Modal>
      )}
    </div>
  );
}
