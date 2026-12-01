import { FiChevronDown, FiChevronRight } from 'react-icons/fi';
import { useEffect, useState } from 'react';
import { cn } from '../utils/cn';
import { levelOf } from '../utils/categoryLevel';

const row = (active) => cn('flex items-center rounded-lg', active ? 'bg-primary-soft' : 'hover:bg-slate-50');
const TOGGLE = 'inline-grid w-5 cursor-pointer place-items-center border-0 bg-transparent px-0 py-1.5 text-xs text-muted';
const label = (active, depth) => cn('flex-1 cursor-pointer border-0 bg-transparent px-1 py-[7px] text-left text-sm text-body', depth != null && cn('font-medium', levelOf(depth).text), active && 'font-bold text-primary');

const COUNT = 'ml-1 shrink-0 rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums';

function Node({ node, selected, onSelect, depth, counts }) {
  const hasKids = node.children.length > 0;
  const containsSelected = (n) => n._id === selected || n.children.some(containsSelected);
  const [open, setOpen] = useState(() => containsSelected(node));

  useEffect(() => {
    if (containsSelected(node)) setOpen(true);
  }, [selected]);

  return (
    <li>
      <div className={row(selected === node._id)} style={{ paddingLeft: 8 + depth * 14 }}>
        <button
          className={cn(TOGGLE, !hasKids && 'invisible')}
          onClick={() => setOpen(!open)}
          aria-label="Toggle"
        >
          {open ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
        </button>
        <button className={cn(label(selected === node._id, depth), 'flex min-w-0 items-center justify-between')} onClick={() => onSelect(node._id)}>
          <span className="truncate">{node.name}</span>
          {counts && <span className={cn(COUNT, selected === node._id ? 'bg-white text-primary' : 'bg-slate-100 text-slate-500')}>{node.totalProducts}</span>}
        </button>
      </div>
      {hasKids && open && (
        <ul>
          {node.children.map((c) => (
            <Node key={c._id} node={c} selected={selected} onSelect={onSelect} depth={depth + 1} counts={counts} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function CategoryTree({ tree, selected, onSelect, counts = false }) {
  return (
    <ul>
      <li>
        <div className={row(!selected)} style={{ paddingLeft: 8 }}>
          <span className={cn(TOGGLE, 'invisible')}><FiChevronRight size={14} /></span>
          <button className={cn(label(!selected), 'flex min-w-0 items-center justify-between')} onClick={() => onSelect('')}>
            <span className="truncate">All products</span>
            {counts && <span className={cn(COUNT, !selected ? 'bg-white text-primary' : 'bg-slate-100 text-slate-500')}>{tree.reduce((n, c) => n + (c.totalProducts || 0), 0)}</span>}
          </button>
        </div>
      </li>
      {tree.map((n) => (
        <Node key={n._id} node={n} selected={selected} onSelect={onSelect} depth={0} counts={counts} />
      ))}
    </ul>
  );
}

export function pathTo(tree, id, trail = []) {
  for (const n of tree) {
    const next = [...trail, n];
    if (n._id === id) return next;
    const found = pathTo(n.children, id, next);
    if (found) return found;
  }
  return null;
}

export function CategoryPicker({ tree, value, onChange, placeholder = 'Select a category', subLabel = (p) => `Any ${p.name} (optional)`, hint = true }) {
  const path = (value && pathTo(tree, value)) || [];
  const levels = [{ options: tree, selected: path[0] }];
  path.forEach((n, i) => {
    if (n.children.length) levels.push({ options: n.children, selected: path[i + 1], parent: n });
  });
  return (
    <div className="grid gap-2">
      {levels.map(({ options, selected, parent }, i) => (
        <select
          key={parent?._id || 'root'}
          className={cn(i > 0 && 'ml-3.5 w-[calc(100%-14px)]')}
          value={selected?._id || ''}
          onChange={(e) => onChange(e.target.value || parent?._id || '')}
          aria-label={parent ? `Subcategory of ${parent.name}` : 'Category'}
        >
          <option value="">{parent ? subLabel(parent) : placeholder}</option>
          {options.map((o) => (
            <option key={o._id} value={o._id}>{o.name}{o.children.length ? ' ›' : ''}</option>
          ))}
        </select>
      ))}
      {hint && path.length > 0 && <small className="field-hint">{path.map((n) => n.name).join(' › ')}</small>}
    </div>
  );
}

export function flattenTree(tree, depth = 0, out = []) {
  for (const n of tree) {
    out.push({ _id: n._id, name: n.name, image: n.image, depth });
    flattenTree(n.children, depth + 1, out);
  }
  return out;
}
