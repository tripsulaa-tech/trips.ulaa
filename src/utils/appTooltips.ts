// Shows every `title="…"` hint in the app's own style instead of the browser's grey tooltip.
// Mouse only: touch screens never show title hints.
export function installAppTooltips(): void {
  let target: Element | null = null;
  let text = '';
  let tip: HTMLDivElement | null = null;
  let timer = 0;

  const hide = () => {
    window.clearTimeout(timer);
    tip?.remove();
    tip = null;
    // Give the title back, unless the page has set a new one in the meantime.
    if (target && !target.hasAttribute('title')) target.setAttribute('title', text);
    target = null;
  };

  const show = () => {
    if (!target?.isConnected) return;
    tip = document.createElement('div');
    tip.setAttribute('role', 'tooltip');
    tip.textContent = text;
    tip.className = 'pointer-events-none fixed z-(--z-toast) max-w-xs break-words rounded-md bg-dark px-3 py-1.5 text-xs font-medium text-white shadow-warm-lg';
    document.body.appendChild(tip);
    const box = target.getBoundingClientRect();
    const left = box.left + box.width / 2 - tip.offsetWidth / 2;
    const below = box.bottom + 6;
    tip.style.left = `${Math.max(8, Math.min(left, window.innerWidth - tip.offsetWidth - 8))}px`;
    tip.style.top = `${below + tip.offsetHeight > window.innerHeight ? box.top - tip.offsetHeight - 6 : below}px`;
  };

  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
    if (target?.contains(e.target) && !e.target.closest('[title]')) return;
    const next = e.target.closest('[title]:not(iframe)');
    if (!next || next === target) return;
    hide();
    text = next.getAttribute('title') ?? '';
    if (!text) return;
    target = next;
    next.removeAttribute('title');
    timer = window.setTimeout(show, 400);
  });
  document.addEventListener('pointerout', e => {
    if (target && !(e.relatedTarget instanceof Node && target.contains(e.relatedTarget))) hide();
  });
  ['pointerdown', 'keydown', 'scroll'].forEach(type => document.addEventListener(type, hide, true));
}
