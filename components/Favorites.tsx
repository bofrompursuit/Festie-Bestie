"use client";
import type { Artist } from "@/lib/types";
import { findConflicts, formatTime, sortBySetTime } from "@/lib/time";
import { FESTIVAL } from "@/lib/seed";
import { ArtistCard } from "./ArtistCard";
import { useToast } from "./Toast";

type Props = { pinned: Artist[]; onToggle: (id: string) => void };

export function Favorites({ pinned, onToggle }: Props) {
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

  return (
    <section id="favorites" className="section">
      <div className="section-header">
        <h2>MY FESTIE</h2>
        <button className="calendar-btn" onClick={addToGoogleCalendar}>📅 Add to Google Calendar</button>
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
