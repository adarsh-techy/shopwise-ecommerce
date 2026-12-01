import { FiCheck, FiX } from 'react-icons/fi';
import { cn } from '../utils/cn';

const LEVELS = [
  ['Too weak', 'bg-rose-500', 'text-rose-600'],
  ['Weak', 'bg-rose-500', 'text-rose-600'],
  ['Fair', 'bg-amber-500', 'text-amber-600'],
  ['Good', 'bg-lime-500', 'text-lime-700'],
  ['Strong', 'bg-emerald-500', 'text-emerald-600'],
  ['Very strong', 'bg-emerald-600', 'text-emerald-700'],
];

export function strengthOf(pw) {
  if (!pw) return null;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (pw.length < 8) score = Math.min(score, 1);
  const [label, bar, text] = LEVELS[score];
  return { score, label, bar, text };
}

export function StrengthBar({ password }) {
  const s = strengthOf(password);
  if (!s) return null;
  return (
    <div className="-mt-2 mb-3.5">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= s.score ? s.bar : 'bg-slate-200')} />)}
      </div>
      <p className={cn('mt-1 mb-0 text-[12px] font-semibold', s.text)}>{s.label}</p>
    </div>
  );
}

export function passwordRules({ current, password, confirm }) {
  const rules = [
    { key: 'length', label: 'At least 8 characters', ok: password.length >= 8, required: true },
    { key: 'mix', label: 'Letters and numbers (recommended)', ok: /[A-Za-z]/.test(password) && /\d/.test(password) },
    { key: 'differs', label: 'Different from the current password', ok: password.length > 0 && password !== current, required: true },
    { key: 'match', label: 'Both new passwords match', ok: confirm.length > 0 && password === confirm, required: true },
  ];
  return { rules, ok: rules.every((r) => !r.required || r.ok) };
}

export function RuleList({ rules }) {
  return (
    <ul className="mt-0 mb-4 grid list-none gap-1.5 rounded-xl bg-slate-50 p-3">
      {rules.map((r) => (
        <li key={r.key} className={cn('flex items-center gap-2 text-[12.5px]', r.ok ? 'text-emerald-700' : 'text-muted')}>
          <span className={cn('grid size-4 place-items-center rounded-full', r.ok ? 'bg-emerald-100' : 'bg-slate-100')}>{r.ok ? <FiCheck size={10} /> : <FiX size={10} />}</span>
          {r.label}
        </li>
      ))}
    </ul>
  );
}
