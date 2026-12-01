import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { addItem } from '../features/cart/cartSlice';
import { register } from '../features/auth/authSlice';
import { errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import PasswordField from '../common/components/PasswordField.jsx';
import AuthShell from './AuthShell.jsx';

export default function Register() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await dispatch(register(form)).unwrap();
      if (location.state?.pendingAdd) dispatch(addItem(location.state.pendingAdd));
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute.">
      <form onSubmit={submit} className="mt-[26px]">
        <label className="field"><span>Full name</span><input required minLength={2} autoFocus value={form.name} onChange={set('name')} /></label>
        <label className="field"><span>Email</span><input type="email" required value={form.email} onChange={set('email')} /></label>
        <PasswordField required minLength={8} placeholder="At least 8 characters" hint="Use 8 or more characters" value={form.password} onChange={set('password')} />
        <ErrorNote error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Creating...' : 'Sign up'}</button>
      </form>
      <p className="mt-[22px] text-center text-muted">Already have an account? <Link to="/login" state={location.state}>Log in</Link></p>
    </AuthShell>
  );
}
