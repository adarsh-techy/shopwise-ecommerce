const LEVELS = [
  { label: 'Main category', text: 'text-blue-700', faded: 'text-blue-400', chip: 'bg-blue-50 text-blue-700', chipStrong: 'bg-blue-100 text-blue-800', dot: 'bg-blue-500', input: 'focus:border-blue-500 focus:ring-blue-500/15', badge: 'bg-blue-50 text-blue-700 ring-blue-200' },
  { label: 'Subcategory', text: 'text-violet-700', faded: 'text-violet-400', chip: 'bg-violet-50 text-violet-700', chipStrong: 'bg-violet-100 text-violet-800', dot: 'bg-violet-500', input: 'focus:border-violet-500 focus:ring-violet-500/15', badge: 'bg-violet-50 text-violet-700 ring-violet-200' },
  { label: 'Sub-subcategory', text: 'text-emerald-700', faded: 'text-emerald-400', chip: 'bg-emerald-50 text-emerald-700', chipStrong: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500', input: 'focus:border-emerald-500 focus:ring-emerald-500/15', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
];

export const CATEGORY_LEVELS = LEVELS;
export const levelOf = (depth) => LEVELS[Math.max(0, Math.min(depth, LEVELS.length - 1))];
