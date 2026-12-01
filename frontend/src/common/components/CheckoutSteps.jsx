import { FiCheck } from 'react-icons/fi';
import { cn } from '../utils/cn';

const STEPS = ['Cart', 'Details', 'Done'];

// where the shopper is in the buying flow: 0 cart, 1 details, 2 order placed
export default function CheckoutSteps({ current }) {
  return (
    <ol className="mb-4 flex items-center gap-2 text-[13px] font-semibold max-xs:text-xs" aria-label="Checkout progress">
      {STEPS.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={now ? 'step' : undefined}>
            <span
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold max-xs:size-5',
                done && 'bg-primary text-white',
                now && 'bg-primary-soft text-primary ring-2 ring-primary',
                !done && !now && 'bg-slate-200 text-slate-500'
              )}
            >
              {done ? <FiCheck size={12} strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn(done || now ? 'text-primary' : 'text-muted')}>{label}</span>
            {i < STEPS.length - 1 && <span className={cn('h-0.5 w-8 rounded-full max-xs:w-4', done ? 'bg-primary' : 'bg-slate-200')} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
