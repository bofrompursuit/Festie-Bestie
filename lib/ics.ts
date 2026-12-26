import type { Artist } from "./types";

const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
const stamp = (date: string, hhmm: string, addDays = 0) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + addDays);
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `${ymd}T${hhmm.replace(":", "")}00`;
};

/** One VEVENT per timed set, floating local time on the given festival day (YYYY-MM-DD). */
export function buildIcs(sets: Artist[], date: string, location: string): string {
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const events = sets
    .filter((a) => a.start)
    .map((a) => {
      const end = a.end ?? a.start!;
      const overnight = end < a.start! ? 1 : 0;
      return [
        "BEGIN:VEVENT",
        `UID:${a.id}-${date}@festie-bestie`,
        `DTSTAMP:${now}`,
        `DTSTART:${stamp(date, a.start!)}`,
        `DTEND:${stamp(date, end, overnight)}`,
        `SUMMARY:${esc(a.name)}`,
        `LOCATION:${esc([a.stage, location].filter(Boolean).join(", "))}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT15M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${esc(a.name)} in 15 minutes`,
        "END:VALARM",
        "END:VEVENT",
      ].join("\r\n");
    });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Festie Bestie//EN", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR", ""].join("\r\n");
}
