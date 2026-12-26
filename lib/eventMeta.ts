/** Pull event details from an event page's HTML: JSON-LD Event first, then Open Graph / <title>, then text dates. */
export type EventMeta = { name: string; city: string; date: string | null; genre: string; region: string; image: string | null };

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
const meta = (html: string, prop: string) => {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)`, "i"))
    ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
  return m ? decode(m[1]) : "";
};
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** First "Month D(–D), YYYY" / "D Month YYYY" / ISO date found in text. */
export function findDate(text: string): string | null {
  const isoM = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const md = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*[-–&]\s*(?:[a-z]+\s+)?\d{1,2}(?:st|nd|rd|th)?)?,?\s+(20\d{2})\b/i);
  const dm = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?(?:\s*[-–]\s*\d{1,2})?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s+(20\d{2})\b/i);
  const cands: { at: number; v: string }[] = [];
  if (isoM) cands.push({ at: isoM.index!, v: isoM[0] });
  if (md) cands.push({ at: md.index!, v: iso(+md[3], MONTHS.indexOf(md[1].slice(0, 3).toLowerCase()) + 1, +md[2]) });
  if (dm) cands.push({ at: dm.index!, v: iso(+dm[3], MONTHS.indexOf(dm[2].slice(0, 3).toLowerCase()) + 1, +dm[1]) });
  return cands.sort((a, b) => a.at - b.at)[0]?.v ?? null;
}

const GENRE: [string, RegExp][] = [
  ["EDM", /\b(edm|electronic|techno|house music|rave|dubstep|trance|bass music|dj)\b/i],
  ["Hip-Hop", /\b(hip[- ]?hop|rap|r&b|trap)\b/i],
  ["Country", /\b(country|bluegrass|americana|honky)\b/i],
  ["Rock", /\b(rock|punk|metal|emo|grunge|alternative|indie)\b/i],
];
// State/province codes only count right after a comma ("Chicago, IL"), case-sensitive — never words like "in"/"on".
const US_CODE = /,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/;
const US = /\bunited states\b|\busa\b|\bU\.S\.|"US"|\bUS\b/;
const EU = /\b(uk|united kingdom|england|scotland|ireland|france|germany|spain|portugal|italy|belgium|netherlands|croatia|hungary|poland|sweden|norway|denmark|finland|austria|switzerland|czech|serbia|greece)\b/i;
export function guessRegion(s: string) {
  if (US_CODE.test(s)) return "USA";
  if (/,\s*(ON|QC|BC|AB|MB|NS)\b/.test(s) || /\bcanada\b|ontario|qu[eé]bec|british columbia/i.test(s)) return "Canada";
  if (/\bm[eé]xico\b|cdmx|guadalajara|monterrey|tulum|canc[uú]n/i.test(s)) return "Mexico";
  if (EU.test(s)) return "Europe";
  if (US.test(s)) return "USA";
  return "Other";
}

type Ld = Record<string, unknown>;
function ldEvents(html: string): Ld[] {
  const out: Ld[] = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (v: unknown) => {
        if (Array.isArray(v)) return v.forEach(walk);
        if (!v || typeof v !== "object") return;
        const o = v as Ld;
        const t = ([] as unknown[]).concat(o["@type"] ?? []).join(" ");
        if (/Event|Festival/i.test(t)) out.push(o);
        if (o["@graph"]) walk(o["@graph"]);
      };
      walk(JSON.parse(m[1].trim()));
    } catch { /* ignore bad JSON-LD */ }
  }
  return out;
}
const s = (v: unknown) => (typeof v === "string" ? decode(v) : "");
const first = (v: unknown): Ld => (Array.isArray(v) ? (v[0] as Ld) : (v as Ld)) ?? {};

export function parseEventPage(html: string, url: string, text = ""): EventMeta {
  const ev = ldEvents(html)[0] ?? {};
  const loc = first(ev.location), addr = first(loc.address);
  const title = s(ev.name) || meta(html, "og:title") || meta(html, "twitter:title") || decode(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "");
  const GENERIC = /^(home|homepage|welcome|tickets?|official site|official website|buy tickets|lineup)$/i;
  const name = (title.split(/\s+[|•·–—-]\s+/).map((x) => x.trim()).find((x) => x && !GENERIC.test(x)) ?? "")
    .replace(/\s*\b(tickets?|official site)\b\s*$/i, "").trim().slice(0, 80);
  let city = [s(addr.addressLocality) || (typeof loc.address === "string" ? s(loc.address) : ""), s(addr.addressRegion)].filter(Boolean).join(", ") || s(loc.name);
  // "7000 N Las Vegas Blvd, Las Vegas, NV 89115" -> "Las Vegas, NV"
  const cs = city.match(/([A-Za-z][A-Za-z .'-]+),\s*([A-Z]{2})(?:\s+\d{5})?\s*$/);
  if (cs && /\d/.test(city)) city = `${cs[1].trim()}, ${cs[2]}`;
  const desc = meta(html, "og:description") || meta(html, "description");
  const date = (s(ev.startDate).match(/^\d{4}-\d{2}-\d{2}/)?.[0]) ?? findDate(`${title} ${desc} ${text}`.slice(0, 20000));
  const im0 = Array.isArray(ev.image) ? ev.image[0] : ev.image;
  const img = (typeof im0 === "string" ? s(im0) : s((im0 as Ld | undefined)?.url)) || meta(html, "og:image") || meta(html, "twitter:image");
  const blob = `${title} ${desc} ${s(ev.description)}`;
  const genre = GENRE.find(([, re]) => re.test(blob))?.[0] ?? "Multi-genre";
  let image: string | null = null;
  try { image = img ? new URL(img, url).toString() : null; } catch { /* bad url */ }
  if (image && !image.startsWith("https://")) image = null;
  return { name, city: city.slice(0, 80), date, genre, region: guessRegion(`${city} ${s(addr.addressCountry)} ${desc}`), image };
}
