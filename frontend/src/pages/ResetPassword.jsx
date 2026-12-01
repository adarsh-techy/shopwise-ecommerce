import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { resetPassword } from '../features/auth/authSlice';
import { errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import PasswordField from '../common/components/PasswordField.jsx';
import AuthShell from './AuthShell.jsx';

export default function ResetPassword() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (form.password !== form.confirm) return setError('Passwords do not match');
    setBusy(true);
    setError('');
    try {
      await dispatch(resetPassword({ token, password: form.password })).unwrap();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthShell title="Link not valid" subtitle="This reset link is missing its token.">
        <p className="mt-[22px] text-center text-muted"><Link to="/forgot-password">Request a new link</Link></p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle="Use at least 8 characters.">
      <form onSubmit={submit} className="mt-[26px]">
        <PasswordField label="New password" required minLength={8} autoFocus value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <PasswordField label="Confirm password" required minLength={8} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        <ErrorNote error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Saving...' : 'Update password'}</button>
      </form>
    </AuthShell>
  );
}
