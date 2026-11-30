import { useCallback, useEffect, useState } from 'react';
import { api, dateTime } from '../api';
import { useAuth } from '../auth.jsx';
import { Badge, ErrorNote, Pager, Spinner } from '../components/ui.jsx';

export default function Users() {
  const { user: me } = useAuth();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/users', { page, limit: 10, role, search: q }).then(setData).catch((e) => setError(e.message));
  }, [page, role, q]);
  useEffect(load, [load]);

  async function toggle(u) {
    setError('');
    try {
      await api.patch(`/users/${u._id}/status`, { isActive: !u.isActive });
      load();
    } catch (e) {
      setError(e.message);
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
        <ErrorNote error={error} />
        {!data ? <Spinner /> : (
          <table className="table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th className="right">Action</th></tr></thead>
            <tbody>
              {data.data.map((u) => (
                <tr key={u._id}>
                  <td>
                    <div className="user-cell">
                      <div className="avatar sm">{u.name[0].toUpperCase()}</div>
                      <div><strong>{u.name}</strong><div className="muted small">{u.email}</div></div>
                    </div>
                  </td>
                  <td><Badge tone={u.role === 'admin' ? 'violet' : 'gray'}>{u.role}</Badge></td>
                  <td><Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge></td>
                  <td className="muted">{dateTime(u.createdAt).split(',').slice(0, 2).join(',')}</td>
                  <td className="right">
                    <button className={`btn btn-sm ${u.isActive ? 'btn-ghost btn-danger' : 'btn-soft'}`} disabled={u._id === me._id} onClick={() => toggle(u)}>
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager meta={data?.meta} onPage={setPage} />
      </div>
    </div>
  );
}
