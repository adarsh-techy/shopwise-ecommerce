import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiCheck, FiChevronRight, FiCopy, FiInbox, FiKey, FiPlus, FiRefreshCw, FiSearch, FiShield } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectUser } from '../features/auth/authSlice';
import { createUser } from '../features/users/usersSlice';
import { api } from '../common/api/client';
import { errMsg } from '../common/utils/format';
import PasswordField from '../common/components/PasswordField.jsx';
import { ErrorNote, Modal } from '../common/components/ui.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';

const TH = 'sticky top-0 z-10 border-y-0 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500 shadow-[inset_0_-1px_0_#e2e8f0]';
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function makeTempPassword() {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789'];
  const all = sets.join('');
  const pick = (chars) => chars[crypto.getRandomValues(new Uint32Array(1))[0] % chars.length];
  const out = [...sets.map(pick), ...Array.from({ length: 9 }, () => pick(all))];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join('');
}

export function useCopy() {
  const toast = useToast();
  return useCallback(
    (text, what = 'Copied') =>
      navigator.clipboard?.writeText(text).then(
        () => toast.success(what),
        () => toast.warning('Could not copy. Select the text and copy it yourself.')
      ),
    [toast]
  );
}

export function TempPasswordDone({ name, email, password, onClose, footer }) {
  const copy = useCopy();
  const message = `Hi ${name.split(' ')[0]}, your Shopwise admin account is ready.\nSign in at ${window.location.origin}/login\nEmail: ${email}\nTemporary password: ${password}\nYou will be asked to choose your own password when you sign in.`;
  return (
    <Modal title="Share these sign-in details" subtitle="The temporary password is shown only once. Copy it now." onClose={onClose} footer={footer}>
      <div className="grid gap-3 pb-3">
        <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-3.5 py-3 text-[13px] text-emerald-800 ring-1 ring-emerald-100">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-100"><FiCheck size={16} /></span>
          <span><strong>{name}</strong> must choose their own password the first time they sign in.</span>
        </div>
        {[['Email', email], ['Temporary password', password]].map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5">
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold tracking-[0.05em] text-muted uppercase">{label}</span>
              <span className={cn('block truncate text-[14.5px] text-ink', label !== 'Email' && 'font-mono font-semibold tracking-wide')}>{value}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => copy(value, `${label} copied`)}><FiCopy size={13} /> Copy</button>
          </div>
        ))}
        <button type="button" className="btn btn-soft" onClick={() => copy(message, 'Sign-in message copied')}><FiCopy size={14} /> Copy a message to send them</button>
      </div>
    </Modal>
  );
}

export function TempPasswordInput({ value, onChange }) {
  return (
    <div>
      <PasswordField
        label="Temporary password"
        required
        minLength={8}
        maxLength={72}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        hint="Only for their first sign-in. They'll be asked to choose their own password straight away."
        autoComplete="new-password"
      />
      <button type="button" className="-mt-2 mb-3.5 inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-[12.5px] font-semibold text-primary hover:underline" onClick={() => onChange(makeTempPassword())}>
        <FiRefreshCw size={12} /> Generate a strong one
      </button>
    </div>
  );
}

const blank = () => ({ name: '', email: '', phone: '', password: makeTempPassword(), role: 'admin' });

export default function Users() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const me = useAppSelector(selectUser);

  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const [modal, setModal] = useState(null);
  const [created, setCreated] = useState(null);
  const [saving, setSaving] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    const req = ++latest.current;
    setLoading(true);
    setError('');
    try {
      const r = await api.get('/users', { role: 'admin', limit: 100, search: q });
      if (req === latest.current) {
        setItems(r.data);
        setLoaded(true);
      }
    } catch (e) {
      if (req === latest.current) setError(errMsg(e));
    } finally {
      if (req === latest.current) setLoading(false);
    }
  }, [q]);
  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: items.length,
      active: items.filter((u) => u.isActive).length,
      inactive: items.filter((u) => !u.isActive).length,
      waiting: items.filter((u) => u.mustChangePassword).length,
    }),
    [items]
  );
  const rows = items.filter((u) => (show === 'all' ? true : show === 'active' ? u.isActive : show === 'inactive' ? !u.isActive : u.mustChangePassword));

  async function create(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...modal, name: modal.name.trim(), email: modal.email.trim(), phone: modal.phone.trim() || undefined };
      const user = await toast.promise(dispatch(createUser(body)).unwrap(), { loading: 'Creating admin…', success: `${body.name} added`, error: 'Could not create the admin' });
      setCreated({ id: user._id, name: user.name, email: user.email, password: modal.password });
      setModal(null);
      load();
    } catch {
    } finally {
      setSaving(false);
    }
  }

  const set = (k) => (e) => setModal({ ...modal, [k]: e.target.value });

  return (
    <div className="grid gap-5">
      <header className="relative overflow-hidden rounded-2xl border border-indigo-100/70 bg-linear-to-br from-indigo-50/70 via-white to-violet-50/60 px-5 py-4 max-md:px-4">
        <span className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-violet-100/40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-10 place-items-center rounded-xl bg-white text-primary shadow-sm ring-1 ring-indigo-100" aria-hidden><FiShield size={18} /></span>
            <div>
              <h2 className="text-[20px] max-md:text-[18px]">Admin users</h2>
              <p className="mt-0.5 mb-0 text-[12.5px] text-muted">People who can sign in to this admin panel. Shoppers are on the <Link to="/admin/clients">Clients</Link> page.</p>
            </div>
          </div>
          <button className="btn btn-primary h-9 text-[13px]" onClick={() => setModal(blank())}><FiPlus size={15} /> New admin</button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/70 bg-white/70 p-3">
        <div className="relative min-w-[220px] flex-[1_1_300px]">
          <FiSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" className="h-9 rounded-[10px] border-slate-200 bg-white py-0 pl-9 text-[13px]" aria-label="Search admins" />
        </div>
        <div className="flex flex-wrap rounded-[10px] bg-slate-100 p-0.5" role="group" aria-label="Show">
          {[['all', 'All'], ['active', 'Active'], ['inactive', 'Deactivated'], ['waiting', 'Temporary password']].map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={show === k}
              onClick={() => setShow(k)}
              className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border-0 bg-transparent px-3 text-[12.5px] font-semibold text-muted transition-colors hover:text-ink', show === k && 'bg-white text-ink shadow-sm')}
            >
              {label}
              <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', show === k ? 'bg-indigo-50 text-indigo-700' : 'bg-white/70 text-slate-500')}>{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/40 px-5 py-3">
          <h3 className="text-[14px]">Admins</h3>
          <span className="text-[12px] text-muted">{loaded ? `Showing ${rows.length} of ${items.length}` : 'Loading…'}</span>
        </div>
        <ErrorNote error={error} />
        <div className="max-h-[calc(100vh-300px)] min-h-[220px] overflow-auto max-md:max-h-none">
          <table className={cn('table text-[13px] transition-opacity [&_td]:px-4 [&_td]:py-2.5', loading && loaded && 'opacity-50')}>
            <thead>
              <tr>
                <th className={cn(TH, 'w-14 text-center')}>No.</th>
                <th className={TH}>Admin</th>
                <th className={TH}>Phone</th>
                <th className={TH}>Status</th>
                <th className={TH}>Password</th>
                <th className={TH}>Joined</th>
                <th className={cn(TH, 'w-8')} aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {!loaded
                ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan="7" className="py-3"><div className="sk h-9 w-full" /></td></tr>)
                : rows.map((u, i) => (
                    <tr key={u._id} className="clickable transition-colors even:bg-slate-50/50 hover:[&>td]:bg-indigo-50/50!" onClick={() => navigate(`/admin/users/${u._id}`, { state: { user: u } })}>
                      <td data-label="No." className="text-center text-[12px] font-semibold text-slate-400 tabular-nums">{i + 1}</td>
                      <td data-label="Admin">
                        <div className="flex items-center gap-2.5 max-md:justify-end">
                          <span className="avatar size-8 text-[12.5px]">{(u.name || '?')[0].toUpperCase()}</span>
                          <div className="min-w-0 max-w-[240px]">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-semibold text-ink">{u.name}</span>
                              {u._id === me._id && <span className="rounded bg-indigo-100 px-1.5 text-[10px] font-bold text-indigo-700 uppercase">You</span>}
                            </div>
                            <div className="truncate text-[11.5px] text-muted">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Phone" className="whitespace-nowrap text-muted">{u.phone || '-'}</td>
                      <td data-label="Status">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold', u.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')}>
                          <span className={cn('size-1.5 rounded-full', u.isActive ? 'bg-green-500' : 'bg-red-500')} />
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td data-label="Password">
                        {u.mustChangePassword ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap text-amber-800 ring-1 ring-amber-100"><FiKey size={11} /> Temporary</span>
                        ) : (
                          <span className="text-[12px] whitespace-nowrap text-muted">Set by them</span>
                        )}
                      </td>
                      <td data-label="Joined" className="text-[12px] whitespace-nowrap text-muted">{day(u.createdAt)}</td>
                      <td data-label="" className="text-slate-300 max-md:hidden"><FiChevronRight size={18} /></td>
                    </tr>
                  ))}
              {loaded && rows.length === 0 && (
                <tr>
                  <td colSpan="7" className="py-14 text-center text-muted">
                    <FiInbox size={30} className="mx-auto mb-2 text-slate-300" />
                    <strong className="block text-ink">{q || show !== 'all' ? 'No admins match' : 'No other admins yet'}</strong>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modal && (
        <Modal
          title="New admin"
          subtitle="They sign in with a temporary password, then choose their own."
          onClose={() => setModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" form="new-admin" className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create admin'}</button>
            </>
          }
        >
          <form id="new-admin" onSubmit={create}>
            <div className="grid grid-cols-2 gap-3.5 max-[720px]:grid-cols-1 max-[720px]:gap-0">
              <label className="field"><span>Full name</span><input required minLength={2} maxLength={80} autoFocus value={modal.name} onChange={set('name')} /></label>
              <label className="field"><span>Phone</span><input value={modal.phone} maxLength={20} onChange={set('phone')} placeholder="Optional" /></label>
            </div>
            <label className="field"><span>Email</span><input type="email" required value={modal.email} onChange={set('email')} /></label>
            <TempPasswordInput value={modal.password} onChange={(password) => setModal({ ...modal, password })} />
          </form>
        </Modal>
      )}

      {created && (
        <TempPasswordDone
          {...created}
          onClose={() => setCreated(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => navigate(`/admin/users/${created.id}`)}>Open their page</button>
              <button type="button" className="btn btn-primary" onClick={() => setCreated(null)}><FiCheck size={14} /> Done</button>
            </>
          }
        />
      )}
    </div>
  );
}
