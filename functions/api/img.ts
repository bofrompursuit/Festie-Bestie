// GET /api/img?q=<name>&kind=artist|festival -> 302 to a public Wikipedia/Wikimedia Commons photo, or 404 (client falls back to art).
// Lookups are cached in D1 (images) so each name hits Wikipedia at most once a week.
type D1Stmt = { bind(...v: (string | number | null)[]): D1Stmt; first<T>(): Promise<T | null>; run(): Promise<unknown> };
type Env = { DB?: { prepare(sql: string): D1Stmt } };

const UA = "FestieBestie/1.0 (https://festie-bestie.pages.dev)";
const MUSIC = /music|musician|singer|rapper|band|disc jockey|\bdj\b|producer|duo|group|songwriter|record|artist|festival|composer|trio|rock|pop|hip hop|electronic|rap/i;
const WEEK = 7 * 864e5;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const go = (url: string) => new Response(null, { status: 302, headers: { location: url, "cache-control": "public, max-age=86400" } });
const none = () => new Response("not found", { status: 404, headers: { "cache-control": "public, max-age=3600" } });

type Page = { title: string; index?: number; description?: string; thumbnail?: { source: string } };
async function wiki(params: Record<string, string>): Promise<Page[]> {
  const u = new URL("https://en.wikipedia.org/w/api.php");
  Object.entries({ action: "query", format: "json", formatversion: "2", redirects: "1", prop: "pageimages|description", piprop: "thumbnail", pithumbsize: "640", ...params })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) return [];
  const d = (await r.json()) as { query?: { pages?: Page[] } };
  return (d.query?.pages ?? []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}

async function lookup(q: string, kind: string) {
  // Artist logos are often dark-on-transparent and vanish on dark cards: prefer photos only.
  const ok = (p: Page) => !!p.thumbnail?.source && MUSIC.test(p.description ?? "") && !/disambiguation/i.test(p.description ?? "")
    && !(kind === "artist" && /logo|wordmark/i.test(p.thumbnail.source));
  const exact = (await wiki({ titles: q })).find(ok);
  if (exact) return exact;
  const want = norm(q);
  const found = await wiki({ generator: "search", gsrsearch: `${q} ${kind === "festival" ? "music festival" : "musician OR band OR singer OR rapper OR DJ"}`, gsrlimit: "6" });
  return found.find((p) => ok(p) && (kind === "festival" || norm(p.title).startsWith(want) || want.startsWith(norm(p.title))));
}

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const sp = new URL(request.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 120);
  const kind = sp.get("kind") === "festival" ? "festival" : "artist";
  if (q.length < 2) return none();
  const key = `${kind}:${norm(q)}`;
  const db = env.DB;
  const hit = db ? await db.prepare("SELECT url, checked_at FROM images WHERE key = ?").bind(key).first<{ url: string | null; checked_at: number }>() : null;
  if (hit && (hit.url || Date.now() - hit.checked_at < WEEK)) return hit.url ? go(hit.url) : none();
  let page: Page | undefined;
  try { page = await lookup(q, kind); } catch { return none(); }
  const url = page?.thumbnail?.source ?? null;
  if (db) await db.prepare("INSERT OR REPLACE INTO images (key, url, page, checked_at) VALUES (?, ?, ?, ?)").bind(key, url, page?.title ?? null, Date.now()).run();
  return url ? go(url) : none();
};
