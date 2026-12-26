export type Theme = {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  free: boolean;
  c: { bg: string; surface: string; border: string; muted: string; accent: string; accent2: string };
};

/** First two are free; the rest require VIP. Matches festiebestie.app's theme set. */
export const THEMES: Theme[] = [
  { id: "festie", name: "Festie Bestie", emoji: "🎪", blurb: "The original. Neon pink on midnight navy.", free: true,
    c: { bg: "#090b15", surface: "#0f1220", border: "#1b1f32", muted: "#858bad", accent: "#ff1a8c", accent2: "#9b3cff" } },
  { id: "edm", name: "EDM", emoji: "⚡", blurb: "Strobe-lit cyan on deep black. Pure rave energy.", free: true,
    c: { bg: "#04070a", surface: "#0a1116", border: "#123039", muted: "#7fa3ad", accent: "#00e5ff", accent2: "#7c3aed" } },
  { id: "punk", name: "Punk Rock", emoji: "🤘", blurb: "Safety-pin yellow on asphalt black. No rules.", free: false,
    c: { bg: "#0b0b0a", surface: "#151512", border: "#2e2c1c", muted: "#a39f7f", accent: "#ffd60a", accent2: "#ff3b30" } },
  { id: "goth", name: "Goth / Metal", emoji: "🖤", blurb: "Blood crimson on obsidian. Dark and dramatic.", free: false,
    c: { bg: "#0a0708", surface: "#140d0f", border: "#2e161b", muted: "#9c8288", accent: "#e11d48", accent2: "#7f1d1d" } },
  { id: "country", name: "Country", emoji: "🤠", blurb: "Warm sunset amber on weathered wood.", free: false,
    c: { bg: "#140e09", surface: "#1e150e", border: "#3a2a1b", muted: "#b39a7f", accent: "#f59e0b", accent2: "#b45309" } },
  { id: "hiphop", name: "Hip-Hop", emoji: "🎤", blurb: "22-karat gold on matte black. Drip only.", free: false,
    c: { bg: "#0a0a0a", surface: "#141414", border: "#2a2620", muted: "#a8a08a", accent: "#d4af37", accent2: "#f5d76e" } },
  { id: "vintage", name: "Vintage / Grunge", emoji: "📼", blurb: "Sepia tones and grain. Mixtape energy.", free: false,
    c: { bg: "#15120e", surface: "#1f1b15", border: "#3a3227", muted: "#a89a83", accent: "#c8a06a", accent2: "#8b6f47" } },
];

export const DEFAULT_THEME = "festie";
export const isVipTier = (tier: string | null | undefined) => !!tier && tier !== "free";

export function themeVars(t: Theme): Record<string, string> {
  return {
    "--bg-deep": t.c.bg, "--surface": t.c.surface, "--border": t.c.border, "--muted": t.c.muted,
    "--accent-pink": t.c.accent, "--accent-purple": t.c.accent2,
    "--gradient-primary": `linear-gradient(90deg, ${t.c.accent}, ${t.c.accent2})`,
  };
}

export function applyTheme(id: string) {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0];
  const root = document.documentElement;
  for (const [k, v] of Object.entries(themeVars(t))) root.style.setProperty(k, v);
  root.dataset.theme = t.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.c.bg);
}

/** Inline <head> script: apply the saved (free-or-cached) theme before first paint. */
export const THEME_BOOT = `try{var t=JSON.parse(localStorage.getItem("fb:theme")||'"festie"');var T=${JSON.stringify(
  Object.fromEntries(THEMES.map((t) => [t.id, themeVars(t)])),
)}[t];if(T){for(var k in T)document.documentElement.style.setProperty(k,T[k]);document.documentElement.dataset.theme=t}}catch(e){}`;
