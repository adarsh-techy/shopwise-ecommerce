import { FiCrop, FiStar, FiX } from 'react-icons/fi';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchCategoryTree } from '../features/categories/categoriesSlice';
import { saveProduct } from '../features/products/productsSlice';
import { api } from '../common/api/client';
import { errMsg, isNotFound, money } from '../common/utils/format';
import NotFound from '../pages/NotFound.jsx';
import { CategoryPicker, flattenTree } from '../common/components/CategoryTree.jsx';
import { ErrorNote, Modal, ProductThumb, Spinner } from '../common/components/ui.jsx';
import ImageCropper from '../common/components/ImageCropper.jsx';
import { useToast } from '../common/components/Toast.jsx';
import { cn } from '../common/utils/cn';

const MAX_IMAGES = 10;
const MAX_UPLOAD = 2 * 1024 * 1024;
const MAX_SOURCE = 15 * 1024 * 1024;
const CROP_SIZE = 1000;
const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
const CARD = 'card m-0 p-5 max-[520px]:p-4';
const CARD_TITLE = 'mt-0 mb-3.5 text-xs font-bold tracking-[0.05em] text-muted uppercase';
const blank = { name: '', sku: '', description: '', images: [], imageUrl: '', price: '', salePrice: '', stock: 0, category: '', status: 'active' };

export default function ProductForm() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const loadedTree = useAppSelector((s) => s.categories.tree);
  const tree = loadedTree || [];
  const [form, setForm] = useState(id ? null : blank);
  const [loadError, setLoadError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [cropQueue, setCropQueue] = useState([]);
  const [cropTotal, setCropTotal] = useState(0);
  const [cropBusy, setCropBusy] = useState(false);

  useEffect(() => {
    dispatch(fetchCategoryTree());
  }, [dispatch]);

  useEffect(() => {
    if (!id) {
      setForm(blank);
      return;
    }
    setForm(null);
    setNotFound(false);
    api
      .get(`/products/${id}`)
      .then(({ data: p }) =>
        setForm({
          name: p.name,
          sku: p.sku,
          description: p.description || '',
          images: p.images?.length ? p.images : p.image ? [p.image] : [],
          imageUrl: '',
          price: p.price,
          salePrice: p.salePrice ?? '',
          stock: p.stock,
          originalStock: p.stock,
          category: p.category?._id || '',
          status: p.status,
        })
      )
      .catch((e) => {
        if (isNotFound(e)) return setNotFound(true);
        setLoadError(errMsg(e));
        toast.error(`Could not load the product: ${errMsg(e)}`);
      });
  }, [id, toast]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    if (missing.length || saving) return;
    if (saleNote?.bad) {
      toast.warning('Sale price must be lower than the price. Fix it or leave it empty.');
      return;
    }
    if (uploading) {
      toast.warning('Wait for the images to finish uploading.');
      return;
    }
    const body = {
      name: form.name,
      sku: form.sku,
      description: form.description,
      images: form.images,
      price: Number(form.price),
      salePrice: form.salePrice === '' ? null : Number(form.salePrice),
      category: form.category,
      status: form.status,
    };
    const stock = Number(form.stock);
    if (!id) body.stock = stock;
    else if (stock !== form.originalStock) {
      body.stock = stock;
      body.expectedStock = form.originalStock;
    }
    setSaving(true);
    try {
      await toast.promise(dispatch(saveProduct({ id, body })).unwrap(), {
        loading: id ? 'Saving changes…' : 'Adding product…',
        success: id ? `"${body.name}" saved` : `"${body.name}" added${form.status === 'active' ? '' : ' as inactive'}`,
        error: 'Could not save the product',
      });
      navigate('/admin/products');
    } catch {
      setSaving(false);
    }
  }

  function upload(files) {
    const all = [...(files || [])].filter((f) => {
      if (!f.type.startsWith('image/')) {
        toast.warning(`"${f.name}" is not an image.`);
        return false;
      }
      if (f.size > MAX_SOURCE) {
        toast.warning(`"${f.name}" is over 15 MB. Pick a smaller picture.`);
        return false;
      }
      return true;
    });
    const room = MAX_IMAGES - form.images.length - cropQueue.filter((q) => !q.replace).length;
    const list = all.slice(0, Math.max(0, room));
    if (all.length > list.length) toast.warning(`Only ${MAX_IMAGES} images per product. ${all.length - list.length} not added.`);
    if (!list.length) return;
    setCropQueue((q) => [...q, ...list.map((file) => ({ file }))]);
    setCropTotal((n) => (cropQueue.length ? n : 0) + list.length);
  }

  async function sendImage(blob, name, replace) {
    const data = new FormData();
    data.append('image', blob, name);
    const r = await api.upload('/uploads', data);
    setForm((f) => {
      if (replace && f.images.includes(replace)) return { ...f, images: f.images.map((u) => (u === replace ? r.data.url : u)) };
      return { ...f, images: [...f.images, r.data.url].slice(0, MAX_IMAGES) };
    });
  }

  const nextCrop = () => setCropQueue((q) => q.slice(1));

  async function finishCrop(blob, { original = false } = {}) {
    const { file, replace } = cropQueue[0];
    if (original && file.size > MAX_UPLOAD) {
      toast.warning('This picture is over 2 MB, so it has to be cropped (cropping makes it smaller).');
      return;
    }
    setCropBusy(true);
    setUploading(true);
    try {
      const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : blob.type === 'image/gif' ? 'gif' : 'jpg';
      await toast.promise(sendImage(blob, `product.${ext}`, replace), {
        loading: 'Uploading image…',
        success: replace ? 'Image updated' : 'Image added',
        error: 'Upload failed',
      });
      nextCrop();
    } catch {
    } finally {
      setCropBusy(false);
      setUploading(false);
    }
  }

  async function recrop(url) {
    try {
      const res = await fetch(url, { credentials: 'same-origin' });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      setCropQueue((q) => [...q, { file: new File([blob], 'image', { type: blob.type }), replace: url }]);
      setCropTotal((n) => (cropQueue.length ? n + 1 : 1));
    } catch {
      toast.warning('This image is on another website, so it cannot be cropped here. Download it and upload it instead.');
    }
  }

  function pickImages(e) {
    const files = [...e.target.files];
    e.target.value = '';
    upload(files);
  }

  function addUrl() {
    const url = form.imageUrl.trim();
    if (!url) return;
    if (form.images.includes(url)) return toast.warning('That image is already added.');
    if (form.images.length >= MAX_IMAGES) return toast.warning(`Only ${MAX_IMAGES} images per product.`);
    setForm({ ...form, images: [...form.images, url], imageUrl: '' });
    toast.success('Image added');
  }

  const makeMain = (url) => setForm((f) => ({ ...f, images: [url, ...f.images.filter((u) => u !== url)] }));
  function dropImage(url) {
    setForm((f) => ({ ...f, images: f.images.filter((u) => u !== url) }));
    toast.info(form.images[0] === url && form.images.length > 1 ? 'Image removed. The next one is now the main image.' : 'Image removed');
  }

  function makeSku() {
    const base = form.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20);
    setForm({ ...form, sku: `${base || 'SKU'}-${Math.floor(1000 + Math.random() * 9000)}` });
  }

  if (notFound) {
    return <NotFound admin title="Product not found" message="This product does not exist. It may have been deleted, or the link is wrong." />;
  }
  if (loadError) {
    return (
      <div className="pb-2">
        <Link to="/admin/products" className="text-sm font-semibold text-muted hover:text-primary">‹ Products</Link>
        <ErrorNote error={loadError} />
      </div>
    );
  }
  if (!form) return <Spinner />;

  const missing = [
    !form.name.trim() && 'name',
    form.sku.trim().length < 2 && 'SKU',
    form.price === '' && 'price',
    !form.category && 'category',
  ].filter(Boolean);
  const price = Number(form.price);
  const sale = form.salePrice === '' ? null : Number(form.salePrice);
  const saleNote =
    sale != null && price > 0
      ? sale >= price
        ? { bad: true, text: 'Sale price should be lower than the price.' }
        : { text: `Shoppers pay ${money(sale)}, ${Math.round((1 - sale / price) * 100)}% off.` }
      : null;
  const active = form.status === 'active';

  return (
    <>
    <form className="pb-2" onSubmit={save}>
      <div className="mb-[18px] flex items-end justify-between gap-3">
        <div>
          <Link to="/admin/products" className="text-sm font-semibold text-muted hover:text-primary">‹ Products</Link>
          <h2 className="mt-1 mb-0 wrap-anywhere">{id ? `Edit ${form.name || 'product'}` : 'New product'}</h2>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-[18px] max-md:grid-cols-1">
        <div className="grid min-w-0 gap-[18px]">
          <section className={CARD}>
            <h4 className={CARD_TITLE}>Details</h4>
            <label className="field"><span>Name *</span><input autoFocus={!id} value={form.name} onChange={set('name')} placeholder="e.g. Wireless headphones" /></label>
            <div className="field">
              <span>SKU *</span>
              <div className="flex gap-2">
                <input className="min-w-0 flex-1" value={form.sku} onChange={set('sku')} placeholder="e.g. HEAD-1001" aria-label="SKU" />
                <button type="button" className="btn btn-ghost" onClick={makeSku} disabled={!form.name.trim()}>Generate</button>
              </div>
            </div>
            <label className="field mb-0"><span>Description</span><textarea rows="5" value={form.description} onChange={set('description')} placeholder="What should shoppers know about it?" /></label>
          </section>

          <section className={CARD}>
            <h4 className={CARD_TITLE}>Price and stock</h4>
            <div className="grid grid-cols-3 gap-3 max-[520px]:grid-cols-2">
              <label className="field mb-0"><span>Price (₹) *</span><input type="number" min="0" value={form.price} onChange={set('price')} placeholder="0" /></label>
              <label className="field mb-0"><span>Sale price (₹)</span><input type="number" min="0" value={form.salePrice} onChange={set('salePrice')} placeholder="Optional" /></label>
              <label className="field mb-0 max-[520px]:col-span-2"><span>Stock</span><input type="number" min="0" value={form.stock} onChange={set('stock')} /></label>
            </div>
            {saleNote && <p className={cn('mt-2.5 mb-0 text-[13px] font-semibold text-success', saleNote.bad && 'text-danger')}>{saleNote.text}</p>}
          </section>

          <section className={CARD}>
            <h4 className={CARD_TITLE}>Category *</h4>
            {!loadedTree ? (
              <p className="text-[12.5px] text-muted">Loading categories…</p>
            ) : tree.length ? (
              <CategoryPicker tree={tree} value={form.category} onChange={(category) => setForm({ ...form, category })} />
            ) : (
              <p className="text-[12.5px] text-muted">No categories yet. <Link to="/admin/categories">Create one first</Link>.</p>
            )}
          </section>
        </div>

        <aside className="grid min-w-0 gap-[18px]">
          <section className={CARD}>
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span>
                <strong className="block text-[15px] text-ink">Status: {active ? 'Active' : 'Inactive'}</strong>
                <small className="text-[13px] text-muted">{active ? 'Shown in the store' : 'Hidden from shoppers'}</small>
              </span>
              <input type="checkbox" className="switch switch-lg" checked={active} onChange={(e) => setForm({ ...form, status: e.target.checked ? 'active' : 'inactive' })} />
            </label>
          </section>

          <section className={CARD}>
            <h4 className={CARD_TITLE}>Images <span className="float-right font-semibold tracking-normal normal-case">{form.images.length}/{MAX_IMAGES}</span></h4>
            <label
              className={cn('relative grid aspect-square min-w-0 cursor-pointer place-items-center overflow-hidden rounded-[14px] border-2 border-dashed border-slate-300 bg-slate-50 transition-colors duration-[120ms] hover:border-primary hover:bg-primary-soft max-md:aspect-auto max-md:h-[220px]', dragging && 'border-primary bg-primary-soft')}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files); }}
            >
              {form.images[0] ? (
                <>
                  <ProductThumb key={form.images[0]} name={form.name || 'Product'} size="lg" image={form.images[0]} className="absolute inset-0 size-full rounded-none" />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-primary px-[9px] py-[3px] text-[11px] font-bold text-white shadow-[0_4px_10px_rgba(79,70,229,0.3)]">Main image</span>
                </>
              ) : (
                <span className="grid gap-1 p-4 text-center text-muted"><b className="text-sm text-ink">{uploading ? 'Uploading…' : 'Click or drop images'}</b><small className="text-xs">PNG, JPG, WEBP or GIF · up to {MAX_IMAGES} · you can crop each one</small></span>
              )}
              <input type="file" multiple accept={ACCEPT} onChange={pickImages} hidden disabled={form.images.length >= MAX_IMAGES} />
            </label>

            {form.images.length > 0 && (
              <>
                <div className="mt-2.5 grid grid-cols-4 items-start gap-2">
                  {form.images.map((url, i) => (
                    <div key={url} className="group relative aspect-square min-w-0">
                      <button type="button" className={cn('absolute inset-0 block cursor-pointer overflow-hidden rounded-[10px] border-2 border-line bg-white p-0 transition-[border-color,translate] duration-[120ms] hover:-translate-y-px hover:border-indigo-300', i === 0 && 'border-primary shadow-[0_0_0_3px_var(--color-primary-soft)] hover:border-primary')} onClick={() => makeMain(url)} title={i === 0 ? 'Main image' : 'Make this the main image'}>
                        <ProductThumb name={form.name || 'Product'} size="xs" image={url} className="size-full rounded-none" />
                        {i === 0 && <span className="absolute bottom-1 left-1 grid size-[18px] place-items-center rounded-full bg-primary text-[10px] text-white" aria-label="Main image"><FiStar size={10} fill="currentColor" /></span>}
                      </button>
                      <button type="button" className="absolute right-1 bottom-1 grid size-6 cursor-pointer place-items-center rounded-md border-0 bg-white/90 p-0 text-ink opacity-0 shadow-sm transition-opacity duration-[120ms] group-hover:opacity-100 hover:text-primary focus-visible:opacity-100 [@media(hover:none)]:opacity-100" onClick={() => recrop(url)} aria-label="Crop this image" title="Crop"><FiCrop size={12} /></button>
                      <button type="button" className="absolute -top-1.5 -right-1.5 grid size-5 cursor-pointer place-items-center rounded-full border-2 border-white bg-red-500 p-0 text-[9px] font-extrabold text-white opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100" onClick={() => dropImage(url)} aria-label="Delete image"><FiX size={11} strokeWidth={3} /></button>
                    </div>
                  ))}
                  {form.images.length < MAX_IMAGES && (
                    <label className="grid aspect-square cursor-pointer place-items-center rounded-[10px] border-2 border-dashed border-slate-300 text-[22px] text-muted transition-colors duration-[120ms] hover:border-primary hover:text-primary" title="Add images">
                      {uploading ? '…' : '+'}
                      <input type="file" multiple accept={ACCEPT} onChange={pickImages} hidden />
                    </label>
                  )}
                </div>
                <p className="mt-2 mb-0 text-xs text-muted">Click a picture to make it the main image. Use the crop button to crop it again.</p>
              </>
            )}

            <div className="field mt-3.5 mb-0">
              <span>Or add an image URL</span>
              <div className="flex gap-2">
                <input
                  className="min-w-0 flex-1"
                  value={form.imageUrl}
                  onChange={set('imageUrl')}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }}
                  placeholder="https://..."
                  aria-label="Image URL"
                />
                <button type="button" className="btn btn-ghost" onClick={addUrl} disabled={!form.imageUrl.trim() || form.images.length >= MAX_IMAGES}>Add</button>
              </div>
            </div>
          </section>
        </aside>
      </div>

      <div className="sticky bottom-0 z-5 mt-[18px] flex flex-wrap items-center justify-end gap-2.5 rounded-2xl border border-line bg-white/92 px-5 py-3.5 shadow-[0_-6px_24px_rgba(15,23,42,0.06)] backdrop-blur-[8px] max-[520px]:-mx-1">
        {missing.length > 0 && <span className="mr-auto text-[13px] text-muted max-[520px]:basis-full">Still needed: {missing.join(', ')}</span>}
        <Link to="/admin/products" className="btn btn-ghost">Cancel</Link>
        <button className="btn btn-primary" disabled={missing.length > 0 || saving}>{saving ? 'Saving…' : id ? 'Save changes' : 'Add product'}</button>
      </div>
    </form>

    {cropQueue[0] && (
      <Modal
        size="lg"
        title={cropQueue[0].replace ? 'Crop image' : cropTotal > 1 ? `Crop image ${cropTotal - cropQueue.length + 1} of ${cropTotal}` : 'Crop image'}
        subtitle="Drag to move, zoom with the slider or mouse wheel. Products show square pictures."
        onClose={() => !cropBusy && setCropQueue([])}
      >
        <div className="pb-3">
          <ImageCropper
            key={`${cropQueue[0].file.name}-${cropQueue[0].file.size}-${cropTotal - cropQueue.length}`}
            file={cropQueue[0].file}
            size={CROP_SIZE}
            busy={cropBusy}
            doneLabel={cropQueue[0].replace ? 'Crop and replace' : 'Crop and add'}
            cancelLabel={cropQueue.length > 1 ? 'Skip this one' : 'Cancel'}
            onCancel={nextCrop}
            onDone={(blob) => finishCrop(blob)}
            onSkip={cropQueue[0].file.type === 'image/gif' || cropQueue[0].file.size <= MAX_UPLOAD ? () => finishCrop(cropQueue[0].file, { original: true }) : undefined}
            onError={(e) => {
              toast.error(e);
              nextCrop();
            }}
            renderPreview={(img) => (
              <div className="grid gap-3">
                <div className="w-[170px] overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                  {img(170)}
                  <div className="grid gap-0.5 p-2.5">
                    <span className="truncate text-[10.5px] font-semibold tracking-[0.05em] text-primary uppercase">{flattenTree(tree).find((c) => c._id === form.category)?.name || 'Category'}</span>
                    <strong className="truncate text-[13px] text-ink">{form.name || 'Product name'}</strong>
                    <span className="text-[13px] font-bold text-ink">{form.price ? money(form.salePrice !== '' ? form.salePrice : form.price) : '₹ —'}</span>
                  </div>
                </div>
                <div className="flex items-end gap-3">
                  <span className="grid justify-items-center gap-1">{img(56, 'rounded-lg border border-line')}<small className="text-[10.5px] text-muted">Gallery</small></span>
                  <span className="grid justify-items-center gap-1">{img(38, 'rounded-[10px] border border-line')}<small className="text-[10.5px] text-muted">Cart</small></span>
                </div>
                {cropQueue.length > 1 && <p className="m-0 text-xs text-muted">{cropQueue.length - 1} more waiting after this one.</p>}
              </div>
            )}
          />
        </div>
      </Modal>
    )}
    </>
  );
}
