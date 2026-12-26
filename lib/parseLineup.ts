export type ParsedArtist = { name: string; start?: string };

const NOISE_WORDS = new Set([
  "toggle", "menu", "search", "login", "log", "sign", "privacy", "cookie", "cookies", "contact", "subscribe", "newsletter",
  "share", "download", "edit", "references", "faq", "terms", "policy", "copyright", "account", "cart", "jump", "contents", "wikipedia",
  "festival", "presents", "lineup", "tickets", "ticket", "sale", "www", "passes", "pass", "available", "doors",
  "friday", "saturday", "sunday", "monday", "tuesday", "wednesday", "thursday",
  "january", "february", "march", "april", "june", "july", "august", "september", "october", "november", "december",
]);
const STOP = new Set(["the", "and", "with", "fri", "sat", "sun", "may", "stage", "main stage", "day", "days", "more", "plus", "many more", "and more", "ga", "vip", "info", "tba", "free", "fest"]);

const TIME = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i;

const titleCase = (s: string) =>
  s === s.toUpperCase() && /[A-Z]{2}/.test(s)
    ? s.toLowerCase().replace(/(^|[\s\-'(&])([a-z])/g, (_, p, c) => p + c.toUpperCase())
    : s;

function to24(h: number, m: number, ap: string) {
  const hh = (h % 12) + (ap.toLowerCase() === "pm" ? 12 : 0);
  return `${String(hh).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function clean(seg: string) {
  return titleCase(
    seg.replace(/https?:\/\/\S+|www\.\S+|\S+\.(com|net|org|io)\b/gi, " ")
      .replace(/[^\p{L}\p{N}&'.!$ \-]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^[\-'.\s]+|[\-'\s]+$/g, ""),
  );
}

function isName(name: string) {
  if (name.length < 2 || name.length > 40) return false;
  if (!/\p{L}.*\p{L}/u.test(name)) return false;
  if (/\d{3,}/.test(name) || /^\d/.test(name)) return false;
  if (STOP.has(name.toLowerCase())) return false;
  const words = name.toLowerCase().split(" ");
  if (words.length > 6 || words.some((w) => NOISE_WORDS.has(w))) return false;
  return true;
}

/** Heuristic: turn OCR / scraped text into candidate artist names (+ optional start times). */
export function parseLineupText(text: string, max = 60): ParsedArtist[] {
  const out = new Map<string, ParsedArtist>();
  for (const rawLine of text.replace(/\r/g, "").split("\n")) {
    let line = rawLine;
    let start: string | undefined;
    const t = line.match(TIME);
    if (t) {
      start = to24(Number(t[1]), Number(t[2] ?? 0), t[3]);
      line = line.replace(TIME, " ");
    }
    const names = line.split(/[•·|★✦✧◆♦*●,;/]|\s{3,}|\s[-–—]\s/).map(clean).filter(isName);
    for (const name of names) {
      const key = name.toLowerCase();
      if (!out.has(key)) out.set(key, { name, start: names.length === 1 ? start : undefined });
      if (out.size >= max) return [...out.values()];
    }
  }
  return [...out.values()];
}
