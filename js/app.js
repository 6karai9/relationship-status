import { STATUSES, getStatus, iconSVG, sparkleLayers } from './status.js?v=4';
import { getUser, setStatus, setAvatar, subscribe, canEdit, getMode, startLocal } from './state.js?v=4';
import { openSheet, closeSheet } from './modal.js?v=4';
import * as remote from './supabase.js?v=4';

const USERS = [
  { id: 'me', label: 'Me' },
  { id: 'partner', label: 'Partner' },
];

const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>';
const PLACEHOLDER = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <defs><linearGradient id="phg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2440"/><stop offset="1" stop-color="#17142a"/></linearGradient></defs>
  <rect width="100" height="100" fill="url(#phg)"/>
  <circle cx="50" cy="40" r="17" fill="#4a4262"/>
  <path d="M16 96c3-20 17-31 34-31s31 11 34 31z" fill="#4a4262"/>
</svg>`;

const escapeAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const live = document.getElementById('live');
const fileInput = document.getElementById('avatar-input');
let avatarTarget = null;

/* ---------- Rendering ---------- */

function panelMarkup(u) {
  return `
    <h2 class="sr-only" id="${u.id}-name">${u.label}</h2>
    <button class="avatar" type="button" data-action="avatar"></button>
    <div class="icon-wrap"></div>
    <div class="info">
      <span class="info-line" aria-hidden="true"></span>
      <div class="info-text">
        <p class="info-num" aria-hidden="true"></p>
        <p class="info-title"></p>
        <p class="sr-only waiting"></p>
      </div>
    </div>
    <button class="change-btn" type="button" data-action="status" aria-haspopup="dialog">
      <span>Change status</span>${CHEVRON}
    </button>`;
}

function renderAvatar(panel, u, user) {
  const btn = panel.querySelector('.avatar');
  const editable = canEdit(u.id);
  const img = user.avatar_src
    ? `<img src="${escapeAttr(user.avatar_src)}" alt="">`
    : PLACEHOLDER;
  let badge = '';
  if (user.avatar_src) badge = '<span class="avatar-badge" aria-hidden="true"></span>';
  else if (editable) badge = `<span class="avatar-badge is-add" aria-hidden="true">${PLUS}</span>`;
  btn.innerHTML = `<span class="avatar-img">${img}</span>${badge}`;
  btn.disabled = !editable;
  btn.setAttribute('aria-label', editable
    ? (user.avatar_src ? `${u.label}: change photo` : `${u.label}: add photo`)
    : `${u.label}: photo`);
}

function renderStatus(panel, u, user, animate) {
  const s = getStatus(user.status);
  panel.dataset.status = s.id;
  panel.classList.toggle('is-waiting', !user.joined);
  panel.classList.toggle('is-readonly', !canEdit(u.id));
  panel.querySelector('.change-btn').hidden = !canEdit(u.id);
  panel.querySelector('.waiting').textContent = user.joined ? '' : `${u.label} has not signed in yet`;
  const wrap = panel.querySelector('.icon-wrap');
  const layers = s.icon === 'sparkling' ? sparkleLayers() : { back: '', front: '' };
  wrap.innerHTML =
    '<div class="heart-floor" aria-hidden="true"></div>' +
    layers.back +
    `<div class="icon-motion" data-anim="${s.icon}">${iconSVG(s.id, { label: s.title })}</div>` +
    layers.front;
  panel.querySelector('.info-num').textContent = s.num;
  panel.querySelector('.info-title').textContent = s.title;
  panel.querySelector('.info-text').setAttribute('aria-label', `Status ${s.num}: ${s.title}`);
  panel.querySelector('.change-btn').setAttribute('aria-label', `Change status for ${u.label}. Current: ${s.title}`);
  if (animate) {
    const info = panel.querySelector('.info');
    for (const el of [wrap, info]) {
      el.classList.remove('is-entering');
      void el.offsetWidth;
      el.classList.add('is-entering');
    }
  }
}

function renderPanel(u, animate = false) {
  const panel = document.querySelector(`.panel[data-user="${u.id}"]`);
  const user = getUser(u.id);
  if (!panel || !user) return;
  renderAvatar(panel, u, user);
  renderStatus(panel, u, user, animate);
}

let mounted = false;
function mount() {
  if (mounted) return;
  mounted = true;
  const app = document.getElementById('app');
  app.innerHTML = USERS.map((u) =>
    `<section class="panel" data-user="${u.id}" aria-labelledby="${u.id}-name">${panelMarkup(u)}</section>`
  ).join('');
  USERS.forEach((u) => renderPanel(u));

  app.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const u = USERS.find((x) => x.id === btn.closest('.panel').dataset.user);
    if (btn.dataset.action === 'status') openStatusSheet(u);
    if (btn.dataset.action === 'avatar') onAvatarTap(u);
  });

  const prev = Object.fromEntries(USERS.map((u) => [u.id, getUser(u.id)?.status]));
  subscribe((userId) => {
    const u = USERS.find((x) => x.id === userId);
    if (!u) return;
    const changed = prev[userId] !== getUser(userId)?.status;
    prev[userId] = getUser(userId)?.status;
    renderPanel(u, changed);
  });
}

/* ---------- Status sheet ---------- */

function openStatusSheet(u) {
  const current = getUser(u.id).status;
  openSheet({
    title: 'Change status',
    initialFocus: '[aria-checked="true"]',
    render(body) {
      body.innerHTML = `<div class="sheet-list" role="radiogroup" aria-label="Status for ${u.label}">
        ${STATUSES.map((s) => `
          <button type="button" class="option" role="radio" data-status="${s.id}"
            aria-checked="${s.id === current}" tabindex="${s.id === current ? 0 : -1}"
            aria-label="${s.num} ${s.title}">
            ${iconSVG(s.id, { className: 'option-icon', withSparkles: true })}
            <span class="option-text" aria-hidden="true">
              <span class="option-num">${s.num}</span>
              <span class="option-title">${s.title}</span>
            </span>
            <span class="option-check" aria-hidden="true">${CHECK}</span>
          </button>`).join('')}
      </div>`;

      const list = body.querySelector('.sheet-list');
      const opts = [...list.querySelectorAll('.option')];

      list.addEventListener('click', (e) => {
        const opt = e.target.closest('.option');
        if (!opt) return;
        choose(opt);
      });

      list.addEventListener('keydown', (e) => {
        const i = opts.indexOf(document.activeElement);
        if (i < 0) return;
        let n = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = (i + 1) % opts.length;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = (i - 1 + opts.length) % opts.length;
        if (n === null) return;
        e.preventDefault();
        opts.forEach((o, k) => (o.tabIndex = k === n ? 0 : -1));
        opts[n].focus();
      });

      let done = false;
      function choose(opt) {
        if (done) return;
        done = true;
        const id = Number(opt.dataset.status);
        opts.forEach((o) => {
          o.setAttribute('aria-checked', String(o === opt));
          o.tabIndex = o === opt ? 0 : -1;
        });
        // brief beat so the selection indicator animates, then save + close
        setTimeout(async () => {
          closeSheet();
          const res = await setStatus(u.id, id);
          announce(res.ok ? `${u.label}: ${getStatus(id).title}` : res.message, !res.ok);
        }, 220);
      }
    },
  });
}

/* ---------- Avatar upload (Phase 1: local, resized, stored in localStorage) ---------- */

function onAvatarTap(u) {
  if (!canEdit(u.id)) return;
  avatarTarget = u;
  const hasPhoto = Boolean(getUser(u.id).avatar_src);
  const remoteMode = getMode() === 'remote';
  if (!hasPhoto && !remoteMode) {
    fileInput.value = '';
    fileInput.click();
    return;
  }
  openSheet({
    title: 'Profile photo',
    render(body) {
      body.innerHTML = `<div class="sheet-list">
        <button type="button" class="action" data-a="pick">${hasPhoto ? 'Choose new photo' : 'Choose photo'}</button>
        ${hasPhoto ? '<button type="button" class="action is-danger" data-a="remove">Remove photo</button>' : ''}
        ${remoteMode ? '<button type="button" class="action is-quiet" data-a="signout">Sign out</button>' : ''}
      </div>`;
      body.addEventListener('click', async (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (a === 'pick') {
          fileInput.value = '';
          fileInput.click(); // must stay inside the tap handler for iOS
          closeSheet();
        }
        if (a === 'remove') {
          closeSheet();
          const res = await setAvatar(u.id, null);
          announce(res.ok ? `${u.label}: photo removed` : res.message, !res.ok);
        }
        if (a === 'signout') {
          closeSheet();
          await remote.signOut();
          location.reload();
        }
      });
    },
  });
}

const MAX_ORIGINAL = 5 * 1024 * 1024; // GIF/WebP/PNG(APNG) kept as-is so animation survives, up to 5 MB

/** Any image works. Animated-capable formats are uploaded untouched; bigger ones and photos are cropped and resized. */
async function prepareAvatar(file) {
  if (['image/gif', 'image/webp', 'image/png'].includes(file.type) && file.size <= MAX_ORIGINAL) return file;
  return toSquare(file, file.type === 'image/png' ? 'image/png' : 'image/jpeg');
}

async function toSquare(file, type, size = 384) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), type, 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  const u = avatarTarget;
  if (!file || !u) return;
  let blob;
  try {
    blob = await prepareAvatar(file);
  } catch {
    announce('This image could not be opened. Try a GIF, PNG or JPEG.', true);
    return;
  }
  const res = await setAvatar(u.id, blob);
  announce(res.message || `${u.label}: photo updated`, !res.ok || Boolean(res.message));
});

/* ---------- Notices ---------- */

const toast = document.getElementById('toast');
let toastTimer = 0;
function announce(text, visible = false) {
  if (!text) return;
  live.textContent = text;
  if (!visible) return;
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 4000);
}

/* ---------- Sign-in (only when Supabase is configured) ---------- */

const shell = document.getElementById('shell');
const auth = document.getElementById('auth');

function showAuth(message = '') {
  shell.hidden = true;
  auth.hidden = false;
  const emailForm = document.getElementById('auth-email');
  const sentBox = document.getElementById('auth-sent-box');
  const msg = document.getElementById('auth-msg');
  const emailIn = document.getElementById('auth-email-input');
  msg.textContent = message;

  const busy = (on) => emailForm.querySelectorAll('button, input').forEach((el) => (el.disabled = on));

  emailForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = emailIn.value.trim().toLowerCase();
    if (!email) return;
    busy(true);
    msg.textContent = '';
    try {
      await remote.sendCode(email);
      document.getElementById('auth-sent').textContent = email;
      emailForm.hidden = true;
      sentBox.hidden = false;
    } catch (err) {
      msg.textContent = err?.status === 429 ? 'Too many sign-in e-mails were sent recently. Wait up to an hour and try again.' : 'Could not send the link. Check the e-mail and try again.';
    } finally {
      busy(false);
    }
  };

  document.getElementById('auth-back').onclick = () => {
    sentBox.hidden = true;
    emailForm.hidden = false;
    msg.textContent = '';
    emailIn.focus();
  };
}

async function enterRemote(session) {
  try {
    await remote.startRemote(session);
  } catch (err) {
    if (err?.code === 'NOT_MEMBER') {
      await remote.signOut();
      showAuth('This e-mail is not on the list for this page.');
    } else if (err instanceof TypeError || !navigator.onLine) {
      showAuth('Could not connect. Check your internet and try again.');
    } else {
      showAuth(`The server refused the request${err?.code ? ` (${err.code})` : ''}: ${err?.message || 'unknown error'}`);
    }
    return;
  }
  auth.hidden = true;
  shell.hidden = false;
  mount();
}

/* ---------- Background stars ---------- */

function makeStars(count = 34) {
  const host = document.querySelector('.bg');
  if (!host) return;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tints = ['#ffffff', '#ffffff', '#E9D8FF', '#FFD6EC', '#FFE7C2'];
  const html = Array.from({ length: count }, () => {
    const size = (1 + rnd() * 2).toFixed(1);
    const big = rnd() > 0.82;
    return `<i class="star${big ? ' is-big' : ''}" style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 88).toFixed(1)}%;` +
      `--s:${big ? (Number(size) + 1.5).toFixed(1) : size}px;--c:${tints[Math.floor(rnd() * tints.length)]};` +
      `--d:${(3 + rnd() * 4).toFixed(1)}s;--delay:-${(rnd() * 6).toFixed(1)}s"></i>`;
  }).join('');
  host.insertAdjacentHTML('beforeend', `<div class="stars">${html}</div>`);
}
makeStars();

/* Parallax: sparkle layers follow the pointer a little (desktop / trackpad) */
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let raf = 0;
  window.addEventListener('pointermove', (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const root = document.documentElement.style;
      root.setProperty('--tx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
      root.setProperty('--ty', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
    });
  }, { passive: true });
}

/* ---------- Start ---------- */

async function boot() {
  if (!remote.isEnabled) {
    startLocal();
    mount();
    return;
  }
  document.documentElement.classList.add('is-remote');
  // An expired or reused link comes back with an error in the address
  const params = new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
  const linkError = params.get('error_description');
  if (linkError) history.replaceState(null, '', location.pathname);
  let session = null;
  try { session = await remote.getSession(); } catch { /* offline or SDK blocked */ }
  if (session) await enterRemote(session);
  else showAuth(linkError ? 'This sign-in link has expired or was already used. Request a new one.' : '');
}

boot();
