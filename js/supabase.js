// Supabase: e-mail sign-in, the two rows, Realtime sync and avatar storage.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { setSlot, useAdapter, validStatus } from './state.js';

export const isEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
const TABLE = 'relationship_users';
const BUCKET = 'avatars';
const COLS = 'id, display_name, avatar_url, slot, status, updated_at';

let sb = null;
let me = null;               // auth user
const rows = new Map();      // id -> row
const signed = new Map();    // storage path -> signed URL
const preview = new Map();   // id -> local blob URL while an upload is in flight
let channel = null;

async function client() {
  if (!sb) {
    const { createClient } = await import(SDK);
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return sb;
}

/* ---------- Auth ---------- */

export async function getSession() {
  const c = await client();
  const { data } = await c.auth.getSession();
  return data.session;
}

export async function sendCode(email) {
  const c = await client();
  const { error } = await c.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: location.origin + location.pathname },
  });
  if (error) throw error;
}

export async function verifyCode(email, token) {
  const c = await client();
  const { data, error } = await c.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
  return data.session;
}

export async function signOut() {
  const c = await client();
  if (channel) await c.removeChannel(channel);
  await c.auth.signOut();
}

/* ---------- Data ---------- */

const newer = (a, b) => !b || new Date(a.updated_at) >= new Date(b.updated_at);

async function avatarSrc(row) {
  if (preview.has(row.id)) return preview.get(row.id);
  const path = row.avatar_url;
  if (!path) return null;
  if (signed.has(path)) return signed.get(path);
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 7);
  if (error) return null;
  signed.set(path, data.signedUrl);
  return data.signedUrl;
}

// Fixed columns: slot 1 is always on the left ('me' in the UI), slot 2 on the right ('partner').
const UI_SLOT = { 1: 'me', 2: 'partner' };
const mySlot = () => UI_SLOT[rows.get(me.id)?.slot] || 'me';

async function publish() {
  const view = async (r) => ({
    status: validStatus(r.status) ? r.status : 1,
    avatar_src: await avatarSrc(r),
    display_name: r.display_name,
    joined: true,
  });
  for (const n of [1, 2]) {
    const r = [...rows.values()].find((x) => x.slot === n);
    setSlot(UI_SLOT[n], r ? await view(r) : { status: 1, avatar_src: null, display_name: '', joined: false });
  }
}

async function refresh() {
  const { data, error } = await sb.from(TABLE).select(COLS);
  if (error) throw error;
  let mine = data.find((r) => r.id === me.id);
  if (!mine) {
    const ins = await sb.from(TABLE)
      .insert({ id: me.id, display_name: (me.email || '').split('@')[0].slice(0, 40) })
      .select(COLS).single();
    if (ins.error) {
      if (ins.error.code === '42501') throw Object.assign(new Error('not a member'), { code: 'NOT_MEMBER' });
      throw ins.error;
    }
    mine = ins.data;
  }
  rows.clear();
  for (const r of data) rows.set(r.id, r);
  rows.set(mine.id, mine);
  await publish();
}

function listen() {
  channel = sb.channel('relationship-users')
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, (p) => {
      const r = p.new;
      if (!r?.id || !newer(r, rows.get(r.id))) return;
      rows.set(r.id, r);
      publish();
    })
    .subscribe((state) => {
      // after a dropped connection (e.g. iPhone was locked) catch up on anything missed
      if (state === 'SUBSCRIBED') refresh().catch(() => {});
    });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh().catch(() => {});
  });
}

async function updateMine(patch) {
  const { data, error } = await sb.from(TABLE).update(patch).eq('id', me.id).select(COLS).single();
  if (error) throw error;
  if (newer(data, rows.get(me.id))) rows.set(me.id, data);
  return data;
}

const adapter = {
  canEdit: (slot) => slot === mySlot(),

  async setStatus(slot, status) {
    const prev = rows.get(me.id);
    rows.set(me.id, { ...prev, status });        // optimistic
    publish();
    try {
      await updateMine({ status });               // touches only my row, only the status column
      publish();
      return { ok: true };
    } catch {
      rows.set(me.id, prev);
      publish();
      return { ok: false, message: 'Could not save the status. Check your connection and try again.' };
    }
  },

  async setAvatar(slot, blob) {
    const prev = rows.get(me.id);
    let path = null;
    if (blob) {
      preview.set(me.id, URL.createObjectURL(blob));   // show it right away
      publish();
      const ext = { 'image/gif': 'gif', 'image/webp': 'webp', 'image/png': 'png' }[blob.type] || 'jpg';
      path = `${me.id}/avatar-${Date.now()}.${ext}`;
      const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '3600', upsert: false });
      if (up.error) {
        URL.revokeObjectURL(preview.get(me.id));
        preview.delete(me.id);
        publish();
        return { ok: false, message: 'Could not upload the photo. Try again.' };
      }
    }
    try {
      await updateMine({ avatar_url: path });
    } catch {
      if (path) await sb.storage.from(BUCKET).remove([path]);
      if (preview.has(me.id)) { URL.revokeObjectURL(preview.get(me.id)); preview.delete(me.id); }
      publish();
      return { ok: false, message: 'Could not save the photo. Try again.' };
    }
    if (prev?.avatar_url && prev.avatar_url !== path) {
      sb.storage.from(BUCKET).remove([prev.avatar_url]);
      signed.delete(prev.avatar_url);
    }
    if (path) await avatarSrc({ id: '_', avatar_url: path }); // warm the signed URL
    if (preview.has(me.id)) { URL.revokeObjectURL(preview.get(me.id)); preview.delete(me.id); }
    publish();
    return { ok: true };
  },
};

/** Loads both rows (creating mine on first sign-in) and starts live sync. */
export async function startRemote(session) {
  await client();
  me = session.user;
  await refresh();
  useAdapter(adapter, 'remote');
  listen();
}
