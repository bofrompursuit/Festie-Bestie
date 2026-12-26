// Cloudflare Pages Function: GET /api/import?url=https://... -> { text }
// Fetches a public lineup page server-side (avoids browser CORS) and returns plain text.
import { htmlToText } from "../../lib/htmlToText";

const MAX_BYTES = 2_000_000;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function isBlockedHost(host: string) {
  return /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[?::1\]?$|172\.(1[6-9]|2\d|3[01])\.)/i.test(host) || host.endsWith(".local") || host.endsWith(".internal");
}

export const onRequestGet = async ({ request }: { request: Request }) => {
  const target = new URL(request.url).searchParams.get("url") ?? "";
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return json({ error: "Invalid URL" }, 400);
  }
  if (!/^https?:$/.test(url.protocol) || isBlockedHost(url.hostname)) return json({ error: "URL not allowed" }, 400);

  try {
    const res = await fetch(url.toString(), {
      headers: { "user-agent": "FestieBestieLineupImport/1.0", accept: "text/html,text/plain" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return json({ error: `Site responded ${res.status}` }, 502);
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/(html|plain)|application\/xhtml/.test(type)) return json({ error: "Not a web page" }, 415);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_BYTES) return json({ error: "Page too large" }, 413);
    const body = (await res.text()).slice(0, MAX_BYTES);
    return json({ text: htmlToText(body).slice(0, 100_000) });
  } catch (e) {
    return json({ error: e instanceof Error && e.name === "TimeoutError" ? "Site took too long" : "Fetch failed" }, 502);
  }
};
