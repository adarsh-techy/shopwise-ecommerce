import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { deleteRole, fetchPermissions, fetchRoles, saveRole } from '../features/users/usersSlice';
import { errMsg } from '../common/utils/format';
import { Badge, ErrorNote, Modal } from '../common/components/ui.jsx';

export default function Roles() {
  const dispatch = useAppDispatch();
  const { roles, permissions } = useAppSelector((s) => s.users);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const load = useCallback(() => dispatch(fetchRoles()), [dispatch]);
  useEffect(() => {
    load();
    dispatch(fetchPermissions());
  }, [load, dispatch]);

  const labelOf = (key) => permissions.find((p) => p.key === key)?.label || key;

  function toggle(key) {
    const has = modal.permissions.includes(key);
    setModal({ ...modal, permissions: has ? modal.permissions.filter((k) => k !== key) : [...modal.permissions, key] });
  }

  async function save(e) {
    e.preventDefault();
    setFormError('');
    const body = modal.isNew
      ? { name: modal.name, description: modal.description, permissions: modal.permissions }
      : { description: modal.description, permissions: modal.permissions };
    try {
      await dispatch(saveRole({ name: modal.name, body, isNew: modal.isNew })).unwrap();
      setModal(null);
      load();
    } catch (err) {
      setFormError(errMsg(err));
    }
  }

  async function remove(r) {
    if (!window.confirm(`Delete the "${r.name}" role?`)) return;
    setError('');
    try {
      await dispatch(deleteRole(r.name)).unwrap();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  const locked = modal && !modal.isNew && modal.name === 'admin';

  return (
    <div>
      <div className="admin-head">
        <div><h2>Roles and permissions</h2><p className="muted">Decide what each role can do. Changes apply on the next request.</p></div>
        <button className="btn btn-primary" onClick={() => { setFormError(''); setModal({ isNew: true, name: '', description: '', permissions: [] }); }}>+ New role</button>
      </div>
      <ErrorNote error={error} />
      <div className="role-grid">
        {roles.map((r) => (
          <div key={r.name} className="card pad role-card">
            <div className="role-top">
              <h4>{r.name}</h4>
              {r.isSystem && <Badge tone="violet">Built in</Badge>}
            </div>
            <p className="muted small">{r.description || 'No description'} · {r.userCount} user{r.userCount === 1 ? '' : 's'}</p>
            <ul className="perm-list">
              {r.permissions.length === 0 && <li className="muted">No admin permissions</li>}
              {r.permissions.map((p) => <li key={p}>{labelOf(p)}</li>)}
            </ul>
            <div className="role-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => { setFormError(''); setModal({ ...r, isNew: false }); }}>{r.name === 'admin' ? 'View' : 'Edit'}</button>
              {!r.isSystem && <button className="btn btn-ghost btn-danger btn-sm" onClick={() => remove(r)}>Delete</button>}
            </div>
          </div>
        ))}
      </div>

      {modal && (
        <Modal title={modal.isNew ? 'New role' : `Role: ${modal.name}`} onClose={() => setModal(null)}>
          <form className="form" onSubmit={save}>
            {modal.isNew && (
              <label className="field"><span>Name</span><input required autoFocus placeholder="for example manager" pattern="[a-zA-Z][a-zA-Z0-9_-]*" value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} /></label>
            )}
            <label className="field"><span>Description</span><input disabled={locked} value={modal.description || ''} onChange={(e) => setModal({ ...modal, description: e.target.value })} /></label>
            <div className="field">
              <span>Permissions</span>
              <div className="perm-picker">
                {permissions.map((p) => (
                  <label key={p.key} className="perm-option">
                    <input type="checkbox" disabled={locked} checked={locked || modal.permissions.includes(p.key)} onChange={() => toggle(p.key)} />
                    <div><strong>{p.key}</strong><small>{p.label}</small></div>
                  </label>
                ))}
              </div>
            </div>
            {locked && <p className="muted small">The admin role always has every permission and cannot be changed.</p>}
            <ErrorNote error={formError} />
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Close</button>
              {!locked && <button className="btn btn-primary">Save role</button>}
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
