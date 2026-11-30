import { useState } from 'react';
import { api, dateTime } from '../api';
import { useAuth } from '../auth.jsx';
import { ErrorNote } from '../components/ui.jsx';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', password: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function save(e) {
    e.preventDefault();
    setMsg('');
    setError('');
    const body = { name: form.name, phone: form.phone };
    if (form.password) body.password = form.password;
    try {
      const r = await api.patch('/users/me', body);
      setUser(r.data);
      setForm({ ...form, password: '' });
      setMsg('Profile updated');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="narrow">
      <h2 className="page-title">Profile</h2>
      <div className="card profile-head">
        <div className="avatar lg">{user.name[0].toUpperCase()}</div>
        <div>
          <strong>{user.name}</strong>
          <div className="muted">{user.email}</div>
          <div className="muted small">{user.role} · member since {dateTime(user.createdAt).split(',')[0]}</div>
        </div>
      </div>
      <form className="card form" onSubmit={save}>
        <label className="field"><span>Full name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} /></label>
        <label className="field"><span>Phone</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label className="field"><span>New password</span><input type="password" placeholder="Leave empty to keep current" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <ErrorNote error={error} />
        {msg && <div className="alert success">{msg}</div>}
        <button className="btn btn-primary">Save changes</button>
      </form>
    </div>
  );
}
