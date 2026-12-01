import { ORDER_STEPS } from '../constants';
import { dateTime } from '../utils/format';
import { cn } from '../utils/cn';

const STEP_TEXT = {
  pending: 'Order placed',
  confirmed: 'Order confirmed by the store',
  processing: 'Being packed',
  shipped: 'Handed to the courier',
  delivered: 'Delivered',
  cancelled: 'Order cancelled',
};

const whenOf = (history, status) => {
  const hit = (history || []).filter((h) => h.status === status).at(-1);
  return hit ? hit.changedAt : null;
};

export function OrderProgress({ status, history }) {
  if (status === 'cancelled') {
    const at = whenOf(history, 'cancelled');
    return <div className="my-3.5 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">This order was cancelled{at ? ` on ${dateTime(at)}` : ''}.</div>;
  }
  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="mt-5 mb-3.5 flex">
      {ORDER_STEPS.map((s, i) => {
        const at = whenOf(history, s);
        return (
          <li
            key={s}
            className={cn(
              "relative min-w-0 flex-1 text-center text-xs text-muted capitalize before:absolute before:top-[7px] before:-left-1/2 before:h-[3px] before:w-full before:bg-line before:content-[''] first:before:hidden max-[720px]:text-[10.5px] max-[720px]:before:top-1.5 max-[380px]:text-[9.5px]",
              i <= current && 'font-semibold text-primary before:bg-primary'
            )}
          >
            <span
              className={cn(
                'relative z-[1] mx-auto mb-1.5 block size-[17px] rounded-full border-[3px] border-line bg-white max-[720px]:size-3.5',
                i <= current && 'border-primary bg-primary',
                i === current && 'ring-4 ring-primary-soft'
              )}
            />
            {s}
            {at && <small className="mt-0.5 block text-[11px] font-medium text-muted normal-case max-[520px]:hidden">{dateTime(at).split(',')[0]}</small>}
          </li>
        );
      })}
    </ol>
  );
}

export function OrderTimeline({ history, viewer = 'customer' }) {
  const items = [...(history || [])].reverse();
  if (!items.length) return null;
  const who = (by) => {
    if (!by) return '';
    if (by === viewer) return viewer === 'customer' ? 'by you' : 'by admin';
    return by === 'admin' ? 'by the store' : 'by the customer';
  };
  return (
    <ol className="mt-2 grid gap-0">
      {items.map((h, i) => (
        <li
          key={`${h.status}-${h.changedAt}`}
          className="relative grid grid-cols-[18px_1fr] gap-2.5 pb-3.5 text-sm before:absolute before:top-4 before:bottom-0 before:left-1.5 before:w-0.5 before:bg-line before:content-[''] last:before:hidden"
        >
          <span
            className={cn(
              'relative z-[1] mt-[3px] size-3.5 rounded-full',
              h.status === 'cancelled' ? 'bg-danger' : i === 0 ? 'bg-primary ring-4 ring-primary-soft' : 'bg-slate-300'
            )}
          />
          <div>
            <strong className="capitalize">{h.status}</strong>
            <span className="text-muted"> · {STEP_TEXT[h.status]}{who(h.by) ? ` ${who(h.by)}` : ''}</span>
            <div className="text-[12.5px] text-muted">{dateTime(h.changedAt)}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
