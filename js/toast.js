// A small, calm message at the bottom of the screen, optionally with one action (Undo, Refresh).

let current = null;

export function toast(message, { action, onAction, duration = 6000 } = {}) {
  const host = document.getElementById('toasts');
  current?.dismiss();
  const el = document.createElement('div');
  el.className = 'toast glass';
  el.innerHTML = `<span></span>${action ? '<button type="button"></button>' : ''}`;
  el.querySelector('span').textContent = message;
  let timer;
  const dismiss = () => {
    clearTimeout(timer);
    el.classList.add('out');
    setTimeout(() => el.remove(), 400);
    if (current?.el === el) current = null;
  };
  if (action) {
    const b = el.querySelector('button');
    b.textContent = action;
    b.addEventListener('click', () => { dismiss(); onAction?.(); });
  }
  host.appendChild(el);
  if (duration) timer = setTimeout(dismiss, duration);
  current = { el, dismiss };
  return dismiss;
}
