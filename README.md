# Relationship Status

Two-person relationship status screen (iOS-first, static, GitHub Pages ready).

## Modes
- **Demo mode** (when `js/config.js` is empty): no sign-in, data stays on this device.
- **Synced mode** (when `js/config.js` has your Supabase URL + anon key): e-mail sign-in,
  you always see yourself on the left and your partner on the right, changes appear on
  the other phone in real time, photos go to a private Supabase Storage bucket.

## Supabase setup (once)
1. Create a project at supabase.com.
2. SQL Editor → paste `supabase/schema.sql`, put your two e-mails into the last INSERT, run.
3. Sign-in uses the default magic-link e-mail (template edits need custom SMTP on the free plan).
4. Authentication → URL Configuration: set *Site URL* to the GitHub Pages address
   and add it to *Redirect URLs*.
5. Project Settings → API: copy the *Project URL* and the *anon / publishable* key into `js/config.js`.
   Never use the `service_role` / secret key in the browser.

Security: Row Level Security lets only the two listed e-mails read both rows, and each
person update only their own row and their own avatar folder.

## Phase 1: static UI
- Two equal columns: **Me** (left) and **Partner** (right), each with its own status (1–4).
- Custom SVG hearts with gradients and glow, no emoji.
- iOS-style bottom sheet to change status (tap outside, swipe down or Esc to close).
- Tap an avatar to upload your own photo. It is cropped to a square, resized to 384 px
  and kept in `localStorage` on this device only.
- Statuses are kept in `localStorage` (`relationship-status:v1`) so a refresh keeps them.


## Run locally
ES modules need a server (not `file://`):

    python3 -m http.server 8000
    # open http://localhost:8000

## Structure
    index.html
    assets/icons/   standalone copies of the four status SVGs (rendered inline from js/status.js)
    css/            variables, base, layout, components, responsive
    js/app.js       rendering + avatar upload
    js/state.js     store shared by both modes + local demo adapter
    js/status.js    status definitions + SVG icon builder
    js/modal.js     bottom sheet (focus trap, swipe, Esc, scroll lock)
    js/config.js    public Supabase settings (empty = demo mode)
    js/supabase.js  sign-in, rows, Realtime sync, avatar storage
    supabase/schema.sql  tables, RLS policies, Realtime, avatars bucket

## Releasing
Bump `?v=N` on every CSS/JS URL in `index.html` and on every import in `js/*.js`
(same number everywhere), so iPhones drop cached files.
