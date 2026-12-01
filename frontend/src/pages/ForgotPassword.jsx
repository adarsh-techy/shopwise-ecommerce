import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { forgotPassword } from '../features/auth/authSlice';
import { errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import AuthShell from './AuthShell.jsx';

export default function ForgotPassword() {
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await dispatch(forgotPassword(email)).unwrap();
      setDone({ token: data?.resetToken || '' });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthShell title="Check your email" subtitle="If that address is registered, a reset link is on its way. It works for 30 minutes.">
        {done.token && (
          <div className="alert alert-info">
            Test mode (EXPOSE_RESET_TOKEN): no email is sent. <Link to={`/reset-password?token=${done.token}`}>Open the reset link</Link>
          </div>
        )}
        <p className="mt-[22px] text-center text-muted"><Link to="/login">Back to log in</Link></p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Forgot your password?" subtitle="Enter your email and we will send you a reset link.">
      <form onSubmit={submit} className="mt-[26px]">
        <label className="field"><span>Email</span><input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <ErrorNote error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</button>
      </form>
      <p className="mt-[22px] text-center text-muted">Remembered it? <Link to="/login">Log in</Link></p>
    </AuthShell>
  );
}
