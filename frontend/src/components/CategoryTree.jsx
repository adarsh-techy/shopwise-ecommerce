import { useEffect, useState } from 'react';

function Node({ node, selected, onSelect, depth }) {
  const hasKids = node.children.length > 0;
  const containsSelected = (n) => n._id === selected || n.children.some(containsSelected);
  const [open, setOpen] = useState(() => containsSelected(node));

  // keep the branch open when something inside it gets selected
  useEffect(() => {
    if (containsSelected(node)) setOpen(true);
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <li>
      <div className={`tree-row ${selected === node._id ? 'active' : ''}`} style={{ paddingLeft: 8 + depth * 14 }}>
        <button
          className={`tree-toggle ${hasKids ? '' : 'invisible'}`}
          onClick={() => setOpen(!open)}
          aria-label="Toggle"
        >
          {open ? '▾' : '▸'}
        </button>
        <button className="tree-label" onClick={() => onSelect(node._id)}>
          {node.name}
        </button>
      </div>
      {hasKids && open && (
        <ul>
          {node.children.map((c) => (
            <Node key={c._id} node={c} selected={selected} onSelect={onSelect} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function CategoryTree({ tree, selected, onSelect }) {
  return (
    <ul className="tree">
      <li>
        <div className={`tree-row ${!selected ? 'active' : ''}`} style={{ paddingLeft: 8 }}>
          <span className="tree-toggle invisible">▸</span>
          <button className="tree-label" onClick={() => onSelect('')}>
            All products
          </button>
        </div>
      </li>
      {tree.map((n) => (
        <Node key={n._id} node={n} selected={selected} onSelect={onSelect} depth={0} />
      ))}
    </ul>
  );
}

// flat list with indentation, for <select> dropdowns
export function flattenTree(tree, depth = 0, out = []) {
  for (const n of tree) {
    out.push({ _id: n._id, name: n.name, depth });
    flattenTree(n.children, depth + 1, out);
  }
  return out;
}
