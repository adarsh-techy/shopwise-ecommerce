import { FiChevronDown, FiChevronRight } from 'react-icons/fi';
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
      <div className="mb-[22px] flex items-start justify-between gap-5 max-md:flex-wrap">
        <div><h2 className="text-[26px] max-md:text-[22px]">Carts</h2><p className="mt-1 mb-0 text-muted">What customers are holding right now. Carts are saved on the server.</p></div>
      </div>
      <div className="card">
        <ErrorNote error={error} />
        {!loaded ? <Spinner /> : items.length === 0 ? (
          <Empty title="No active carts" hint="Carts show up here once a customer adds something." />
        ) : (
          <div className="grid">
            {items.map((c) => (
              <div key={c.user._id} className="border-b border-line last:border-b-0">
                <button className="grid w-full grid-cols-[1.6fr_0.7fr_0.8fr_1.2fr_24px] items-center gap-3 bg-transparent px-1.5 py-3.5 text-left hover:bg-slate-50 max-md:grid-cols-[1fr_auto]" onClick={() => setOpen(open === c.user._id ? '' : c.user._id)}>
                  <div className="flex items-center gap-3 text-left">
                    <div className="avatar avatar-sm">{c.user.name[0].toUpperCase()}</div>
                    <div><strong>{c.user.name}</strong><div className="text-[12.5px] text-muted">{c.user.email}</div></div>
                  </div>
                  <span className="text-[12.5px] text-muted">{c.itemCount} item{c.itemCount === 1 ? '' : 's'}</span>
                  <strong className="max-md:hidden">{money(c.total)}</strong>
                  <span className="text-[12.5px] text-muted max-md:hidden">{dateTime(c.updatedAt)}</span>
                  <span>{open === c.user._id ? <FiChevronDown size={16} /> : <FiChevronRight size={16} />}</span>
                </button>
                {open === c.user._id && (
                  <div className="pt-1 pr-1.5 pb-3.5 pl-[46px] max-md:pl-1.5">
                    {c.items.map((i) => (
                      <div key={i.product} className="flex items-center gap-3 py-2">
                        <ProductThumb name={i.name} size="xs" image={i.image} />
                        <div className="min-w-0 flex-1"><strong className="block text-sm text-ink">{i.name}</strong><span className="text-[12.5px] text-muted">{i.sku} · {money(i.unitPrice)} each</span></div>
                        <span>x {i.quantity}</span>
                        <strong className="block text-sm text-ink">{money(i.lineTotal)}</strong>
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
