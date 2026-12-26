# Festie Bestie

**Live:** https://festie-bestie.pages.dev · **Brand site:** https://festiebestie.app

Festival companion: lineup + poster/link import, clash finder, calendar export, set alerts, live squad map and chat.

**Stack:** Next.js (static export) · Supabase (anon auth, Postgres + RLS, Realtime) · MapLibre + OpenFreeMap · Tesseract.js · Cloudflare Pages (+ one Pages Function).

## Run locally
```bash
npm ci
cp .env.example .env.local   # optional; without it the app runs in DEMO mode
npm run dev                  # UI only (no /api/import)
npm run build && npx wrangler pages dev out   # full stack incl. link import
```

## Checks
`npm run lint` · `npm run typecheck` · `npm test` · `npm run build` (CI also runs gitleaks).

## Supabase setup (one-time)
1. Create a project → **Authentication → Providers → Anonymous sign-ins: ON**.
2. SQL editor → run `supabase/migrations/0001_init.sql`.
3. Put the project URL + anon key in `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Deploy (Cloudflare Pages)
```bash
npm run build && npx wrangler pages deploy out --project-name festie-bestie --branch main
```
`NEXT_PUBLIC_*` vars are inlined at **build** time: set them in `.env.local` (or the shell) before `npm run build`.
