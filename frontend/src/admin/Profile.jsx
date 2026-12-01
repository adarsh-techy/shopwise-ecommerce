import { useEffect, useMemo, useState } from 'react';
import { FiCalendar, FiKey, FiLock, FiMail, FiPhone, FiShield, FiUser } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser, updateProfile } from '../features/auth/authSlice';
import { api } from '../common/api/client';
import { errMsg, timeAgo } from '../common/utils/format';
import PasswordField from '../common/components/PasswordField.jsx';
import { RuleList, StrengthBar, passwordRules } from '../common/components/PasswordChecks.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';

const CARD = 'rounded-2xl border border-slate-200/70 bg-white p-5 max-md:p-4';
const CARD_TITLE = 'mb-1 flex items-center gap-2 text-[15px] text-ink';
const CARD_SUB = 'mt-0 mb-4 text-[12.5px] text-muted';


const detailsOf = (u) => ({ name: u.name || '', email: u.email || '', phone: u.phone || '' });

export default function AdminProfile() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector(selectUser);

  const [info, setInfo] = useState(() => detailsOf(user));
  const [emailPassword, setEmailPassword] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoErr, setInfoErr] = useState('');

  const [pw, setPw] = useState({ currentPassword: '', password: '', confirm: '' });
  const [savingPw, setSavingPw] = useState(false);
  const [pwErr, setPwErr] = useState('');

  const [activity, setActivity] = useState(null);

  const loadActivity = useMemo(
    () => () =>
      api
        .get('/audit', { actor: user._id, limit: 8 })
        .then((r) => setActivity(r.data))
        .catch(() => setActivity([])),
    [user._id]
  );
  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const original = detailsOf(user);
  const emailChanged = info.email.trim().toLowerCase() !== original.email.toLowerCase();
  const infoDirty = JSON.stringify({ ...info, email: info.email.trim() }) !== JSON.stringify(original);

  const { rules, ok: rulesOk } = passwordRules({ current: pw.currentPassword, password: pw.password, confirm: pw.confirm });
  const pwReady = Boolean(pw.currentPassword) && rulesOk;

  const lastLogin = activity?.find((a) => a.action === 'auth.login');
  const lastPwChange = activity?.find((a) => a.action === 'auth.password_change' || a.action === 'auth.password_reset');

  async function saveInfo(e) {
    e.preventDefault();
    setInfoErr('');
    if (info.name.trim().length < 2) return setInfoErr('Name must be at least 2 characters');
    if (emailChanged && !emailPassword) return setInfoErr('Enter your current password to change your email');
    const body = { name: info.name.trim(), phone: info.phone.trim() };
    if (emailChanged) {
      body.email = info.email.trim();
      body.currentPassword = emailPassword;
    }
    setSavingInfo(true);
    try {
      const saved = await dispatch(updateProfile(body)).unwrap();
      setInfo(detailsOf(saved));
      setEmailPassword('');
      toast.success(emailChanged ? 'Details saved. Use your new email next time you sign in.' : 'Your details are saved');
    } catch (err) {
      setInfoErr(errMsg(err));
    } finally {
      setSavingInfo(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwErr('');
    if (!pwReady) return setPwErr('Check the password rules below');
    setSavingPw(true);
    try {
      await dispatch(updateProfile({ currentPassword: pw.currentPassword, password: pw.password })).unwrap();
      setPw({ currentPassword: '', password: '', confirm: '' });
      toast.success('Password changed. You were signed out on your other devices.');
      loadActivity();
    } catch (err) {
      setPwErr(errMsg(err));
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="grid gap-5">
      <header className="relative overflow-hidden rounded-2xl border border-indigo-100/70 bg-linear-to-br from-indigo-50/70 via-white to-violet-50/60 px-6 py-5 max-md:px-4">
        <span className="pointer-events-none absolute -top-20 -right-12 size-56 rounded-full bg-violet-100/40" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-indigo-500 to-violet-500 text-[26px] font-bold text-white shadow-[0_8px_20px_rgba(99,102,241,0.3)]">
            {(user.name || '?')[0].toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="m-0 truncate text-[22px] max-md:text-[19px]">{user.name}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-indigo-700"><FiShield size={12} /> Admin</span>
            </div>
            <p className="mt-1.5 mb-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5"><FiMail size={13} /> {user.email}</span>
              {user.phone && <span className="inline-flex items-center gap-1.5"><FiPhone size={13} /> {user.phone}</span>}
              {user.createdAt && <span className="inline-flex items-center gap-1.5"><FiCalendar size={13} /> Admin since {new Date(user.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 max-sm:w-full">
            <div className="rounded-xl bg-white/80 px-3.5 py-2 ring-1 ring-indigo-100">
              <span className="block text-[10.5px] font-semibold tracking-[0.05em] text-muted uppercase">Last sign-in</span>
              <strong className="text-[13.5px] text-ink">{lastLogin ? timeAgo(lastLogin.createdAt) : activity ? 'Not recorded' : '…'}</strong>
            </div>
            <div className="rounded-xl bg-white/80 px-3.5 py-2 ring-1 ring-indigo-100">
              <span className="block text-[10.5px] font-semibold tracking-[0.05em] text-muted uppercase">Password changed</span>
              <strong className="text-[13.5px] text-ink">{lastPwChange ? timeAgo(lastPwChange.createdAt) : activity ? 'Not recorded' : '…'}</strong>
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 items-start gap-5 max-md:grid-cols-1">
        <form className={CARD} onSubmit={saveInfo}>
          <h3 className={CARD_TITLE}><FiUser size={16} className="text-indigo-500" /> Personal details</h3>
          <p className={CARD_SUB}>Your name and contact details as other admins see them.</p>
          <label className="field">
            <span>Full name</span>
            <input value={info.name} maxLength={80} onChange={(e) => setInfo({ ...info, name: e.target.value })} autoComplete="name" required />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" value={info.email} onChange={(e) => setInfo({ ...info, email: e.target.value })} autoComplete="email" required />
          </label>
          {emailChanged && (
            <div className="mb-3.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <PasswordField label="Current password" hint="Needed to confirm it's you before changing your email." value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} autoComplete="current-password" />
            </div>
          )}
          <label className="field">
            <span>Phone</span>
            <input value={info.phone} maxLength={20} onChange={(e) => setInfo({ ...info, phone: e.target.value })} placeholder="Optional" autoComplete="tel" />
          </label>
          {infoErr && <div className="alert">{infoErr}</div>}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            {infoDirty && (
              <button type="button" className="btn btn-ghost" onClick={() => { setInfo(original); setEmailPassword(''); setInfoErr(''); }}>
                Undo
              </button>
            )}
            <button className="btn btn-primary" disabled={!infoDirty || savingInfo}>{savingInfo ? 'Saving…' : 'Save details'}</button>
          </div>
        </form>

        <form className={CARD} onSubmit={savePassword}>
          <h3 className={CARD_TITLE}><FiLock size={16} className="text-indigo-500" /> Change password</h3>
          <p className={CARD_SUB}>After changing it you stay signed in here, and every other device is signed out.</p>
          <PasswordField label="Current password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" required />
          <PasswordField label="New password" value={pw.password} maxLength={72} onChange={(e) => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" required />
          <StrengthBar password={pw.password} />
          <PasswordField label="Confirm new password" value={pw.confirm} maxLength={72} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" required />
          <RuleList rules={rules} />
          {pwErr && <div className="alert">{pwErr}</div>}
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button className="btn btn-primary" disabled={!pwReady || savingPw}><FiKey size={14} /> {savingPw ? 'Updating…' : 'Update password'}</button>
          </div>
        </form>

      </div>
    </div>
  );
}
