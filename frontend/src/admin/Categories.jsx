import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiCornerDownLeft, FiEye, FiEyeOff, FiFolder, FiImage, FiLayers, FiPackage, FiPlus, FiSearch, FiTrash2, FiUpload, FiX } from 'react-icons/fi';
import { api } from '../common/api/client';
import ImageCropper from '../common/components/ImageCropper.jsx';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import NotFound from '../pages/NotFound.jsx';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { deleteCategory, fetchCategoryTree, saveCategory } from '../features/categories/categoriesSlice';
import { CategoryPicker, flattenTree, pathTo } from '../common/components/CategoryTree.jsx';
import { ErrorNote, Modal, Spinner } from '../common/components/ui.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';
import { CATEGORY_LEVELS, levelOf } from '../common/utils/categoryLevel';

function findNode(tree, id) {
  for (const n of tree) {
    if (n._id === id) return n;
    const f = findNode(n.children, id);
    if (f) return f;
  }
  return null;
}

function collectIds(node, out = new Set()) {
  out.add(node._id);
  node.children.forEach((c) => collectIds(c, out));
  return out;
}

function prune(tree, blocked) {
  return tree.filter((n) => !blocked.has(n._id)).map((n) => ({ ...n, children: prune(n.children, blocked) }));
}

const hues = [243, 199, 160, 32, 340, 271, 14, 186];
const hueOf = (name) => hues[[...name].reduce((h, c) => h + c.charCodeAt(0), 0) % hues.length];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
function Avatar({ name, image, large }) {
  const box = cn('grid size-[34px] shrink-0 place-items-center overflow-hidden rounded-[10px] bg-[hsl(var(--h)_85%_95%)] text-sm font-extrabold text-[hsl(var(--h)_60%_42%)]', large && 'size-[52px] rounded-[14px] text-[22px]');
  if (image) {
    return (
      <span className={cn(box, 'border border-line bg-white')} aria-hidden="true">
        <img src={image} alt="" loading="lazy" className="size-full object-cover" />
      </span>
    );
  }
  return (
    <span className={box} style={{ '--h': hueOf(name) }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

function CategoryImageField({ name, value, onChange }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  function pick(e) {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast.warning('Pick an image file: JPG, PNG, WEBP or GIF.');
    if (f.size > 15 * 1024 * 1024) return toast.warning('That image is over 15 MB. Pick a smaller one.');
    setFile(f);
  }

  async function upload(blob) {
    setBusy(true);
    try {
      const data = new FormData();
      data.append('image', blob, `category.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`);
      const r = await toast.promise(api.upload('/uploads', data), { loading: 'Uploading image…', success: 'Image ready. Save to keep it.', error: 'Upload failed' });
      onChange(r.data.url);
      setFile(null);
    } catch {
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pick} hidden />
      {file ? (
        <ImageCropper file={file} busy={busy} onCancel={() => setFile(null)} onDone={upload} onError={(e) => { toast.error(e); setFile(null); }} />
      ) : (
        <div className="flex items-center gap-3.5 rounded-card border border-dashed border-slate-300 bg-slate-50 p-3">
          <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-[14px] border border-line bg-white">
            {value ? <img src={value} alt="" className="size-full object-cover" /> : <FiImage size={22} className="text-slate-400" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm font-semibold text-ink">{value ? `${name || 'Category'} image` : 'No image yet'}</p>
            <p className="m-0 text-xs text-muted">Square works best. You can crop it after choosing.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            <button type="button" className="btn btn-soft btn-sm" onClick={() => inputRef.current?.click()}>
              <FiUpload size={13} /> {value ? 'Change' : 'Upload'}
            </button>
            {value && (
              <button type="button" className="btn btn-ghost btn-danger btn-sm" onClick={() => onChange('')}>
                <FiTrash2 size={13} /> Remove
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const SECTION = 'rounded-xl border border-slate-200/80 bg-slate-50/40 p-4';
const SECTION_TITLE = 'mb-3 flex items-center gap-2 text-[11.5px] font-bold tracking-[0.06em] text-muted uppercase';
const COUNT = 'ml-auto text-[11px] font-medium text-slate-400 tabular-nums';

function CategoryFormModal({ mode, initial, tree, original, busy, onSubmit, onClose }) {
  const [form, setForm] = useState(initial);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const name = form.name.trim();
  const isTop = !form.parent;
  const path = form.parent ? pathTo(tree, form.parent)?.map((n) => n.name) || [] : [];
  const level = levelOf(path.length);
  const moving = mode === 'edit' && String(form.parent || '') !== String(original.parent || '');
  const kids = original?.children.length || 0;

  const close = () => {
    if (dirty && !busy && !window.confirm('Discard your changes?')) return;
    onClose();
  };

  function submit(e) {
    e.preventDefault();
    if (!name || busy) return;
    onSubmit({ name, description: form.description.trim(), image: isTop ? form.image : '', parent: form.parent || null, isActive: form.isActive });
  }

  return (
    <Modal
      size="lg"
      title={
        <span className="flex min-w-0 items-center gap-2.5">
          <span className={cn('truncate', level.text)}>{mode === 'add' ? `New ${level.label.toLowerCase()}` : `Edit "${original.name}"`}</span>
          <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-[0.04em] uppercase ring-1', level.badge)}>
            <span className={cn('size-1.5 rounded-full', level.dot)} />{level.label}
          </span>
        </span>
      }
      subtitle={mode === 'add' ? 'Only the name is required.' : 'Change the details, move it, or hide it from shoppers.'}
      onClose={close}
      footer={
        <>
          <span className="mr-auto text-[12.5px] text-muted">{dirty ? 'Unsaved changes' : mode === 'edit' ? 'No changes yet' : ''}</span>
          <button type="button" className="btn btn-ghost" onClick={close}>Cancel</button>
          <button type="submit" form="category-form" className="btn btn-primary" disabled={!name || busy || (mode === 'edit' && !dirty)}>
            {busy ? 'Saving…' : mode === 'add' ? 'Create category' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_440px] items-start gap-5 pb-3 max-lg:grid-cols-1">
        <div className="grid gap-4">
          <section className={SECTION}>
            <h4 className={SECTION_TITLE}>Details</h4>
            <label className="field">
              <span className="flex items-center">Name <i className="ml-1 text-danger not-italic">*</i><span className={COUNT}>{form.name.length}/100</span></span>
              <input autoFocus maxLength={100} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder={form.parent ? 'e.g. Mobiles' : 'e.g. Electronics'} className={cn('font-semibold', level.text, level.input)} />
            </label>
            <label className="field mb-0">
              <span className="flex items-center">Description<span className={COUNT}>{form.description.length}/500</span></span>
              <textarea rows="4" maxLength={500} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Optional. A short line about what shoppers will find here." />
            </label>
          </section>

          {mode === 'add' ? (
            <p className="m-0 flex flex-wrap items-center gap-1.5 rounded-[10px] bg-blue-50/60 px-3 py-2.5 text-[13px] text-muted ring-1 ring-blue-100">
              {isTop ? (
                <>Adding as a <strong className="text-blue-700">main category</strong></>
              ) : (
                <>
                  Adding inside
                  {path.map((part, i) => (
                    <span key={`${part}-${i}`} className="inline-flex items-center gap-1.5">
                      {i > 0 && <span className="text-slate-300">›</span>}
                      <strong className={levelOf(i).text}>{part}</strong>
                    </span>
                  ))}
                </>
              )}
            </p>
          ) : (
          <section className={SECTION}>
            <h4 className={SECTION_TITLE}>Placement</h4>
            <CategoryPicker tree={tree} value={form.parent} onChange={(parent) => set({ parent })} placeholder="Top level (main category)" subLabel={(p) => `Directly inside ${p.name}`} hint={false} />
            <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-[10px] border border-dashed border-slate-300 bg-white px-3 py-2.5 text-[13px]">
              <span className="mr-1 text-[12px] text-muted">Will be placed at</span>
              {['Top level', ...path, name || '(name)'].map((part, i, all) => (
                <span key={`${part}-${i}`} className="inline-flex items-center gap-1.5">
                  <span className={cn('rounded-md px-1.5 py-0.5', i === 0 ? 'bg-slate-100 text-slate-600' : i === all.length - 1 ? cn('font-semibold', levelOf(i - 1).chipStrong) : levelOf(i - 1).chip)}>{part}</span>
                  {i < all.length - 1 && <span className="text-slate-300">›</span>}
                </span>
              ))}
            </div>
            {moving && kids > 0 && (
              <div className="alert alert-warn mt-3 mb-0">Moving it also moves its {kids} subcategor{kids === 1 ? 'y' : 'ies'} and all their products.</div>
            )}
            {mode === 'edit' && !isTop && !original.parent && original.image && (
              <div className="alert alert-info mt-3 mb-0">Subcategories don't have an image, so its current image will be removed when you save.</div>
            )}
          </section>
          )}

          <section className={cn(SECTION, 'flex items-center justify-between gap-4')}>
            <div>
              <h4 className="m-0 text-sm text-ink">Visible in the store</h4>
              <p className="mt-0.5 mb-0 text-[12.5px] text-muted">
                {form.isActive ? 'Shoppers can browse this category and its products.' : 'Hidden: shoppers will not see it or anything inside it.'}
              </p>
            </div>
            <input type="checkbox" className="switch switch-lg" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} aria-label="Visible in the store" />
          </section>
        </div>

        <div className="grid gap-4">
          <section className={SECTION}>
            <h4 className={SECTION_TITLE}>Preview</h4>
            <div className={cn('flex items-center gap-3.5 rounded-xl border border-line bg-white p-3.5', !form.isActive && 'bg-slate-50')} style={{ '--h': hueOf(name || '?') }}>
              <Avatar name={name || '?'} image={isTop ? form.image : ''} large />
              <div className="min-w-0 flex-1">
                <span className={cn('mb-0.5 inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.05em] uppercase', level.text)}><span className={cn('size-1.5 rounded-full', level.dot)} />{level.label}</span>
                <div className="flex items-center gap-2">
                  <strong className={cn('truncate text-[15px]', form.isActive ? level.text : level.faded)}>{name || 'Category name'}</strong>
                  {!form.isActive && <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.04em] text-muted uppercase">Hidden</span>}
                </div>
                <p className="mt-0.5 mb-0 line-clamp-2 text-[12.5px] text-muted">{form.description.trim() || (isTop ? 'Main category' : `Inside ${path.at(-1)}`)}</p>
              </div>
            </div>
            {mode === 'edit' && (
              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg bg-white px-2 py-2 ring-1 ring-line"><strong className="block text-lg text-ink tabular-nums">{kids}</strong><span className="text-[11.5px] text-muted">Subcategories</span></div>
                <div className="rounded-lg bg-white px-2 py-2 ring-1 ring-line"><strong className="block text-lg text-ink tabular-nums">{original.totalProducts}</strong><span className="text-[11.5px] text-muted">Products</span></div>
              </div>
            )}
          </section>

          {isTop && (
            <section className={SECTION}>
              <h4 className={SECTION_TITLE}>Image</h4>
              <CategoryImageField name={name} value={form.image} onChange={(image) => set({ image })} />
            </section>
          )}
        </div>
      </form>
    </Modal>
  );
}

const META = 'rounded-full px-2.5 py-0.5 text-xs font-medium';
const CRUMB = 'rounded-md border-0 bg-transparent px-1 py-0.5 text-muted hover:bg-primary-soft hover:text-primary';

function Tile({ node, onOpen, depth }) {
  const level = levelOf(depth);
  return (
    <button className={cn("group relative flex flex-col gap-3.5 overflow-hidden rounded-2xl border border-line bg-white p-[18px] text-left text-body transition-[translate,box-shadow,border-color] duration-[120ms] before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-[hsl(var(--h)_70%_60%)] before:content-[''] hover:-translate-y-0.5 hover:border-[hsl(var(--h)_60%_80%)] hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)] max-sm:p-3.5", !node.isActive && 'bg-slate-50')} style={{ '--h': hueOf(node.name) }} onClick={() => onOpen(node._id)}>
      <div className="flex items-start justify-between gap-2">
        <Avatar name={node.name} image={node.parent ? '' : node.image} large />
        {!node.isActive && <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10.5px] font-bold tracking-[0.04em] text-muted uppercase">Hidden</span>}
      </div>
      <div>
        <span className={cn('mb-1 inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.05em] uppercase', level.text)}><span className={cn('size-1.5 rounded-full', level.dot)} />{level.label}</span>
        <strong className={cn('block text-base wrap-anywhere', node.isActive ? level.text : level.faded)}>{node.name}</strong>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className={cn(META, level.chip)}>{plural(node.children.length, 'sub')}</span>
        <span className={cn(META, level.chip)}>{plural(node.totalProducts, 'product')}</span>
      </div>
      <span className="absolute right-4 bottom-3.5 text-[22px] leading-none text-slate-300 transition-[translate,color] duration-[120ms] group-hover:translate-x-[3px] group-hover:text-[hsl(var(--h)_60%_50%)]" aria-hidden="true">›</span>
    </button>
  );
}

export default function Categories() {
  const dispatch = useAppDispatch();
  const tree = useAppSelector((s) => s.categories.tree);
  const loadError = useAppSelector((s) => s.categories.error);
  const { id: selectedId = '' } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(null);
  const [modal, setModal] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [show, setShow] = useState('all');
  const [sort, setSort] = useState('name');
  const [hit, setHit] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  const load = useCallback(() => dispatch(fetchCategoryTree()), [dispatch]);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const legacy = params.get('in');
    if (legacy) navigate(`/admin/categories/${legacy}`, { replace: true });
  }, [params, navigate]);

  const trail = useMemo(() => (tree && selectedId ? pathTo(tree, selectedId) || [] : []), [tree, selectedId]);
  const current = trail.length ? trail[trail.length - 1] : null;
  const children = current ? current.children : tree || [];
  const items = useMemo(() => {
    const list = children.filter((n) => show === 'all' || (show === 'visible' ? n.isActive : !n.isActive));
    const by = {
      name: (x, y) => x.name.localeCompare(y.name),
      products: (x, y) => y.totalProducts - x.totalProducts || x.name.localeCompare(y.name),
      newest: (x, y) => String(y.createdAt || '').localeCompare(String(x.createdAt || '')),
    };
    return [...list].sort(by[sort]);
  }, [children, show, sort]);

  const stats = useMemo(() => {
    const out = { all: 0, top: (tree || []).length, hidden: 0, products: 0 };
    const walk = (nodes) => nodes.forEach((n) => {
      out.all += 1;
      if (!n.isActive) out.hidden += 1;
      walk(n.children);
    });
    walk(tree || []);
    out.products = (tree || []).reduce((sum, n) => sum + n.totalProducts, 0);
    return out;
  }, [tree]);

  const q = search.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!tree || !q) return [];
    return flattenTree(tree)
      .filter((o) => o.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((o) => {
        const path = pathTo(tree, o._id);
        const node = path.at(-1);
        return { id: o._id, name: o.name, image: o.image, depth: path.length - 1, products: node.totalProducts, isActive: node.isActive, where: path.slice(0, -1).map((n) => n.name).join(' › ') || 'Top level' };
      });
  }, [tree, q]);

  useEffect(() => setHit(0), [q]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function onSearchKey(e) {
    if (e.key === 'Escape') {
      setSearch('');
      e.currentTarget.blur();
    }
    if (e.key !== 'Escape') setSearchOpen(true);
    if (!matches.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHit((h) => (h + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHit((h) => (h - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(matches[hit].id);
    }
  }

  const mark = (text) => {
    const i = text.toLowerCase().indexOf(q);
    if (!q || i === -1) return text;
    return <>{text.slice(0, i)}<mark className="rounded bg-amber-100 px-0.5 text-inherit">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
  };

  function open(id) {
    setSearch('');
    navigate(id ? `/admin/categories/${id}` : '/admin/categories');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startAdd() {
    setAdding({ name: '', description: '', image: '', parent: current?._id || '', isActive: true });
  }

  async function add(body) {
    setBusy(true);
    const where = body.parent && tree ? findNode(tree, body.parent)?.name : '';
    try {
      await toast.promise(dispatch(saveCategory({ body })).unwrap().then(load), {
        loading: `Adding "${body.name}"…`,
        success: where ? `Added "${body.name}" to ${where}` : `Added "${body.name}"`,
        error: `Could not add "${body.name}"`,
      });
      setAdding(null);
    } catch {
    } finally {
      setBusy(false);
    }
  }

  async function toggleVisible() {
    const n = current;
    setBusy(true);
    try {
      await toast.promise(
        dispatch(saveCategory({ id: n._id, body: { name: n.name, description: n.description || '', parent: n.parent || null, isActive: !n.isActive } })).unwrap().then(load),
        { loading: 'Saving…', success: n.isActive ? `"${n.name}" is now hidden from shoppers` : `"${n.name}" is now visible in the store`, error: 'Could not change visibility' }
      );
    } catch {
    } finally {
      setBusy(false);
    }
  }

  function openEdit(n) {
    setModal({ original: n, initial: { name: n.name, description: n.description || '', image: n.parent ? '' : n.image || '', parent: n.parent || '', isActive: n.isActive } });
  }

  async function save(body) {
    setBusy(true);
    try {
      await toast.promise(dispatch(saveCategory({ id: modal.original._id, body })).unwrap().then(load), {
        loading: 'Saving changes…',
        success: `"${body.name}" updated`,
        error: 'Could not save changes',
      });
      setModal(null);
    } catch {
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    const target = toDelete;
    setBusy(true);
    try {
      await toast.promise(dispatch(deleteCategory(target._id)).unwrap(), {
        loading: `Deleting "${target.name}"…`,
        success: `Deleted "${target.name}"`,
        error: `Could not delete "${target.name}"`,
      });
      const i = trail.findIndex((n) => n._id === target._id);
      if (i !== -1) open(i > 0 ? trail[i - 1]._id : '');
      setToDelete(null);
      load();
    } catch {
    } finally {
      setBusy(false);
    }
  }

  function askDelete(n) {
    if (n.children.length || n.productCount) toast.warning(`"${n.name}" still has subcategories or products, so it cannot be deleted yet.`);
    setToDelete(n);
  }

  const blockedIds = modal && tree ? collectIds(findNode(tree, modal.original._id) || { _id: modal.original._id, children: [] }) : new Set();
  const parentTree = tree ? prune(tree, blockedIds) : [];

  const del = toDelete;
  const delKids = del ? del.children.length : 0;
  const delProducts = del ? del.productCount : 0;
  const blocked = delKids > 0 || delProducts > 0;
  const addLabel = current ? 'Add subcategory' : 'Add category';

  if (tree && selectedId && !current) {
    return <NotFound admin title="Category not found" message="This category does not exist. It may have been deleted, or the link is wrong." />;
  }

  return (
    <div>
      <header className="relative mb-4 overflow-hidden rounded-2xl border border-indigo-100/70 bg-linear-to-br from-indigo-50/70 via-white to-violet-50/60 px-5 py-4 max-md:px-4">
        <span className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-violet-100/40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-10 place-items-center rounded-xl bg-white text-primary shadow-sm ring-1 ring-indigo-100" aria-hidden><FiFolder size={18} /></span>
            <div>
              <h2 className="text-[20px] max-md:text-[18px]">Categories</h2>
              <p className="mt-0.5 mb-0 text-[12.5px] text-muted">Organise what shoppers browse. Click a category to open it.</p>
            </div>
          </div>
          {tree && (
            <div className="flex flex-wrap gap-2">
              {[
                [FiLayers, stats.all, 'categories'],
                [FiFolder, stats.top, 'main'],
                [FiEyeOff, stats.hidden, 'hidden'],
                [FiPackage, stats.products, 'products'],
              ].map(([Icon, n, label]) => (
                <span key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[12px] text-muted ring-1 ring-indigo-100">
                  <Icon size={13} className="text-indigo-400" /><strong className="text-ink tabular-nums">{n}</strong> {label}
                </span>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/70 bg-white/70 p-3">
        <div className="relative min-w-[220px] flex-[1_1_320px]">
          <FiSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchRef}
            type="text"
            className="h-9 rounded-[10px] border-slate-200 bg-white py-0 pr-16 pl-9 text-[13px]"
            placeholder="Search all categories"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onSearchKey}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setSearchOpen(false)}
            aria-label="Search all categories"
            role="combobox"
            aria-expanded={Boolean(q && searchOpen)}
            aria-controls="category-search-results"
          />
          {search ? (
            <button type="button" className="icon-btn absolute top-1/2 right-1.5 -translate-y-1/2 p-1" onClick={() => setSearch('')} aria-label="Clear search"><FiX size={14} /></button>
          ) : (
            <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-1.5 text-[11px] text-slate-400">/</kbd>
          )}
          {q && searchOpen && (
            <div id="category-search-results" onMouseDown={(e) => e.preventDefault()} role="listbox" className="absolute top-[calc(100%+6px)] right-0 left-0 z-30 max-h-[380px] overflow-y-auto rounded-[14px] border border-line bg-white p-1.5 shadow-[0_16px_40px_rgba(15,23,42,0.14)]">
              {matches.length === 0 ? (
                <p className="m-0 p-4 text-center text-[13px] text-muted">No category matches "{search.trim()}"</p>
              ) : (
                <>
                  {matches.map((m, i) => (
                    <button
                      key={m.id}
                      role="option"
                      aria-selected={i === hit}
                      className={cn('flex w-full items-center gap-2.5 rounded-[10px] border-0 bg-transparent px-2.5 py-2 text-left', i === hit && 'bg-primary-soft')}
                      onMouseEnter={() => setHit(i)}
                      onClick={() => open(m.id)}
                    >
                      <Avatar name={m.name} image={m.where === 'Top level' ? m.image : ''} />
                      <span className="min-w-0 flex-1">
                        <strong className={cn('block truncate text-[13.5px]', levelOf(m.depth).text)}>{mark(m.name)}</strong>
                        <small className="block truncate text-[11.5px] text-muted">{m.where}</small>
                      </span>
                      {!m.isActive && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-bold text-muted uppercase">Hidden</span>}
                      <span className="shrink-0 text-[11.5px] text-slate-400 tabular-nums">{plural(m.products, 'product')}</span>
                    </button>
                  ))}
                  <p className="m-0 flex items-center gap-1.5 border-t border-slate-100 px-2.5 pt-2 pb-1 text-[11px] text-slate-400">
                    <FiCornerDownLeft size={11} /> to open · ↑ ↓ to move · Esc to close
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex rounded-[10px] bg-slate-100 p-0.5" role="group" aria-label="Show">
          {[['all', 'All', FiLayers], ['visible', 'Visible', FiEye], ['hidden', 'Hidden', FiEyeOff]].map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              aria-pressed={show === k}
              onClick={() => setShow(k)}
              className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border-0 bg-transparent px-3 text-[12.5px] font-semibold text-muted transition-colors hover:text-ink', show === k && 'bg-white text-ink shadow-sm')}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="h-9 w-auto rounded-[10px] border-slate-200 bg-white py-0 pr-8 text-[13px]">
          <option value="name">Name A–Z</option>
          <option value="products">Most products</option>
          <option value="newest">Newest first</option>
        </select>

        <button className="btn btn-primary ml-auto h-9 text-[13px] max-sm:ml-0 max-sm:w-full" onClick={startAdd}>
          <FiPlus size={15} /> {addLabel}
        </button>
      </div>

      <ErrorNote error={loadError} />

      {!tree ? (
        <Spinner />
      ) : (
        <>
          {current && (
            <>
              <nav className="mb-2.5 flex flex-wrap items-center gap-0.5 text-[13.5px]" aria-label="Category path">
                <button className={CRUMB} onClick={() => open('')}>All categories</button>
                {trail.slice(0, -1).map((n, i) => (
                  <span key={n._id}>
                    <i className="text-slate-300 not-italic">›</i>
                    <button className={cn(CRUMB, 'font-semibold', levelOf(i).text)} onClick={() => open(n._id)}>{n.name}</button>
                  </span>
                ))}
                <i className="text-slate-300 not-italic">›</i>
                <b className={cn('px-1 py-0.5', levelOf(trail.length - 1).text)}>{current.name}</b>
              </nav>
              <div className="card mb-5 flex flex-wrap items-center gap-4 px-5 py-[18px]">
                <button className="size-10 shrink-0 rounded-xl border border-line bg-white text-[20px] text-ink hover:border-primary hover:text-primary" onClick={() => open(trail.length > 1 ? trail[trail.length - 2]._id : '')} aria-label="Back">‹</button>
                <Avatar name={current.name} image={current.parent ? '' : current.image} large />
                <div className="min-w-[180px] flex-1">
                  <span className={cn('inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.05em] uppercase', levelOf(trail.length - 1).text)}><span className={cn('size-1.5 rounded-full', levelOf(trail.length - 1).dot)} />{levelOf(trail.length - 1).label}</span>
                  <h2 className={cn('m-0 text-[19px] wrap-anywhere', levelOf(trail.length - 1).text)}>{current.name}</h2>
                  <p className="mt-0.5 mb-0 text-[13.5px] text-muted">{current.children.length} subcategor{current.children.length === 1 ? 'y' : 'ies'} · {plural(current.totalProducts, 'product')}{current.description ? ` · ${current.description}` : ''}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold text-ink">
                    <input type="checkbox" className="switch" checked={current.isActive} disabled={busy} onChange={toggleVisible} />
                    {current.isActive ? 'Visible' : 'Hidden'}
                  </label>
                  <button className="btn" onClick={() => openEdit(current)}>Edit</button>
                  <button className="btn btn-ghost btn-danger" onClick={() => askDelete(current)}>Delete</button>
                </div>
              </div>
            </>
          )}

          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="m-0 text-[15px]">
              {current ? 'Subcategories' : 'Main categories'}
              <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-muted tabular-nums">{items.length}</span>
            </h3>
            <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold max-sm:ml-0">
              {CATEGORY_LEVELS.map((l, d) => (
                <span key={l.label} className={cn('inline-flex items-center gap-1.5', l.text, d === Math.min(trail.length, CATEGORY_LEVELS.length - 1) ? '' : 'opacity-50')}>
                  <span className={cn('size-2 rounded-full', l.dot)} />{l.label}
                </span>
              ))}
            </div>
            {show !== 'all' && children.length !== items.length && (
              <button className="border-0 bg-transparent p-0 text-[12.5px] font-semibold text-primary hover:underline" onClick={() => setShow('all')}>
                Showing {show} only · show all {children.length}
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div className="grid place-items-center gap-3 rounded-[18px] border-2 border-dashed border-slate-300 px-5 py-12 text-center">
              <p className="m-0 font-semibold text-ink">
                {children.length > 0 ? `No ${show} categories here` : current ? `No subcategories in ${current.name} yet` : 'No categories yet'}
              </p>
              {children.length > 0 ? (
                <button className="btn btn-ghost" onClick={() => setShow('all')}>Show all</button>
              ) : (
                <button className="btn btn-primary" onClick={startAdd}><FiPlus size={15} /> {addLabel}</button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3.5 max-sm:grid-cols-2 max-sm:gap-2.5">
              {items.map((n) => <Tile key={n._id} node={n} onOpen={open} depth={trail.length} />)}
              <button className="grid min-h-[128px] place-items-center content-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 bg-transparent font-semibold text-muted transition-colors duration-[120ms] hover:border-primary hover:bg-primary-soft hover:text-primary" onClick={startAdd}><b className="text-[26px] leading-none">+</b>{addLabel}</button>
            </div>
          )}
        </>
      )}

      {adding && (
        <CategoryFormModal mode="add" initial={adding} tree={tree || []} busy={busy} onSubmit={add} onClose={() => setAdding(null)} />
      )}

      {modal && (
        <CategoryFormModal mode="edit" initial={modal.initial} original={modal.original} tree={parentTree} busy={busy} onSubmit={save} onClose={() => setModal(null)} />
      )}

      {del && (
        <Modal
          title={blocked ? `Cannot delete "${del.name}" yet` : `Delete "${del.name}"?`}
          onClose={() => setToDelete(null)}
          footer={
            blocked ? (
              <button className="btn btn-primary" onClick={() => setToDelete(null)}>Got it</button>
            ) : (
              <>
                <button className="btn btn-ghost" onClick={() => setToDelete(null)}>Cancel</button>
                <button className="btn btn-danger-solid" onClick={confirmDelete} disabled={busy}>{busy ? 'Deleting…' : 'Delete category'}</button>
              </>
            )
          }
        >
          {blocked ? (
            <div>
              {delKids > 0 && <p className="mt-0 mb-2.5">It has <strong>{delKids} subcategor{delKids === 1 ? 'y' : 'ies'}</strong> ({del.children.map((c) => c.name).join(', ')}). Delete them first, or move them with Edit details.</p>}
              {delProducts > 0 && <p className="mt-0 mb-2.5">It still holds <strong>{plural(delProducts, 'product')}</strong>. Move them to another category from the Products page, or delete them.</p>}
            </div>
          ) : (
            <p>This removes the category for good. It has no subcategories and no products, so nothing else is affected.</p>
          )}
        </Modal>
      )}
    </div>
  );
}
