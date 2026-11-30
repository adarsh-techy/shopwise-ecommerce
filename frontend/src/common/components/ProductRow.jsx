import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { fetchRow } from '../../features/products/productsSlice';
import ProductCard from './ProductCard.jsx';

export default function ProductRow({ rowKey, title, hint, params, viewAll }) {
  const dispatch = useAppDispatch();
  const row = useAppSelector((s) => s.products.rows[rowKey]);
  const track = useRef(null);

  useEffect(() => {
    dispatch(fetchRow({ key: rowKey, params }));
  }, [dispatch, rowKey, JSON.stringify(params)]);

  const nudge = (dir) => track.current && track.current.scrollBy({ left: dir * track.current.clientWidth * 0.85, behavior: 'smooth' });

  if (row && row.status === 'ready' && row.items.length === 0) return null;

  return (
    <section className="row-section">
      <div className="row-head">
        <div>
          <h3>{title}</h3>
          {hint && <p className="muted small">{hint}</p>}
        </div>
        <div className="row-tools">
          {viewAll && <Link to={viewAll}>View all</Link>}
          <button className="icon-btn" onClick={() => nudge(-1)} aria-label="Scroll left">‹</button>
          <button className="icon-btn" onClick={() => nudge(1)} aria-label="Scroll right">›</button>
        </div>
      </div>
      <div className="row-track" ref={track}>
        {!row || row.status !== 'ready'
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="row-item"><div className="card skeleton-card" /></div>)
          : row.items.map((p) => <div key={p._id} className="row-item"><ProductCard product={p} /></div>)}
      </div>
    </section>
  );
}
