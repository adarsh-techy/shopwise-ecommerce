import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { FiKey } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logout, selectUser, updateProfile } from '../features/auth/authSlice';
import { isAdmin } from '../common/utils/access';
import { errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import PasswordField from '../common/components/PasswordField.jsx';
import { RuleList, StrengthBar, passwordRules } from '../common/components/PasswordChecks.jsx';
import { useToast } from '../common/components/Toast.jsx';
import AuthShell from './AuthShell.jsx';

export default function SetPassword() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const user = useAppSelector(selectUser);
  const [form, setForm] = useState({ current: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to={isAdmin(user) ? '/admin' : '/'} replace />;

  const { rules, ok } = passwordRules(form);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!ok) return setError('Check the password rules below');
    setBusy(true);
    setError('');
    try {
      const saved = await dispatch(updateProfile({ currentPassword: form.current, password: form.password })).unwrap();
      toast.success('Your password is set. Welcome!');
      navigate(isAdmin(saved) ? '/admin' : '/', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Create your password" subtitle={`Hi ${user.name.split(' ')[0]}, you signed in with a temporary password. Choose your own to continue.`}>
      <form className="mt-[26px]" onSubmit={submit}>
        <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-[12.5px] text-amber-800 ring-1 ring-amber-100">
          <FiKey size={15} className="mt-0.5 shrink-0" />
          <span>The temporary password stops working once you set yours. Nobody else will know your new password.</span>
        </div>
        <ErrorNote error={error} />
        <PasswordField label="Temporary password" value={form.current} onChange={set('current')} autoComplete="current-password" required autoFocus />
        <PasswordField label="New password" value={form.password} onChange={set('password')} maxLength={72} autoComplete="new-password" required />
        <StrengthBar password={form.password} />
        <PasswordField label="Confirm new password" value={form.confirm} onChange={set('confirm')} maxLength={72} autoComplete="new-password" required />
        <RuleList rules={rules} />
        <button className="btn btn-primary btn-block btn-lg" disabled={!ok || busy}>{busy ? 'Saving…' : 'Set password and continue'}</button>
      </form>
      <p className="mt-[22px] text-center text-muted">
        Not you?{' '}
        <button type="button" className="border-0 bg-transparent p-0 font-semibold text-primary hover:underline" onClick={() => { dispatch(logout()); navigate('/login', { replace: true }); }}>
          Sign out
        </button>
      </p>
    </AuthShell>
  );
}
