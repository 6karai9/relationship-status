// Store shared by both modes. The UI reads two slots: 'me' (left) and 'partner' (right).
// Each slot: { status: 1–4, avatar_src: string|null, display_name, joined: boolean }
// Writes go through the active adapter: local demo (this file) or Supabase (supabase.js).

const listeners = new Set();
const slots = { me: null, partner: null };
let adapter = null;
let mode = 'local';

export const validStatus = (n) => [1, 2, 3, 4].includes(Number(n));
export const getMode = () => mode;
export const getUser = (slot) => slots[slot];
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const canEdit = (slot) => Boolean(adapter?.canEdit(slot));

/** Changes only this slot's status; the other slot is never touched. */
export const setStatus = (slot, status) =>
  validStatus(status) && canEdit(slot) ? adapter.setStatus(slot, Number(status)) : Promise.resolve({ ok: false });

/** blob = square JPEG to upload, or null to remove the photo. */
export const setAvatar = (slot, blob) =>
  canEdit(slot) ? adapter.setAvatar(slot, blob) : Promise.resolve({ ok: false });

export function setSlot(slot, data) {
  slots[slot] = data ? { ...data } : null;
  listeners.forEach((fn) => fn(slot));
}

export function useAdapter(a, m) {
  adapter = a;
  mode = m;
}

/* ---------- Local demo mode (no Supabase configured) ---------- */

const KEY = 'relationship-status:v1';
const SLOT_TO_ID = { me: 'user_1', partner: 'user_2' };
const DEFAULTS = {
  users: {
    user_1: { display_name: 'Me', avatar_url: null, status: 1 },
    user_2: { display_name: 'Partner', avatar_url: null, status: 4 },
  },
};

function readLocal() {
  const state = JSON.parse(JSON.stringify(DEFAULTS));
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    for (const id of Object.keys(state.users)) {
      const u = saved?.users?.[id];
      if (!u) continue;
      if (validStatus(u.status)) state.users[id].status = Number(u.status);
      if (typeof u.avatar_url === 'string' && u.avatar_url.startsWith('data:image/')) state.users[id].avatar_url = u.avatar_url;
      if (typeof u.display_name === 'string') state.users[id].display_name = u.display_name;
    }
  } catch { /* corrupted or blocked storage: use defaults */ }
  return state;
}

const blobToDataURL = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

export function startLocal() {
  const local = readLocal();
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(local)); return true; } catch { return false; }
  };
  const publish = (slot) => {
    const u = local.users[SLOT_TO_ID[slot]];
    setSlot(slot, { status: u.status, avatar_src: u.avatar_url, display_name: u.display_name, joined: true });
  };

  useAdapter({
    canEdit: () => true, // no sign-in in demo mode
    async setStatus(slot, status) {
      local.users[SLOT_TO_ID[slot]].status = status;
      const ok = persist();
      publish(slot);
      return { ok: true, saved: ok };
    },
    async setAvatar(slot, blob) {
      local.users[SLOT_TO_ID[slot]].avatar_url = blob ? await blobToDataURL(blob) : null;
      const ok = persist();
      publish(slot);
      return ok ? { ok: true } : { ok: true, message: 'Photo shown, but it could not be saved on this device.' };
    },
  }, 'local');

  publish('me');
  publish('partner');
}
