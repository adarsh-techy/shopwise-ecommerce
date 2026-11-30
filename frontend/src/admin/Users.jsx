import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { createUser, fetchRoles, fetchUsers, setUserActive, setUserRole } from '../features/users/usersSlice';
import { ADMIN_PAGE_SIZE } from '../common/constants';
import { dateTime, errMsg } from '../common/utils/format';
import PasswordField from '../common/components/PasswordField.jsx';
import { Badge, ErrorNote, Modal, Pager, Spinner } from '../common/components/ui.jsx';

const blank = { name: '', email: '', phone: '', password: '', role: 'customer' };

export default function Users() {
  const dispatch = useAppDispatch();
  const me = useAppSelector(selectUser);
  const { items, meta, loaded, error: loadError, roles } = useAppSelector((s) => s.users);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState('');

  const load = useCallback(() => dispatch(fetchUsers({ page, limit: ADMIN_PAGE_SIZE, role, search: q })), [dispatch, page, role, q]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    dispatch(fetchRoles());
  }, [dispatch]);

  async function run(action) {
    setError('');
    try {
      await action;
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  async function create(e) {
    e.preventDefault();
    setFormError('');
    try {
      await dispatch(createUser(modal)).unwrap();
      setModal(null);
      load();
    } catch (err) {
      setFormError(errMsg(err));
    }
  }

  const set = (k) => (e) => setModal({ ...modal, [k]: e.target.value });

  return (
    <div>
      <div className="admin-head">
        <div><h2>Users</h2><p className="muted">Create accounts, assign roles and switch access on or off.</p></div>
        <button className="btn btn-primary" onClick={() => { setFormError(''); setModal({ ...blank }); }}>+ New user</button>
      </div>
      <div className="card">
        <div className="filters">
          <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(search); }}>
            <input placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            {roles.map((r) => <option key={r.name} value={r.name}>{r.name}</option>)}
          </select>
        </div>
        <ErrorNote error={error || loadError} />
        {!loaded ? <Spinner /> : (
          <table className="table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th className="right">Action</th></tr></thead>
            <tbody>
              {items.map((u) => (
                <tr key={u._id}>
                  <td data-label="User">
                    <div className="user-cell">
                      <div className="avatar sm">{u.name[0].toUpperCase()}</div>
                      <div><strong>{u.name}</strong><div className="muted small">{u.email}</div></div>
                    </div>
                  </td>
                  <td data-label="Role">
                    {u._id === me._id ? (
                      <Badge tone="violet">{u.role}</Badge>
                    ) : (
                      <select className="inline-select" value={u.role} onChange={(e) => run(dispatch(setUserRole({ id: u._id, role: e.target.value })).unwrap())}>
                        {roles.map((r) => <option key={r.name} value={r.name}>{r.name}</option>)}
                      </select>
                    )}
                  </td>
                  <td data-label="Status"><Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge></td>
                  <td data-label="Joined" className="muted">{dateTime(u.createdAt).split(',').slice(0, 2).join(',')}</td>
                  <td data-label="Action" className="right">
                    <button className={`btn btn-sm ${u.isActive ? 'btn-ghost btn-danger' : 'btn-soft'}`} disabled={u._id === me._id} onClick={() => run(dispatch(setUserActive({ id: u._id, isActive: !u.isActive })).unwrap())}>
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager meta={meta} onPage={setPage} />
      </div>

      {modal && (
        <Modal title="New user" onClose={() => setModal(null)}>
          <form className="form" onSubmit={create}>
            <div className="grid-2">
              <label className="field"><span>Full name</span><input required minLength={2} autoFocus value={modal.name} onChange={set('name')} /></label>
              <label className="field"><span>Phone</span><input value={modal.phone} onChange={set('phone')} /></label>
            </div>
            <label className="field"><span>Email</span><input type="email" required value={modal.email} onChange={set('email')} /></label>
            <div className="grid-2">
              <PasswordField required minLength={8} hint="At least 8 characters" value={modal.password} onChange={set('password')} />
              <label className="field">
                <span>Role</span>
                <select value={modal.role} onChange={set('role')}>
                  {roles.map((r) => <option key={r.name} value={r.name}>{r.name}</option>)}
                </select>
              </label>
            </div>
            <ErrorNote error={formError} />
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary">Create user</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
