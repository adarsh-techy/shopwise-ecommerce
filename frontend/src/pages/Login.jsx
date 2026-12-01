import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../common/api/client';
import { useAppDispatch } from '../app/hooks';
import { addItem } from '../features/cart/cartSlice';
import { login } from '../features/auth/authSlice';
import { isAdmin } from '../common/utils/access';
import { errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import PasswordField from '../common/components/PasswordField.jsx';
import AuthShell from './AuthShell.jsx';

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [canReset, setCanReset] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .get('/config')
      .then((r) => alive && setCanReset(Boolean(r.data?.passwordReset)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await dispatch(login(form)).unwrap();
      const pending = location.state?.pendingAdd;
      if (pending && user.role === 'customer') dispatch(addItem(pending));
      navigate(location.state?.from || (isAdmin(user) ? '/admin' : '/'), { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see your orders and check out faster.">
      <form onSubmit={submit} className="mt-[26px]">
        <label className="field"><span>Email</span><input type="email" required autoFocus value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <PasswordField required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {canReset && <div className="-mt-1.5 mb-3.5 text-right text-[13px]"><Link to="/forgot-password">Forgot password?</Link></div>}
        <ErrorNote error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
      </form>
      <p className="mt-[22px] text-center text-muted">New here? <Link to="/register" state={location.state}>Create an account</Link></p>
    </AuthShell>
  );
}
