# Festie Bestie

**Live:** https://festie-bestie.pages.dev · **Brand site:** https://festiebestie.app

Festival companion: lineup + poster/link import, clash finder, calendar export, set alerts, live squad map and chat.

**Stack:** Next.js (static export) · Cloudflare Pages Functions + D1 (anonymous device accounts, SQLite) · Wikipedia/Wikimedia Commons photos · MapLibre + OpenFreeMap · Tesseract.js · Cloudflare Pages. Everything runs on free tiers, no API keys.

## Run locally
```bash
npm ci
npx wrangler d1 migrations apply festie-bestie --local   # local database
npm run build && npx wrangler pages dev out              # full stack (API, link import, photos)
npm run dev                                              # UI only (API calls fail -> local-only mode)
```

## Checks
`npm run lint` · `npm run typecheck` · `npm test` · `npm run build` (CI also runs gitleaks).

## Backend (Cloudflare D1)
- API: `functions/api/v1/[[path]].ts` (session, lineup, favorites, squads, presence, chat, pings, feed). Squads poll every 4s.
- Photos: `functions/api/img.ts` finds an artist/festival photo on Wikipedia, cached in D1 for a week.
- Schema: `migrations/*.sql`, D1 binding `DB` in `wrangler.toml`. Apply to production with
  `npx wrangler d1 migrations apply festie-bestie --remote`.
- Membership tier (`users.tier`) is server-only; set VIP with
  `npx wrangler d1 execute festie-bestie --remote --command "UPDATE users SET tier='vip' WHERE id='<user id>'"`.

## Deploy (Cloudflare Pages)
```bash
npm run build && npx wrangler pages deploy out --project-name festie-bestie --branch main
```
`NEXT_PUBLIC_*` vars are inlined at **build** time: set them in `.env.local` (or the shell) before `npm run build`.
