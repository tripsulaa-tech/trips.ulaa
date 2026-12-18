import { Children, Fragment, isValidElement } from 'react';
import type { ReactNode } from 'react';
import Select from './Select';

// Drop-in for a native <select>: same <option> children and onChange(e.target.value),
// rendered with the app's own dropdown.
interface Props {
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  children: ReactNode;
  className?: string;
  required?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
}

function collect(nodes: ReactNode, out: { value: string; label: string }[]) {
  Children.forEach(nodes, n => {
    if (!isValidElement(n)) return;
    const p = n.props as { value?: string; children?: ReactNode };
    if (n.type === Fragment) return collect(p.children, out);
    const label = Children.toArray(p.children).join('');
    out.push({ value: p.value ?? label, label });
  });
}

export default function AppSelect({ value, onChange, children, className = '', disabled, ...rest }: Props) {
  const all: { value: string; label: string }[] = [];
  collect(children, all);
  const blank = all.find(o => o.value === '');
  return (
    <div role="group" aria-label={rest['aria-label']} className={`min-w-[9rem] ${className.split(' ').filter(c => /^(w-|flex-|min-w|max-w)/.test(c)).join(' ')}`}>
      <Select value={value} disabled={disabled} title={rest['aria-label']} placeholder={blank?.label ?? 'Select…'}
        options={all.filter(o => o.value !== '')} onChange={v => onChange({ target: { value: v } })} />
    </div>
  );
}
