import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser, updateProfile } from '../features/auth/authSlice';
import { dateTime, errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import PasswordField from '../common/components/PasswordField.jsx';

export default function Profile() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const [info, setInfo] = useState({ name: user.name, phone: user.phone || '', address: user.address || '' });
  const [pw, setPw] = useState({ currentPassword: '', password: '', confirm: '' });
  const [infoMsg, setInfoMsg] = useState('');
  const [infoErr, setInfoErr] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  async function saveInfo(e) {
    e.preventDefault();
    setInfoMsg('');
    setInfoErr('');
    try {
      await dispatch(updateProfile(info)).unwrap();
      setInfoMsg('Details saved');
    } catch (err) {
      setInfoErr(errMsg(err));
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (pw.password !== pw.confirm) return setPwErr('New passwords do not match');
    try {
      await dispatch(updateProfile({ currentPassword: pw.currentPassword, password: pw.password })).unwrap();
      setPw({ currentPassword: '', password: '', confirm: '' });
      setPwMsg('Password changed');
    } catch (err) {
      setPwErr(errMsg(err));
    }
  }

  return (
    <div className="account">
      <aside className="card account-side">
        <div className="avatar lg">{user.name[0].toUpperCase()}</div>
        <strong>{user.name}</strong>
        <span className="muted small">{user.email}</span>
        <span className="muted small">{user.role} · member since {dateTime(user.createdAt).split(',')[0]}</span>
        <nav>
          <Link to="/orders">My orders</Link>
          <Link to="/cart">My cart</Link>
          <Link to="/">Continue shopping</Link>
        </nav>
      </aside>

      <div className="account-main">
        <h2 className="page-title">My account</h2>
        <form className="card pad form" onSubmit={saveInfo}>
          <h4>Personal details</h4>
          <div className="grid-2">
            <label className="field"><span>Full name</span><input value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} required minLength={2} /></label>
            <label className="field"><span>Phone</span><input value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></label>
          </div>
          <label className="field"><span>Email</span><input value={user.email} disabled /></label>
          <label className="field"><span>Delivery address</span><textarea rows="3" placeholder="House, street, city, PIN" value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} /></label>
          <ErrorNote error={infoErr} />
          {infoMsg && <div className="alert success">{infoMsg}</div>}
          <div><button className="btn btn-primary">Save details</button></div>
        </form>

        <form className="card pad form" onSubmit={savePassword}>
          <h4>Change password</h4>
          <PasswordField label="Current password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <div className="grid-2">
            <PasswordField label="New password" required minLength={8} value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
            <PasswordField label="Confirm new password" required minLength={8} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </div>
          <ErrorNote error={pwErr} />
          {pwMsg && <div className="alert success">{pwMsg}</div>}
          <div><button className="btn btn-primary">Update password</button></div>
        </form>
      </div>
    </div>
  );
}
