import type { Artist } from "./types";

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function formatTime(hhmm?: string): string {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return "TBA";
  const [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 && h < 24 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function findConflicts(list: Artist[]): [Artist, Artist][] {
  const timed = list.filter((a) => a.start && a.end);
  const out: [Artist, Artist][] = [];
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i], b = timed[j];
      if (toMinutes(a.start!) < toMinutes(b.end!) && toMinutes(b.start!) < toMinutes(a.end!)) out.push([a, b]);
    }
  }
  return out;
}

export function sortBySetTime(list: Artist[]): Artist[] {
  return [...list].sort((a, b) => (a.start ?? "99:99").localeCompare(b.start ?? "99:99"));
}
