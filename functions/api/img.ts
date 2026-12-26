// GET /api/img?q=<name>&kind=artist|festival -> 302 to a photo, or 404 (client falls back to generated art).
// 1) Nimble search (news + web, needs NIMBLE_API_KEY secret) -> the top pages' og:image preview photo.
// 2) Fallback: Wikipedia / Wikimedia Commons lead image.
// Lookups are cached in D1 (images) so each name is searched at most once a week.
type D1Stmt = { bind(...v: (string | number | null)[]): D1Stmt; first<T>(): Promise<T | null>; run(): Promise<unknown> };
type Env = { DB?: { prepare(sql: string): D1Stmt }; NIMBLE_API_KEY?: string };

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

const BAD_IMG = /logo|icon|sprite|placeholder|default|avatar|favicon|blank|1x1|pixel|\.svg(\?|$)/i;
/** Pull the og:image / twitter:image from a page (first 300 KB only). */
async function pageImage(url: string): Promise<string | null> {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(4000) });
  if (!r.ok || !(r.headers.get("content-type") ?? "").includes("html") || !r.body) return null;
  const reader = r.body.getReader();
  let html = "";
  while (html.length < 300_000) {
    const { done, value } = await reader.read();
    if (done) break;
    html += new TextDecoder().decode(value);
    if (/<\/head>/i.test(html)) break;
  }
  reader.cancel().catch(() => {});
  for (const prop of ["og:image:secure_url", "og:image", "twitter:image"]) {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)`, "i"))
      ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
    if (m) {
      const img = new URL(m[1].replace(/&amp;/g, "&"), url).toString();
      if (img.startsWith("https://") && !BAD_IMG.test(img)) return img;
    }
  }
  return null;
}

/** Nimble search (news first, then web) -> first result page with a usable preview photo. */
async function nimble(q: string, kind: string, key: string): Promise<{ title: string; url: string } | null> {
  const full = norm(q), want = full.replace(/ /g, "");
  for (const focus of ["news", "general"]) {
    const r = await fetch("https://api.nimbleway.com/v2/search", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ query: kind === "festival" ? `${q} music festival` : `${q} musician`, focus, search_depth: "lite", max_results: 6, safe_search: "strict", country: "US", locale: "en" }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      console.warn("[img] nimble", r.status);
      return null;
    }
    const { results = [] } = (await r.json()) as { results?: { title: string; url: string; description: string }[] };
    // Only pages whose title is about this exact name; prefer photos whose file name mentions it.
    const relevant = results.filter((x) => norm(x.title).includes(full)).slice(0, 4);
    const imgs = await Promise.all(relevant.map((x) => pageImage(x.url).catch(() => null)));
    const named = imgs.findIndex((u) => u && norm(decodeURIComponent(u)).replace(/ /g, "").includes(want));
    const i = named >= 0 ? named : imgs.findIndex(Boolean);
    if (i >= 0) return { title: relevant[i].url, url: imgs[i]! };
  }
  return null;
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
  let url: string | null = null, source: string | null = null;
  try {
    const n = env.NIMBLE_API_KEY ? await nimble(q, kind, env.NIMBLE_API_KEY) : null;
    if (n) ({ url, title: source } = n);
    else {
      const page = await lookup(q, kind);
      url = page?.thumbnail?.source ?? null;
      source = page?.title ?? null;
    }
  } catch {
    return none();
  }
  if (db) await db.prepare("INSERT OR REPLACE INTO images (key, url, page, checked_at) VALUES (?, ?, ?, ?)").bind(key, url, source, Date.now()).run();
  return url ? go(url) : none();
};
