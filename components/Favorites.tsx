"use client";
import type { Artist } from "@/lib/types";
import { findConflicts, formatTime, sortBySetTime } from "@/lib/time";
import { buildIcs } from "@/lib/ics";
import { FESTIVAL } from "@/lib/seed";
import { ArtistCard } from "./ArtistCard";
import { useToast } from "./Toast";

type Props = { pinned: Artist[]; onToggle: (id: string) => void; date: string };

export function Favorites({ pinned, onToggle, date }: Props) {
  const toast = useToast();
  const sorted = sortBySetTime(pinned);
  const conflicts = findConflicts(sorted);

  const addToGoogleCalendar = () => {
    if (!sorted.length) return toast("Pin some artists first!");
    const lines = sorted.map((a) => `${a.name} (${formatTime(a.start)} – ${formatTime(a.end)})`).join("\n");
    const url = new URL("https://calendar.google.com/calendar/render");
    url.searchParams.set("action", "TEMPLATE");
    url.searchParams.set("text", "My Festie Bestie Schedule");
    url.searchParams.set("details", `My Lineup:\n${lines}`);
    url.searchParams.set("location", FESTIVAL.location);
    window.open(url.toString(), "_blank", "noopener");
  };

  const downloadIcs = () => {
    if (!sorted.some((a) => a.start)) return toast("Pin artists with set times first!");
    const blob = new Blob([buildIcs(sorted, date, FESTIVAL.location)], { type: "text/calendar" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "festie-bestie.ics" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <section id="favorites" className="section">
      <div className="section-header">
        <h2>MY FESTIE</h2>
        <div className="controls">
          <button className="calendar-btn" onClick={downloadIcs} title="One event per set with 15-min reminders (Apple, Google, Outlook)">📅 Add sets to calendar</button>
          <button className="link-btn" onClick={addToGoogleCalendar}>Google summary</button>
        </div>
      </div>
      <div className="artist-grid">
        {conflicts.length > 0 && (
          <div className="conflict-alert">
            <h3>⚠️ SCHEDULE CLASH DETECTED</h3>
            {conflicts.map(([a, b]) => (
              <p key={a.id + b.id}>
                <strong>{a.name}</strong> overlaps with <strong>{b.name}</strong>.
              </p>
            ))}
            <div className="split-suggestion">
              💡 <strong>Split Set Idea:</strong> Catch the first 30 mins of {conflicts[0][0].name}, then run to {conflicts[0][1].name}!
            </div>
          </div>
        )}
        {sorted.length === 0 ? (
          <p className="empty-state">No favorites yet. Tap 🤍 on an artist to pin them.</p>
        ) : (
          sorted.map((a) => <ArtistCard key={a.id} artist={a} pinned onToggle={onToggle} showTime />)
        )}
      </div>
    </section>
  );
}
