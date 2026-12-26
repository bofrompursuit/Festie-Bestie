// Cloudflare Pages Function: Festie Bestie API on D1 (free tier).
// Auth: anonymous device accounts. POST /api/v1/session -> { userId, token }; then `Authorization: Bearer <token>`.
// Token = "<userId>.<secret>"; only SHA-256(secret) is stored.
import { parseEventPage } from "../../../lib/eventMeta";
import { htmlToText } from "../../../lib/htmlToText";

const blockedHost = (h: string) => /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[?::1\]?$|172\.(1[6-9]|2\d|3[01])\.)/i.test(h) || h.endsWith(".local") || h.endsWith(".internal");

type Meta = ReturnType<typeof parseEventPage>;
const parse = (html: string, url: string, text = "") => parseEventPage(html, url, text || htmlToText(html).slice(0, 20000));

/** Fast path: plain fetch of the page (~1s). */
async function direct(url: string): Promise<Meta | null> {
  const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; FestieBestie/1.0)", accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(6000) });
  if (!r.ok || !(r.headers.get("content-type") ?? "").includes("html")) return null;
  return parse((await r.text()).slice(0, 2_000_000), url);
}
/** Slow path: Nimble Extract renders JS-heavy / bot-protected ticket pages. */
async function viaNimble(url: string, key: string): Promise<Meta | null> {
  const r = await fetch("https://api.nimbleway.com/v2/extract", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ url, formats: ["html", "markdown"], country: "US" }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!r.ok) return null;
  const d = (await r.json()) as { data?: { html?: string; markdown?: string } };
  return d.data?.html ? parse(d.data.html, url, d.data.markdown) : null;
}
const complete = (m: Meta | null) => !!m && !!m.name && !!m.date && !!m.city;
const merge = (a: Meta | null, b: Meta | null): Meta | null => {
  if (!a || !b) return a ?? b;
  return { name: a.name || b.name, city: a.city || b.city, date: a.date || b.date, image: a.image || b.image,
    genre: a.genre !== "Multi-genre" ? a.genre : b.genre, region: a.region !== "Other" ? a.region : b.region };
};

/** Run both at once; answer as soon as the fast path has name+date+city, else wait for Nimble and merge. */
async function readEvent(url: string, key?: string): Promise<Meta | null> {
  const nimble = key ? viaNimble(url, key).catch(() => null) : Promise.resolve(null);
  const fast = await direct(url).catch(() => null);
  if (complete(fast)) return fast;
  return merge(fast, await nimble);
}

type D1Value = string | number | null;
interface D1Stmt { bind(...v: D1Value[]): D1Stmt; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown> }
interface D1 { prepare(sql: string): D1Stmt; batch(s: D1Stmt[]): Promise<unknown> }
type Env = { DB: D1; NIMBLE_API_KEY?: string };
type Ctx = { request: Request; env: Env; params: { path?: string[] } };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (msg: string, status = 400) => json({ error: msg }, status);
const now = () => Date.now();
const uuid = () => crypto.randomUUID();
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const hhmm = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : null);
const ONLINE_MS = 10 * 60_000;

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function secret() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" })[c]!);
}
function squadCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint8Array(6))].map((b) => A[b % A.length]).join("");
}

type User = { id: string; name: string; tier: string };
async function auth(req: Request, db: D1): Promise<User | null> {
  const t = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const [id, sec] = t.split(".");
  if (!id || !sec) return null;
  const u = await db.prepare("SELECT id, name, tier, token_hash FROM users WHERE id = ?").bind(id).first<User & { token_hash: string }>();
  if (!u || u.token_hash !== (await sha256(sec))) return null;
  return { id: u.id, name: u.name, tier: u.tier };
}
async function member(db: D1, squadId: string, userId: string) {
  return !!(await db.prepare("SELECT 1 AS ok FROM squad_members WHERE squad_id = ? AND user_id = ?").bind(squadId, userId).first());
}
const squadCols = "id, code, name, meetup_lat, meetup_lng, meetup_at";

export const onRequest = async ({ request, env, params }: Ctx): Promise<Response> => {
  const db = env.DB;
  if (!db) return bad("Database not configured", 503);
  const path = (params.path ?? []).join("/");
  const m = request.method;
  let body: Record<string, unknown> = {};
  if (m === "POST" || m === "PUT") {
    if (Number(request.headers.get("content-length") ?? 0) > 200_000) return bad("Too large", 413);
    body = await request.json().catch(() => ({})) as Record<string, unknown>;
  }

  try {
    // ---- public ----
    if (path === "session" && m === "POST") {
      const id = uuid(), sec = secret();
      await db.prepare("INSERT INTO users (id, token_hash, name, tier, created_at) VALUES (?, ?, ?, 'free', ?)")
        .bind(id, await sha256(sec), str(body.name, 40), now()).run();
      return json({ userId: id, token: `${id}.${sec}` });
    }
    if (path === "artists" && m === "GET") {
      const { results } = await db.prepare("SELECT id, name, genre, image, stage, start_time, end_time FROM artists ORDER BY created_at LIMIT 1000").all();
      return json(results);
    }
    if (path === "feed/everyone" && m === "GET") {
      const { results } = await db.prepare(
        `SELECT f.artist_id, a.name AS artist_name, a.genre, COUNT(*) AS saves, MAX(f.created_at) AS last_saved_at
         FROM favorites f JOIN artists a ON a.id = f.artist_id
         GROUP BY f.artist_id ORDER BY last_saved_at DESC LIMIT 30`).all();
      return json(results);
    }

    // ---- authenticated ----
    const me = await auth(request, db);
    if (!me) return bad("Unauthorized", 401);

    if (path === "me" && m === "GET") return json(me);
    if (path === "me" && m === "PUT") {
      const name = str(body.name, 40);
      await db.prepare("UPDATE users SET name = ? WHERE id = ?").bind(name, me.id).run();
      return json({ ...me, name });
    }

    if (path === "artists" && m === "POST") {
      const list = Array.isArray(body.artists) ? body.artists.slice(0, 200) : [];
      const t = now();
      const stmts = list.map((a: Record<string, unknown>, i: number) => {
        const name = str(a.name, 120);
        if (!name) return null;
        return db.prepare("INSERT OR IGNORE INTO artists (id, name, genre, image, stage, start_time, end_time, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(str(a.id, 64) || uuid(), name, str(a.genre, 60), str(a.image, 500), str(a.stage, 80) || null, hhmm(a.start), hhmm(a.end), me.id, t + i);
      }).filter((s): s is D1Stmt => !!s);
      if (stmts.length) await db.batch(stmts);
      return json({ ok: true, count: stmts.length });
    }

    if (path === "favorites" && m === "GET") {
      const { results } = await db.prepare("SELECT artist_id FROM favorites WHERE user_id = ?").bind(me.id).all<{ artist_id: string }>();
      return json(results.map((r) => r.artist_id));
    }
    if (path === "favorites" && m === "POST") { // merge local -> server
      const ids = (Array.isArray(body.ids) ? body.ids : []).map((x) => str(x, 64)).filter(Boolean).slice(0, 500);
      const t = now();
      if (ids.length) await db.batch(ids.map((id) => db.prepare("INSERT OR IGNORE INTO favorites (user_id, artist_id, created_at) VALUES (?, ?, ?)").bind(me.id, id, t)));
      return json({ ok: true });
    }
    const fav = path.match(/^favorites\/([\w-]{1,64})$/);
    if (fav && m === "PUT") {
      await db.prepare("INSERT OR IGNORE INTO favorites (user_id, artist_id, created_at) VALUES (?, ?, ?)").bind(me.id, fav[1], now()).run();
      return json({ ok: true });
    }
    if (fav && m === "DELETE") {
      await db.prepare("DELETE FROM favorites WHERE user_id = ? AND artist_id = ?").bind(me.id, fav[1]).run();
      return json({ ok: true });
    }

    if (path === "feed/friends" && m === "GET") {
      const { results } = await db.prepare(
        `SELECT DISTINCT u.id AS user_id, u.name AS display_name, f.artist_id, a.name AS artist_name, a.genre, f.created_at AS saved_at
         FROM squad_members mine
         JOIN squad_members them ON them.squad_id = mine.squad_id AND them.user_id != mine.user_id
         JOIN users u ON u.id = them.user_id
         JOIN favorites f ON f.user_id = them.user_id
         JOIN artists a ON a.id = f.artist_id
         WHERE mine.user_id = ? ORDER BY f.created_at DESC LIMIT 50`).bind(me.id).all();
      return json(results);
    }

    // ---- going + user events ----
    if (path === "going" && m === "GET") {
      const mates = `SELECT DISTINCT them.user_id FROM squad_members mine JOIN squad_members them ON them.squad_id = mine.squad_id WHERE mine.user_id = ?1 AND them.user_id != ?1`;
      const [mine, homies, events] = await Promise.all([
        db.prepare("SELECT festival_id FROM going WHERE user_id = ?").bind(me.id).all<{ festival_id: string }>(),
        db.prepare(`SELECT g.festival_id, u.name FROM going g JOIN users u ON u.id = g.user_id WHERE g.user_id IN (${mates}) ORDER BY g.created_at`).bind(me.id).all<{ festival_id: string; name: string }>(),
        db.prepare(`SELECT id, name, city, region, genre, date, image, created_by FROM events WHERE created_by = ?1 OR created_by IN (${mates}) ORDER BY COALESCE(date, '9999') LIMIT 200`).bind(me.id).all(),
      ]);
      const h: Record<string, string[]> = {};
      for (const r of homies.results) (h[r.festival_id] ??= []).push(r.name || "Festie");
      return json({ mine: mine.results.map((r) => r.festival_id), homies: h, events: events.results });
    }
    const go = path.match(/^going\/([\w-]{1,64})$/);
    if (go && m === "PUT") {
      await db.prepare("INSERT OR IGNORE INTO going (user_id, festival_id, created_at) VALUES (?, ?, ?)").bind(me.id, go[1], now()).run();
      return json({ ok: true });
    }
    if (go && m === "DELETE") {
      await db.prepare("DELETE FROM going WHERE user_id = ? AND festival_id = ?").bind(me.id, go[1]).run();
      return json({ ok: true });
    }
    if (path === "events/preview" && m === "POST") {
      let url: URL;
      try { url = new URL(str(body.url, 2000)); } catch { return bad("That doesn’t look like a link."); }
      if (!/^https?:$/.test(url.protocol) || blockedHost(url.hostname)) return bad("That link isn’t allowed.");
      const recent = await db.prepare("SELECT COUNT(*) AS n FROM events WHERE created_by = ? AND created_at > ?").bind(me.id, now() - 60_000).first<{ n: number }>();
      if ((recent?.n ?? 0) >= 10) return bad("Slow down a little 🙂", 429);
      // Same link again within a day -> instant (edge cache).
      const cacheKey = new Request(`https://cache.festie/preview?u=${encodeURIComponent(url.toString())}`);
      const cache = (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;
      const hit = await cache?.match(cacheKey);
      if (hit) return json({ ...(await hit.json()), cached: true });
      const meta = await readEvent(url.toString(), env.NIMBLE_API_KEY);
      if (!meta || (!meta.name && !meta.date)) return bad("Couldn’t read that page. Fill the details in below.", 422);
      const out = { ...meta, url: url.toString() };
      await cache?.put(cacheKey, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" } })).catch(() => {});
      return json(out);
    }
    if (path === "events" && m === "POST") {
      const name = str(body.name, 80);
      if (!name) return bad("Give your event a name.");
      const count = await db.prepare("SELECT COUNT(*) AS n FROM events WHERE created_by = ?").bind(me.id).first<{ n: number }>();
      if ((count?.n ?? 0) >= 50) return bad("You can add up to 50 events.", 429);
      const regions = ["USA", "Canada", "Mexico", "Europe", "Other"], genres = ["EDM", "Rock", "Country", "Hip-Hop", "Multi-genre"];
      const ev = {
        id: `e-${uuid()}`, name, city: str(body.city, 80),
        region: regions.includes(String(body.region)) ? String(body.region) : "Other",
        genre: genres.includes(String(body.genre)) ? String(body.genre) : "Multi-genre",
        date: typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null,
        image: typeof body.image === "string" && /^https:\/\/\S{8,490}$/.test(body.image) ? body.image : null,
        created_by: me.id,
      };
      const t = now();
      await db.batch([
        db.prepare("INSERT INTO events (id, name, city, region, genre, date, image, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(ev.id, ev.name, ev.city, ev.region, ev.genre, ev.date, ev.image, me.id, t),
        db.prepare("INSERT OR IGNORE INTO going (user_id, festival_id, created_at) VALUES (?, ?, ?)").bind(me.id, ev.id, t),
      ]);
      return json(ev);
    }
    const evDel = path.match(/^events\/(e-[\w-]{36})$/);
    if (evDel && m === "DELETE") {
      await db.batch([
        db.prepare("DELETE FROM events WHERE id = ? AND created_by = ?").bind(evDel[1], me.id),
        db.prepare("DELETE FROM going WHERE festival_id = ? AND NOT EXISTS (SELECT 1 FROM events WHERE id = ?)").bind(evDel[1], evDel[1]),
      ]);
      return json({ ok: true });
    }

    // ---- squads ----
    if (path === "squads" && m === "POST") {
      const id = uuid(), t = now();
      let code = squadCode();
      for (let i = 0; i < 4 && (await db.prepare("SELECT 1 AS x FROM squads WHERE code = ?").bind(code).first()); i++) code = squadCode();
      await db.batch([
        db.prepare("INSERT INTO squads (id, code, name, owner, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, code, str(body.name, 60) || "My Squad", me.id, t),
        db.prepare("INSERT INTO squad_members (squad_id, user_id, joined_at, seen_at) VALUES (?, ?, ?, ?)").bind(id, me.id, t, t),
      ]);
      return json(await db.prepare(`SELECT ${squadCols} FROM squads WHERE id = ?`).bind(id).first());
    }
    if (path === "squads/join" && m === "POST") {
      const code = str(body.code, 6).toUpperCase();
      const s = await db.prepare(`SELECT ${squadCols} FROM squads WHERE code = ?`).bind(code).first<{ id: string }>();
      if (!s) return bad("No squad with that code.", 404);
      const count = await db.prepare("SELECT COUNT(*) AS n FROM squad_members WHERE squad_id = ?").bind(s.id).first<{ n: number }>();
      if ((count?.n ?? 0) >= 50) return bad("That squad is full.", 409);
      await db.prepare("INSERT OR IGNORE INTO squad_members (squad_id, user_id, joined_at, seen_at) VALUES (?, ?, ?, ?)").bind(s.id, me.id, now(), now()).run();
      return json(s);
    }
    const sq = path.match(/^squads\/([\w-]{36})(?:\/(state|presence|meetup|messages|ping|leave))?$/);
    if (sq) {
      const [, sid, action] = sq;
      if (!(await member(db, sid, me.id))) return bad("Not a member of this squad", 403);
      const t = now();
      if (!action && m === "GET") return json(await db.prepare(`SELECT ${squadCols} FROM squads WHERE id = ?`).bind(sid).first());
      if (action === "state" && m === "GET") {
        const since = Number(new URL(request.url).searchParams.get("since") ?? 0) || 0;
        const [squad, members, msgs, pings] = await Promise.all([
          db.prepare(`SELECT ${squadCols} FROM squads WHERE id = ?`).bind(sid).first(),
          db.prepare(`SELECT sm.user_id AS id, u.name, sm.lat, sm.lng, sm.battery, sm.seen_at AS at
                      FROM squad_members sm JOIN users u ON u.id = sm.user_id
                      WHERE sm.squad_id = ? AND sm.seen_at > ?`).bind(sid, t - ONLINE_MS).all(),
          since
            ? db.prepare("SELECT id, user_id, sender_name, text, created_at FROM messages WHERE squad_id = ? AND created_at > ? ORDER BY created_at LIMIT 100").bind(sid, since).all()
            : db.prepare("SELECT * FROM (SELECT id, user_id, sender_name, text, created_at FROM messages WHERE squad_id = ? ORDER BY created_at DESC LIMIT 50) ORDER BY created_at").bind(sid).all(),
          db.prepare("SELECT id, from_name, created_at FROM pings WHERE to_user = ? AND squad_id = ? AND created_at > ? ORDER BY created_at").bind(me.id, sid, since || t - 60_000).all(),
        ]);
        await db.prepare("UPDATE squad_members SET seen_at = ? WHERE squad_id = ? AND user_id = ?").bind(t, sid, me.id).run();
        return json({ squad, members: members.results, messages: msgs.results, pings: pings.results, now: t });
      }
      if (action === "presence" && m === "POST") {
        const lat = num(body.lat), lng = num(body.lng), battery = num(body.battery);
        await db.prepare("UPDATE squad_members SET lat = ?, lng = ?, battery = ?, seen_at = ? WHERE squad_id = ? AND user_id = ?")
          .bind(lat, lng, battery == null ? null : Math.round(Math.min(100, Math.max(0, battery))), t, sid, me.id).run();
        return json({ ok: true });
      }
      if (action === "meetup" && m === "POST") {
        const lat = num(body.lat), lng = num(body.lng);
        if (lat == null || lng == null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return bad("Invalid point");
        await db.prepare("UPDATE squads SET meetup_lat = ?, meetup_lng = ?, meetup_at = ? WHERE id = ?").bind(lat, lng, t, sid).run();
        return json({ ok: true });
      }
      if (action === "messages" && m === "POST") {
        const text = str(body.text, 500);
        if (!text) return bad("Empty message");
        const recent = await db.prepare("SELECT COUNT(*) AS n FROM messages WHERE user_id = ? AND created_at > ?").bind(me.id, t - 10_000).first<{ n: number }>();
        if ((recent?.n ?? 0) >= 10) return bad("Slow down a little 🙂", 429);
        const msg = { id: uuid(), user_id: me.id, sender_name: str(body.name, 40) || me.name || "Festie", text, created_at: t };
        await db.prepare("INSERT INTO messages (id, squad_id, user_id, sender_name, text, created_at) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(msg.id, sid, msg.user_id, msg.sender_name, msg.text, t).run();
        return json(msg);
      }
      if (action === "ping" && m === "POST") {
        const to = str(body.to, 36);
        if (!to || !(await member(db, sid, to))) return bad("Not in this squad", 404);
        await db.prepare("INSERT INTO pings (id, squad_id, to_user, from_name, created_at) VALUES (?, ?, ?, ?, ?)").bind(uuid(), sid, to, str(body.from, 40) || me.name || "A friend", t).run();
        return json({ ok: true });
      }
      if (action === "leave" && m === "POST") {
        await db.prepare("DELETE FROM squad_members WHERE squad_id = ? AND user_id = ?").bind(sid, me.id).run();
        return json({ ok: true });
      }
    }
    return bad("Not found", 404);
  } catch (e) {
    console.error("[api]", e);
    return bad("Server error", 500);
  }
};
