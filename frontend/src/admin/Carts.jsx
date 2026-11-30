import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { fetchCarts } from '../features/users/usersSlice';
import { ADMIN_PAGE_SIZE } from '../common/constants';
import { dateTime, money } from '../common/utils/format';
import { Empty, ErrorNote, Pager, ProductThumb, Spinner } from '../common/components/ui.jsx';

export default function Carts() {
  const dispatch = useAppDispatch();
  const { items, meta, loaded, error } = useAppSelector((s) => s.users.carts);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState('');

  useEffect(() => {
    dispatch(fetchCarts({ page, limit: ADMIN_PAGE_SIZE }));
  }, [dispatch, page]);

  return (
    <div>
      <div className="admin-head">
        <div><h2>Carts</h2><p className="muted">What customers are holding right now. Carts are saved on the server.</p></div>
      </div>
      <div className="card">
        <ErrorNote error={error} />
        {!loaded ? <Spinner /> : items.length === 0 ? (
          <Empty title="No active carts" hint="Carts show up here once a customer adds something." />
        ) : (
          <div className="cart-admin-list">
            {items.map((c) => (
              <div key={c.user._id} className="cart-admin">
                <button className="cart-admin-head" onClick={() => setOpen(open === c.user._id ? '' : c.user._id)}>
                  <div className="user-cell">
                    <div className="avatar sm">{c.user.name[0].toUpperCase()}</div>
                    <div><strong>{c.user.name}</strong><div className="muted small">{c.user.email}</div></div>
                  </div>
                  <span className="muted small">{c.itemCount} item{c.itemCount === 1 ? '' : 's'}</span>
                  <strong>{money(c.total)}</strong>
                  <span className="muted small">{dateTime(c.updatedAt)}</span>
                  <span className="chev">{open === c.user._id ? '▾' : '▸'}</span>
                </button>
                {open === c.user._id && (
                  <div className="cart-admin-body">
                    {c.items.map((i) => (
                      <div key={i.product} className="sum-item">
                        <ProductThumb name={i.name} size="xs" image={i.image} />
                        <div><strong>{i.name}</strong><span className="muted small">{i.sku} · {money(i.unitPrice)} each</span></div>
                        <span>x {i.quantity}</span>
                        <strong>{money(i.lineTotal)}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <Pager meta={meta} onPage={setPage} />
      </div>
    </div>
  );
}
