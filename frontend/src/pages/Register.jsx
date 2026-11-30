import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { register } from '../features/auth/authSlice';
import { errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import AuthShell from './AuthShell.jsx';

export default function Register() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await dispatch(register(form)).unwrap();
      navigate('/', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute.">
      <form onSubmit={submit} className="form">
        <label className="field"><span>Full name</span><input required minLength={2} autoFocus value={form.name} onChange={set('name')} /></label>
        <label className="field"><span>Email</span><input type="email" required value={form.email} onChange={set('email')} /></label>
        <label className="field"><span>Password</span><input type="password" required minLength={8} placeholder="At least 8 characters" value={form.password} onChange={set('password')} /></label>
        <ErrorNote error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Creating...' : 'Sign up'}</button>
      </form>
      <p className="auth-alt">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthShell>
  );
}
