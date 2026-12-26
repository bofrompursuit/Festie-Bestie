/** Generated cover art for artists (no third-party image host, never a misleading stock photo). */
export function artistArt(name: string, genre = ""): string {
  let h = 0;
  for (const c of name + genre) h = (h * 33 + c.charCodeAt(0)) | 0;
  const a = Math.abs(h) % 360, b = (a + 60 + (Math.abs(h >> 8) % 80)) % 360;
  const initials = name.trim().split(/\s+/).filter((w) => !/^the$/i.test(w)).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "♪";
  const safe = initials.replace(/[<&>"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${a} 95% 52%)"/><stop offset="1" stop-color="hsl(${b} 90% 22%)"/></linearGradient><radialGradient id="r" cx=".8" cy=".2" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="300" height="300" fill="url(#g)"/><rect width="300" height="300" fill="url(#r)"/><circle cx="150" cy="150" r="96" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/><circle cx="150" cy="150" r="60" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/><text x="150" y="168" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="64" fill="#fff" fill-opacity=".92">${safe}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
