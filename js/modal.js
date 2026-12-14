// iOS-style bottom sheet: overlay, spring slide-up, swipe-down, Esc, focus trap.
const layer = document.getElementById('sheet-layer');
const sheet = layer.querySelector('.sheet');
const overlay = layer.querySelector('.sheet-overlay');
const titleEl = layer.querySelector('#sheet-title');
const body = layer.querySelector('.sheet-body');
const appRoot = document.getElementById('shell');

let returnFocus = null;
let onCloseCb = null;
let openState = false;
let closeTimer = 0;

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const isOpen = () => openState;

export function openSheet({ title, render, initialFocus, onClose } = {}) {
  clearTimeout(closeTimer);
  returnFocus = document.activeElement;
  onCloseCb = onClose || null;
  titleEl.textContent = title || '';
  body.innerHTML = '';
  render?.(body);

  layer.hidden = false;
  layer.classList.remove('is-closing');
  document.documentElement.classList.add('is-locked');
  appRoot.inert = true;
  appRoot.setAttribute('aria-hidden', 'true');
  openState = true;

  sheet.style.transform = '';
  // next frame → transition in
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('is-open')));

  const target = (initialFocus && body.querySelector(initialFocus)) || body.querySelector(FOCUSABLE) || sheet;
  setTimeout(() => target.focus({ preventScroll: true }), 60);
}

export function closeSheet() {
  if (!openState) return;
  openState = false;
  layer.classList.add('is-closing');
  layer.classList.remove('is-open');
  sheet.style.transform = '';
  appRoot.inert = false;
  appRoot.removeAttribute('aria-hidden');
  document.documentElement.classList.remove('is-locked');
  closeTimer = setTimeout(() => {
    layer.hidden = true;
    layer.classList.remove('is-closing');
    body.innerHTML = '';
  }, 300);
  const cb = onCloseCb;
  onCloseCb = null;
  if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
  cb?.();
}

overlay.addEventListener('click', closeSheet);

document.addEventListener('keydown', (e) => {
  if (!openState) return;
  if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
  if (e.key === 'Tab') {
    const items = [...sheet.querySelectorAll(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

// Swipe down to dismiss
{
  let startY = 0, lastY = 0, lastT = 0, velocity = 0, dragging = false, pointerId = null, moved = false;

  sheet.addEventListener('pointerdown', (e) => {
    if (!openState || e.button > 0) return;
    pointerId = e.pointerId;
    startY = lastY = e.clientY;
    lastT = performance.now();
    velocity = 0;
    dragging = false;
    moved = false;
  });

  sheet.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId) return;
    const dy = e.clientY - startY;
    if (!dragging) {
      if (dy > 8 && sheet.scrollTop <= 0) {
        dragging = true;
        moved = true;
        sheet.classList.add('is-dragging');
        try { sheet.setPointerCapture(e.pointerId); } catch {}
      } else return;
    }
    const now = performance.now();
    velocity = (e.clientY - lastY) / Math.max(1, now - lastT);
    lastY = e.clientY;
    lastT = now;
    const y = Math.max(0, dy);
    sheet.style.transform = `translateY(${y}px)`;
    overlay.style.opacity = String(Math.max(0, 1 - y / (sheet.offsetHeight * 1.2)));
  });

  const end = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (!dragging) return;
    dragging = false;
    sheet.classList.remove('is-dragging');
    overlay.style.opacity = '';
    const dy = lastY - startY;
    if (dy > sheet.offsetHeight * 0.28 || velocity > 0.6) closeSheet();
    else sheet.style.transform = '';
  };
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);

  // Swallow the click that ends a drag so it doesn't select an option
  sheet.addEventListener('click', (e) => {
    if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; }
  }, true);
}
