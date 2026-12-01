import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchRow } from '@/features/products/productsSlice';
import ProductCard from '@/components/catalog/ProductCard.jsx';

const ARROW = 'icon-btn size-[34px] border border-line bg-white text-xl leading-none';
const ITEM = 'flex flex-[0_0_min(250px,68%)] snap-start *:w-full max-[520px]:basis-[70%]';

export default function ProductRow({ rowKey, title, hint, params, viewAll }) {
  const dispatch = useAppDispatch();
  const row = useAppSelector((s) => s.products.rows[rowKey]);
  const track = useRef(null);
  const box = useRef(null);
  const [near, setNear] = useState(false);
  const ready = row?.status === 'ready';

  useEffect(() => {
    const el = box.current;
    if (!el || near) return undefined;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (near && !ready) dispatch(fetchRow({ key: rowKey, params }));
  }, [dispatch, near, rowKey, JSON.stringify(params)]);

  const nudge = (dir) => track.current && track.current.scrollBy({ left: dir * track.current.clientWidth * 0.85, behavior: 'smooth' });

  if (row && row.status === 'ready' && row.items.length === 0) return null;

  return (
    <section className="mb-[26px]" ref={box}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h3 className="text-xl">{title}</h3>
          {hint && <p className="mt-0.5 mb-0 text-[12.5px] text-muted">{hint}</p>}
        </div>
        <div className="flex items-center gap-1.5 text-sm font-semibold">
          {viewAll && <Link to={viewAll} className="mr-1.5">View all</Link>}
          <button className={ARROW} onClick={() => nudge(-1)} aria-label="Scroll left">‹</button>
          <button className={ARROW} onClick={() => nudge(1)} aria-label="Scroll right">›</button>
        </div>
      </div>
      <div className="-mx-0.5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-0.5 pt-1 pb-3.5 [scrollbar-width:thin]" ref={track}>
        {!row || row.status !== 'ready'
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className={ITEM}><div className="card sk pointer-events-none h-[330px] rounded-card" /></div>)
          : row.items.map((p) => <div key={p._id} className={ITEM}><ProductCard product={p} /></div>)}
      </div>
    </section>
  );
}
