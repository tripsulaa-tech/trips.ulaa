// Replaces the browser's own "Please fill out this field" bubble with one in the app's style.
// The validation rules (required, type="email", pattern …) stay exactly as they are.
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

let close: (() => void) | null = null;

function show(field: Field) {
  const tip = document.createElement('div');
  tip.id = 'form-error-popup';
  tip.setAttribute('role', 'alert');
  tip.textContent = field.validationMessage;
  tip.className = 'fixed z-(--z-toast) max-w-[calc(100%-2rem)] rounded-md bg-dark px-3 py-2 text-xs font-medium text-white shadow-warm-lg';
  document.body.appendChild(tip);

  const place = () => {
    const box = field.getBoundingClientRect();
    tip.style.left = `${Math.max(16, Math.min(box.left, window.innerWidth - tip.offsetWidth - 16))}px`;
    tip.style.top = `${box.bottom + 6}px`;
  };
  field.setAttribute('aria-invalid', 'true');
  field.scrollIntoView({ block: 'center' });
  field.focus({ preventScroll: true });
  place();

  const done = () => {
    tip.remove();
    field.removeAttribute('aria-invalid');
    ['input', 'change', 'blur'].forEach(type => field.removeEventListener(type, done));
    window.removeEventListener('scroll', place, true);
    window.removeEventListener('resize', place);
    close = null;
  };
  ['input', 'change', 'blur'].forEach(type => field.addEventListener(type, done));
  window.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
  close = done;
}

export function installValidationPopups(): void {
  let pending = false;
  // "invalid" does not bubble, so listen while capturing. It fires once per bad field; only the first is shown.
  document.addEventListener('invalid', e => {
    e.preventDefault();
    if (pending) return;
    pending = true;
    const field = e.target as Field;
    queueMicrotask(() => { pending = false; });
    close?.();
    show(field);
  }, true);
}
