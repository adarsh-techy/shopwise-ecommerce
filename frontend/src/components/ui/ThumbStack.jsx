import { ProductThumb } from './ui.jsx';
import { cn } from '@/utils/cn';

export default function ThumbStack({ items, total, max = 3, size = 'size-8' }) {
  const shown = items.slice(0, max);
  const more = (total ?? items.length) - shown.length;
  return (
    <span className="flex shrink-0 items-center" aria-label={`${total ?? items.length} product${(total ?? items.length) === 1 ? '' : 's'}`}>
      {shown.map((it, i) => (
        <span key={`${it.name}-${i}`} title={it.name} className={cn('overflow-hidden rounded-lg bg-white ring-2 ring-white', i > 0 && '-ml-2.5')}>
          <ProductThumb name={it.name || 'Product'} image={it.image} size="xs" className={cn(size, 'rounded-lg')} iconClassName="size-[55%]" />
        </span>
      ))}
      {more > 0 && (
        <span className={cn('-ml-2.5 grid place-items-center rounded-lg bg-slate-100 text-[11px] font-bold text-slate-600 ring-2 ring-white', size)}>+{more}</span>
      )}
    </span>
  );
}
