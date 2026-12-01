import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser, updateProfile } from '../features/auth/authSlice';
import { dateTime, errMsg } from '../common/utils/format';
import { ErrorNote } from '../common/components/ui.jsx';
import PasswordField from '../common/components/PasswordField.jsx';
import { RuleList, StrengthBar, passwordRules } from '../common/components/PasswordChecks.jsx';
import { FiGrid, FiShoppingBag, FiShoppingCart } from 'react-icons/fi';

const detailsOf = (user) => ({
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  address: user.address || '',
  currentPassword: '',
});

export default function Profile() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const [info, setInfo] = useState(() => detailsOf(user));
  const [pw, setPw] = useState({ currentPassword: '', password: '', confirm: '' });
  const [infoMsg, setInfoMsg] = useState('');
  const [infoErr, setInfoErr] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const emailChanged = info.email.trim().toLowerCase() !== user.email;
  const setField = (key) => (e) => setInfo({ ...info, [key]: e.target.value });

  async function saveInfo(e) {
    e.preventDefault();
    setInfoMsg('');
    setInfoErr('');
    const body = { name: info.name, phone: info.phone, address: info.address };
    if (emailChanged) {
      body.email = info.email.trim();
      body.currentPassword = info.currentPassword;
    }
    setSavingInfo(true);
    try {
      const saved = await dispatch(updateProfile(body)).unwrap();
      setInfo(detailsOf(saved));
      setInfoMsg(emailChanged ? 'Details saved. Use your new email next time you log in.' : 'Details saved');
    } catch (err) {
      setInfoErr(errMsg(err));
    } finally {
      setSavingInfo(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (pw.password !== pw.confirm) return setPwErr('New passwords do not match');
    if (pw.password === pw.currentPassword) return setPwErr('New password must be different from the current one');
    setSavingPw(true);
    try {
      await dispatch(updateProfile({ currentPassword: pw.currentPassword, password: pw.password })).unwrap();
      setPw({ currentPassword: '', password: '', confirm: '' });
      setPwMsg('Password changed');
    } catch (err) {
      setPwErr(errMsg(err));
    } finally {
      setSavingPw(false);
    }
  }

  const NAV = 'flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[14px] font-semibold text-body hover:bg-primary-soft hover:text-primary hover:no-underline max-md:justify-center max-md:bg-slate-50 max-md:px-2 max-md:py-2 max-md:text-[13px]';

  return (
    <div>
      <h2 className="mb-5 text-[26px] max-md:text-[22px]">My account</h2>
      <div className="grid grid-cols-[260px_minmax(0,1fr)] items-start gap-6 max-md:grid-cols-1 max-md:gap-4">
      <aside className="card sticky top-[170px] grid justify-items-center gap-1 p-6 text-center max-md:static max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3.5 max-md:gap-y-3 max-md:p-4 max-md:text-left">
        <div className="avatar avatar-lg max-md:size-12 max-md:text-lg">{user.name[0].toUpperCase()}</div>
        <div className="grid min-w-0 gap-0.5 max-md:flex-1">
          <strong className="truncate">{user.name}</strong>
          <span className="truncate text-[12.5px] text-muted">{user.email}</span>
          <span className="text-[12px] text-muted">Member since {dateTime(user.createdAt).split(',')[0]}</span>
        </div>
        <nav className="mt-4 grid w-full gap-0.5 border-t border-line pt-3 max-md:mt-0 max-md:grid-cols-3 max-md:gap-2 max-md:border-t-0 max-md:pt-0">
          <Link to="/orders" className={NAV}><FiShoppingBag size={15} /> Orders</Link>
          <Link to="/cart" className={NAV}><FiShoppingCart size={15} /> Cart</Link>
          <Link to="/" className={NAV}><FiGrid size={15} /> Shop</Link>
        </nav>
      </aside>

      <div className="grid min-w-0 gap-[18px]">
        <form className="card grid gap-1 p-6 max-xs:p-4" onSubmit={saveInfo}>
          <h4 className="mb-1 text-base">Personal details</h4>
          <div className="grid grid-cols-2 gap-3.5 max-[720px]:grid-cols-1 max-[720px]:gap-0">
            <label className="field"><span>Full name</span><input value={info.name} onChange={setField('name')} required minLength={2} maxLength={80} autoComplete="name" /></label>
            <label className="field"><span>Phone</span><input type="tel" value={info.phone} onChange={setField('phone')} maxLength={20} pattern="[0-9+\-\s\(\)]*" title="Digits, spaces, +, - and brackets" autoComplete="tel" /></label>
          </div>
          <label className="field"><span>Email</span><input type="email" value={info.email} onChange={setField('email')} required autoComplete="email" /></label>
          {emailChanged && (
            <PasswordField label="Current password (needed to change your email)" required value={info.currentPassword} onChange={setField('currentPassword')} />
          )}
          <label className="field"><span>Delivery address</span><textarea rows="3" maxLength={300} placeholder="House, street, city, PIN" value={info.address} onChange={setField('address')} autoComplete="street-address" /></label>
          <ErrorNote error={infoErr} />
          {infoMsg && <div className="alert alert-success">{infoMsg}</div>}
          <div><button className="btn btn-primary" disabled={savingInfo}>{savingInfo ? 'Saving...' : 'Save details'}</button></div>
        </form>

        <form className="card grid gap-1 p-6 max-xs:p-4" onSubmit={savePassword}>
          <h4 className="mb-1 text-base">Change password</h4>
          <PasswordField label="Current password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <div className="grid grid-cols-2 gap-3.5 max-[720px]:grid-cols-1 max-[720px]:gap-0">
            <PasswordField label="New password" required minLength={8} maxLength={72} value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
            <PasswordField label="Confirm new password" required minLength={8} maxLength={72} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </div>
          <StrengthBar password={pw.password} />
          {pw.password && <RuleList rules={passwordRules({ current: pw.currentPassword, password: pw.password, confirm: pw.confirm }).rules} />}
          <ErrorNote error={pwErr} />
          {pwMsg && <div className="alert alert-success">{pwMsg}</div>}
          <div><button className="btn btn-primary" disabled={savingPw}>{savingPw ? 'Updating...' : 'Update password'}</button></div>
        </form>
      </div>
      </div>
    </div>
  );
}
