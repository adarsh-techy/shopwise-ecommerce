import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { FiArrowLeft, FiCalendar, FiClock, FiKey, FiLogIn, FiMail, FiPhone, FiShield, FiUserCheck, FiUserX } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { setUserActive, setUserRole } from '../features/users/usersSlice';
import { api } from '../common/api/client';
import { dateTime, isNotFound, timeAgo } from '../common/utils/format';
import { Modal } from '../common/components/ui.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';
import NotFound from '../pages/NotFound.jsx';
import { TempPasswordDone, TempPasswordInput, makeTempPassword } from './Users.jsx';

const CARD = 'rounded-2xl border border-slate-200/70 bg-white p-5 max-md:p-4';
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });


function Stat({ icon: Icon, label, value, hint, tone = 'bg-indigo-50 text-indigo-600' }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', tone)}><Icon size={16} /></span>
      <div className="min-w-0">
        <span className="block text-[11.5px] font-semibold text-muted">{label}</span>
        <strong className="block truncate text-[15px] text-ink">{value}</strong>
        {hint && <span className="block truncate text-[11px] text-slate-400">{hint}</span>}
      </div>
    </div>
  );
}


export default function UserDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const me = useAppSelector(selectUser);
  const [user, setUser] = useState(state?.user?._id === id ? state.user : null);
  const [missing, setMissing] = useState(false);
  const [byThem, setByThem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tempModal, setTempModal] = useState(null);
  const [issued, setIssued] = useState(null);

  const isMe = me?._id === id;

  const loadActivity = useCallback(() => {
    api.get('/audit', { actor: id, action: 'auth.login', limit: 1 }).then((r) => setByThem(r.data)).catch(() => setByThem([]));
  }, [id]);

  useEffect(() => {
    setUser((u) => (u?._id === id ? u : null));
    setMissing(false);
    api
      .get(`/users/${id}`)
      .then((r) => setUser(r.data))
      .catch((e) => (isNotFound(e) ? setMissing(true) : toast.error(e)));
    setByThem(null);
    loadActivity();
  }, [id, toast, loadActivity]);

  async function act(promise, messages) {
    setBusy(true);
    try {
      const updated = await toast.promise(promise, messages);
      setUser((u) => ({ ...u, ...updated }));
      loadActivity();
      return updated;
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  }

  const toggleActive = () =>
    act(dispatch(setUserActive({ id, isActive: !user.isActive })).unwrap(), {
      loading: 'Saving…',
      success: user.isActive ? `${user.name} can no longer sign in` : `${user.name} can sign in again`,
      error: 'Could not update the account',
    });

  function changeRole(role) {
    if (role === user.role) return;
    if (role === 'customer' && !window.confirm(`Remove admin access for ${user.name}? They will only be able to shop.`)) return;
    act(dispatch(setUserRole({ id, role })).unwrap(), { loading: 'Saving…', success: `${user.name} is now ${role === 'admin' ? 'an admin' : 'a customer'}`, error: 'Could not change the role' });
  }

  async function giveTemp(e) {
    e.preventDefault();
    const password = tempModal;
    const updated = await act(api.post(`/users/${id}/temp-password`, { password }).then((r) => r.data), {
      loading: 'Setting temporary password…',
      success: 'Temporary password set. They were signed out everywhere.',
      error: 'Could not set the password',
    });
    if (updated) {
      setTempModal(null);
      setIssued({ name: user.name, email: user.email, password });
    }
  }

  if (missing) return <NotFound admin title="User not found" message="This account does not exist. It may have been removed, or the link is wrong." />;
  if (!user) {
    return (
      <div className="grid gap-5">
        <div className="sk h-32 rounded-2xl" />
        <div className="grid grid-cols-3 gap-3 max-lg:grid-cols-2">{[0, 1, 2].map((i) => <div key={i} className="sk h-20 rounded-2xl" />)}</div>
        <div className="sk h-72 rounded-2xl" />
      </div>
    );
  }

  const lastLogin = byThem?.find((a) => a.action === 'auth.login');

  return (
    <div className="grid gap-5">
      <Link to="/admin/users" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary hover:no-underline">
        <FiArrowLeft size={15} /> All admin users
      </Link>

      <header className="relative overflow-hidden rounded-2xl border border-indigo-100/70 bg-linear-to-br from-indigo-50/70 via-white to-violet-50/60 px-6 py-5 max-md:px-4">
        <span className="pointer-events-none absolute -top-20 -right-12 size-56 rounded-full bg-violet-100/40" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-indigo-500 to-violet-500 text-[26px] font-bold text-white shadow-[0_8px_20px_rgba(99,102,241,0.3)]">{(user.name || '?')[0].toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 truncate text-[22px] max-md:text-[19px]">{user.name}</h2>
              {isMe && <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10.5px] font-bold text-indigo-700 uppercase">You</span>}
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold', user.role === 'admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600')}><FiShield size={12} /> {user.role === 'admin' ? 'Admin' : 'Customer'}</span>
              <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold', user.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')}>
                <span className={cn('size-1.5 rounded-full', user.isActive ? 'bg-green-500' : 'bg-red-500')} />{user.isActive ? 'Active' : 'Deactivated'}
              </span>
              {user.mustChangePassword && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-800 ring-1 ring-amber-100"><FiKey size={11} /> Temporary password</span>}
            </div>
            <p className="mt-1.5 mb-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <a href={`mailto:${user.email}`} className="inline-flex items-center gap-1.5 text-muted hover:text-primary"><FiMail size={13} /> {user.email}</a>
              {user.phone && <a href={`tel:${user.phone}`} className="inline-flex items-center gap-1.5 text-muted hover:text-primary"><FiPhone size={13} /> {user.phone}</a>}
              <span className="inline-flex items-center gap-1.5"><FiCalendar size={13} /> Joined {day(user.createdAt)}</span>
            </p>
          </div>
        </div>
      </header>

      {user.role !== 'admin' && (
        <div className="alert alert-info m-0">This account is a customer now. Their orders and spending are on the <Link to={`/admin/clients/${user._id}`}>client page</Link>.</div>
      )}

      <div className="grid grid-cols-3 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
        <Stat icon={FiLogIn} label="Last sign-in" value={lastLogin ? timeAgo(lastLogin.createdAt) : byThem ? 'Not recorded' : '…'} hint={lastLogin ? dateTime(lastLogin.createdAt) : ''} />
        <Stat
          icon={FiKey}
          label="Password"
          value={user.mustChangePassword ? 'Temporary' : 'Set by them'}
          hint={user.passwordChangedAt ? `Changed ${timeAgo(user.passwordChangedAt)}` : ''}
          tone={user.mustChangePassword ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}
        />
        <Stat icon={FiClock} label="Member for" value={timeAgo(user.createdAt).replace(' ago', '')} hint={day(user.createdAt)} tone="bg-sky-50 text-sky-600" />
      </div>

      <div className="grid max-w-[720px] gap-5">
        <section className={CARD}>
          <h3 className="mb-1 text-[15px]">Manage access</h3>
          {isMe ? (
            <p className="mt-1 mb-0 text-[13px] text-muted">This is your own account. Change your details and password on <Link to="/admin/profile">My profile</Link>.</p>
          ) : (
            <div className="mt-3 grid gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <strong className="block text-[13.5px] text-ink">Can sign in</strong>
                  <span className="text-[12px] text-muted">{user.isActive ? 'Turn off to block this account.' : 'This account is blocked.'}</span>
                </div>
                <button type="button" className={cn('btn btn-sm', user.isActive ? 'btn-ghost btn-danger' : 'btn-soft')} onClick={toggleActive} disabled={busy}>
                  {user.isActive ? <><FiUserX size={13} /> Deactivate</> : <><FiUserCheck size={13} /> Activate</>}
                </button>
              </div>
              <label className="flex items-center justify-between gap-3">
                <span>
                  <strong className="block text-[13.5px] text-ink">Role</strong>
                  <span className="text-[12px] text-muted">Admins can manage the whole store.</span>
                </span>
                <select value={user.role} onChange={(e) => changeRole(e.target.value)} disabled={busy} className="h-8 w-auto py-0 text-[13px]">
                  <option value="admin">Admin</option>
                  <option value="customer">Customer</option>
                </select>
              </label>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-50/60 p-3 ring-1 ring-amber-100">
                <div>
                  <strong className="block text-[13.5px] text-ink">Forgot their password?</strong>
                  <span className="text-[12px] text-muted">Give a temporary one. They choose a new one at sign-in.</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm shrink-0 bg-white" onClick={() => setTempModal(makeTempPassword())} disabled={busy}><FiKey size={13} /> Reset</button>
              </div>
            </div>
          )}
        </section>

      </div>

      {tempModal !== null && (
        <Modal
          title={`Temporary password for ${user.name}`}
          subtitle="Their current password stops working and they are signed out on every device."
          onClose={() => setTempModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setTempModal(null)}>Cancel</button>
              <button type="submit" form="temp-password" className="btn btn-primary" disabled={busy || tempModal.length < 8}>{busy ? 'Saving…' : 'Set temporary password'}</button>
            </>
          }
        >
          <form id="temp-password" onSubmit={giveTemp}>
            <TempPasswordInput value={tempModal} onChange={setTempModal} />
          </form>
        </Modal>
      )}

      {issued && (
        <TempPasswordDone {...issued} onClose={() => setIssued(null)} footer={<button type="button" className="btn btn-primary" onClick={() => setIssued(null)}>Done</button>} />
      )}
    </div>
  );
}
