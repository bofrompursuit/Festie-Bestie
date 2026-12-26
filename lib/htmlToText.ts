const ATTRS = String.raw`(?:"[^"]*"|'[^']*'|[^'">])*`;
const BLOCK_CLOSE = new RegExp(String.raw`<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/td|\/th|\/a|\/span|\/section|\/article)\b${ATTRS}>`, "gi");
const ANY_TAG = new RegExp(`<${ATTRS}>`, "g");

/** Minimal, dependency-free HTML -> text for lineup scraping (runs in Workers and Node). */
export function htmlToText(html: string): string {
  const main = html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? html.match(/<article\b[\s\S]*?<\/article>/i)?.[0] ?? html;
  return main
    .replace(/<(script|style|noscript|svg|template|nav|header|footer|aside|form|button|select|sup|figure)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(BLOCK_CLOSE, "\n")
    .replace(ANY_TAG, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&[a-z]+;|&#\d+;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}
