import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { fetchUsers, setUserActive } from '../features/users/usersSlice';
import { ADMIN_PAGE_SIZE } from '../common/constants';
import { dateTime, errMsg } from '../common/utils/format';
import { Badge, ErrorNote, Pager, Spinner } from '../common/components/ui.jsx';

export default function Users() {
  const dispatch = useAppDispatch();
  const me = useAppSelector(selectUser);
  const { items, meta, loaded, error: loadError } = useAppSelector((s) => s.users);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => dispatch(fetchUsers({ page, limit: ADMIN_PAGE_SIZE, role, search: q })), [dispatch, page, role, q]);
  useEffect(() => {
    load();
  }, [load]);

  async function toggle(u) {
    setError('');
    try {
      await dispatch(setUserActive({ id: u._id, isActive: !u.isActive })).unwrap();
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <div>
      <div className="admin-head">
        <div><h2>Users</h2><p className="muted">Activate or deactivate accounts. Deactivated users are locked out immediately.</p></div>
      </div>
      <div className="card">
        <div className="filters">
          <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(search); }}>
            <input placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            <option value="customer">Customers</option>
            <option value="admin">Admins</option>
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
                  <td data-label="Role"><Badge tone={u.role === 'admin' ? 'violet' : 'gray'}>{u.role}</Badge></td>
                  <td data-label="Status"><Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge></td>
                  <td data-label="Joined" className="muted">{dateTime(u.createdAt).split(',').slice(0, 2).join(',')}</td>
                  <td data-label="Action" className="right">
                    <button className={`btn btn-sm ${u.isActive ? 'btn-ghost btn-danger' : 'btn-soft'}`} disabled={u._id === me._id} onClick={() => toggle(u)}>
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
    </div>
  );
}
