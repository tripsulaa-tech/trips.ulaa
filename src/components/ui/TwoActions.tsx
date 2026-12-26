import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import ActionsMenu, { type ActionMenuItem } from './ActionsMenu';
import Button from './Button';

// The admin / sales rule for action rows: at most two buttons on show, everything else
// inside one "⋯" menu. Wrap the row's buttons in this; an ActionsMenu already among
// them is merged into the same menu, so a row never gets two. A text-button row with
// only one button gets a second one, taken from that menu.
type Props = {
  children?: ReactNode; onClick?: (e: unknown) => void; href?: string; disabled?: boolean;
  title?: string; 'aria-label'?: string; items?: ActionMenuItem[]; className?: string;
};

const flatten = (nodes: ReactNode): ReactNode[] => Children.toArray(nodes).flatMap(n =>
  isValidElement<Props>(n) && n.type === Fragment ? flatten(n.props.children) : [n]);

const textOf = (node: ReactNode): string => Children.toArray(node).map(n =>
  typeof n === 'string' || typeof n === 'number' ? String(n)
    : isValidElement<Props>(n) ? textOf(n.props.children) : '').join('').trim();

const iconOf = (node: ReactNode): ActionMenuItem['icon'] => {
  for (const n of Children.toArray(node)) {
    if (!isValidElement<Props>(n)) continue;
    if (typeof n.type !== 'string' && n.type !== Fragment && !n.props.children) return n.type as ActionMenuItem['icon'];
    const inner = iconOf(n.props.children);
    if (inner) return inner;
  }
  return undefined;
};

function toItem({ props }: ReactElement<Props>): ActionMenuItem {
  const label = textOf(props.children) || props.title || props['aria-label'] || 'Action';
  return {
    label, icon: iconOf(props.children), disabled: props.disabled, title: props.title,
    danger: /delete|remove|reject/i.test(label),
    onClick: () => {
      props.onClick?.({ preventDefault() {}, stopPropagation() {} });
      if (props.href) window.open(props.href, props.href.startsWith('http') ? '_blank' : '_self', 'noopener,noreferrer');
    },
  };
}

// `footer`: dialog footers (Cancel + Save / Send) keep their own two styles. See DESIGN_RULES.md.
export default function TwoActions({ children, footer = false }: { children: ReactNode; footer?: boolean }) {
  const shown: ReactNode[] = [];
  const extra: ActionMenuItem[] = [];
  let count = 0;
  let menuDisabled = false;
  for (const node of flatten(children)) {
    if (isValidElement<Props>(node) && node.type === ActionsMenu) {
      extra.push(...(node.props.items ?? []).filter(i => !i.hidden));
      menuDisabled ||= !!node.props.disabled;
    }
    else if (isValidElement<Props>(node) && (node.props.onClick || node.props.href) && ++count > 2) extra.push(toItem(node));
    else shown.push(node);
  }
  // A text-button row always shows two when there are two to show, so a menu never holds
  // a lone second option. Safe items are picked before delete / cancel / reject ones.
  const isButton = (n: ReactNode): n is ReactElement<Props> => isValidElement<Props>(n) && n.type === Button;
  const first = shown.find(isButton);
  if (first && count === 1 && extra.length) {
    const safe = extra.findIndex(i => !i.danger && !i.disabled);
    const [item] = extra.splice(Math.max(safe, 0), 1);
    shown.splice(shown.indexOf(first) + 1, 0, (
      <Button key="promoted" variant="outline" size="sm" className={first.props.className} disabled={menuDisabled || item.disabled || first.props.disabled} title={item.title} onClick={item.onClick}>
        {item.icon && <item.icon size={14} aria-hidden="true" />} <span className="truncate">{item.label}</span>
      </Button>
    ));
  }
  // Of two, one is filled and the other is not; a button on its own is filled. The filled one is the positive action.
  const buttons = shown.filter(isButton);
  const filled = buttons.find(n => !/not interested|delete|remove|reject|cancel|clear/i.test(textOf(n.props.children))) ?? buttons[0];
  const row = !footer && (buttons.length > 1 || (shown.length === 1 && !extra.length))
    ? shown.map(n => isButton(n)
      ? cloneElement(n as ReactElement<{ variant: string }>, { variant: n === filled ? 'primary' : 'outline' })
      : n)
    : shown;
  return <>{row}<ActionsMenu size="lg" items={extra} /></>;
}
