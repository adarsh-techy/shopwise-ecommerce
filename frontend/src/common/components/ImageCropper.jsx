import { useEffect, useRef, useState } from 'react';
import { FiCheck, FiRotateCw, FiX, FiZoomIn, FiZoomOut } from 'react-icons/fi';
import { cn } from '../utils/cn';

const MAX_VIEW = 280;
const MAX_ZOOM = 4;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

async function loadImage(file, quarterTurns) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('That file is not an image we can open'));
      i.src = url;
    });
    if (quarterTurns % 4 === 0) {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      return c;
    }
    const sideways = quarterTurns % 2 === 1;
    const c = document.createElement('canvas');
    c.width = sideways ? img.naturalHeight : img.naturalWidth;
    c.height = sideways ? img.naturalWidth : img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((quarterTurns * Math.PI) / 2);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ImageCropper({ file, size = 512, busy = false, onCancel, onDone, onError, renderPreview, onSkip, doneLabel = 'Crop and use', cancelLabel = 'Cancel' }) {
  const [VIEW, setView] = useState(MAX_VIEW);
  const frame = useRef(null);
  const box = useRef(null);
  const [turns, setTurns] = useState(0);
  const [source, setSource] = useState(null);
  const [src, setSrc] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef(null);
  const reportError = useRef(onError);
  reportError.current = onError;

  useEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setView(Math.max(160, Math.min(MAX_VIEW, Math.floor(entry.contentRect.width)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    loadImage(file, turns)
      .then((c) => {
        if (!live) return;
        setSource(c);
        setSrc(c.toDataURL('image/jpeg', 0.92));
        const s = Math.max(VIEW / c.width, VIEW / c.height);
        setZoom(1);
        setPos({ x: (VIEW - c.width * s) / 2, y: (VIEW - c.height * s) / 2 });
      })
      .catch((e) => reportError.current?.(e));
    return () => {
      live = false;
    };
  }, [file, turns]);

  const lastView = useRef(VIEW);
  useEffect(() => {
    const k = VIEW / lastView.current;
    lastView.current = VIEW;
    if (k !== 1) setPos((p) => ({ x: p.x * k, y: p.y * k }));
  }, [VIEW]);

  const wheel = useRef(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      wheel.current?.(e.deltaY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const base = source ? Math.max(VIEW / source.width, VIEW / source.height) : 1;
  const scale = base * zoom;
  const w = source ? source.width * scale : 0;
  const h = source ? source.height * scale : 0;
  const fit = (p, sw = w, sh = h) => ({ x: clamp(p.x, VIEW - sw, 0), y: clamp(p.y, VIEW - sh, 0) });

  function zoomTo(next) {
    if (!source) return;
    const z = clamp(next, 1, MAX_ZOOM);
    const s2 = base * z;
    const cx = (VIEW / 2 - pos.x) / scale;
    const cy = (VIEW / 2 - pos.y) / scale;
    setZoom(z);
    setPos(fit({ x: VIEW / 2 - cx * s2, y: VIEW / 2 - cy * s2 }, source.width * s2, source.height * s2));
  }

  wheel.current = (dy) => zoomTo(zoom - dy * 0.0015);

  function onPointerDown(e) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
  }
  function onPointerMove(e) {
    if (!drag.current) return;
    const d = drag.current;
    setPos(fit({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }));
  }
  const onPointerUp = () => {
    drag.current = null;
  };

  function onKeyDown(e) {
    const step = e.shiftKey ? 20 : 5;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      setPos(fit({ x: pos.x + moves[e.key][0], y: pos.y + moves[e.key][1] }));
    } else if (e.key === '+' || e.key === '=') zoomTo(zoom + 0.1);
    else if (e.key === '-') zoomTo(zoom - 0.1);
  }

  function apply() {
    if (!source) return;
    const out = document.createElement('canvas');
    out.width = size;
    out.height = size;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(source, -pos.x / scale, -pos.y / scale, VIEW / scale, VIEW / scale, 0, 0, size, size);
    out.toBlob(
      (blob) => {
        if (blob && blob.type === 'image/webp') return onDone(blob);
        out.toBlob((jpeg) => onDone(jpeg), 'image/jpeg', 0.9);
      },
      'image/webp',
      0.9
    );
  }

  const layer = (k) => ({
    width: w * k,
    height: h * k,
    transform: `translate(${pos.x * k}px, ${pos.y * k}px)`,
  });

  return (
    <div className="rounded-card border border-line bg-slate-50 p-4">
      <div className="flex flex-wrap items-start gap-4 max-sm:justify-center">
        <div ref={frame} className="w-[280px] max-w-full min-w-0">
          <div
            ref={box}
            className="relative cursor-grab touch-none overflow-hidden rounded-xl bg-slate-200 outline-offset-2 select-none focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing"
            style={{ width: VIEW, height: VIEW }}
            tabIndex={0}
            role="application"
            aria-label="Crop area. Drag or use the arrow keys to move the image, plus and minus to zoom."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            {src ? (
              <img src={src} alt="" draggable="false" className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left" style={layer(1)} />
            ) : (
              <div className="grid h-full place-items-center text-sm text-muted">Loading…</div>
            )}
            <div className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-white/90 ring-inset" aria-hidden="true">
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/45" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/45" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/45" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/45" />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2" style={{ width: VIEW }}>
            <button type="button" className="icon-btn" onClick={() => zoomTo(zoom - 0.2)} aria-label="Zoom out"><FiZoomOut size={16} /></button>
            <input
              type="range"
              min="1"
              max={MAX_ZOOM}
              step="0.01"
              value={zoom}
              onChange={(e) => zoomTo(Number(e.target.value))}
              className="flex-1 accent-primary"
              aria-label="Zoom"
            />
            <button type="button" className="icon-btn" onClick={() => zoomTo(zoom + 0.2)} aria-label="Zoom in"><FiZoomIn size={16} /></button>
            <button type="button" className="icon-btn" onClick={() => setTurns((t) => (t + 1) % 4)} aria-label="Rotate 90 degrees" title="Rotate"><FiRotateCw size={16} /></button>
          </div>
        </div>

        <div className="min-w-[200px] flex-1 max-sm:w-full">
          <p className="mt-0 mb-2 text-xs font-semibold tracking-[0.05em] text-muted uppercase">How it will look</p>
          {renderPreview ? (
            renderPreview((px, className = '') => (
              <div className={cn('relative shrink-0 overflow-hidden bg-white', className)} style={{ width: px, height: px }}>
                {src && <img src={src} alt="" className="absolute top-0 left-0 max-w-none origin-top-left" style={layer(px / VIEW)} />}
              </div>
            ))
          ) : (
          <>
          <div className="flex flex-wrap items-end gap-3">
            {[72, 44, 32].map((px) => (
              <div key={px} className="relative shrink-0 overflow-hidden rounded-[22%] border border-line bg-white" style={{ width: px, height: px }}>
                {src && <img src={src} alt="" className="absolute top-0 left-0 max-w-none origin-top-left" style={layer(px / VIEW)} />}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <div className="relative size-12 shrink-0 overflow-hidden rounded-full border border-line bg-white">
              {src && <img src={src} alt="" className="absolute top-0 left-0 max-w-none origin-top-left" style={layer(48 / VIEW)} />}
            </div>
            <span className="text-xs text-muted">Shop menu</span>
          </div>
          </>
          )}
          <p className="mt-3 mb-0 text-xs text-muted">Drag to move · scroll or slide to zoom</p>
        </div>
      </div>

      <div className="mt-4 flex justify-end gap-2 border-t border-line pt-3">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} disabled={busy}><FiX size={14} /> {cancelLabel}</button>
        {onSkip && (
          <button type="button" className="btn btn-ghost btn-sm mr-auto order-first" onClick={onSkip} disabled={busy} title="Upload the picture as it is, without cropping">
            Use original
          </button>
        )}
        <button type="button" className="btn btn-primary btn-sm" onClick={apply} disabled={!source || busy}>
          <FiCheck size={14} /> {busy ? 'Uploading…' : doneLabel}
        </button>
      </div>
    </div>
  );
}
