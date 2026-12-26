"use client";
import type { Artist } from "@/lib/types";
import { formatTime, sortBySetTime } from "@/lib/time";

type Props = { pinned: Artist[]; onEnableAlerts: () => void; alertsOn: boolean; date: string; setDate: (d: string) => void };

export function Schedule({ pinned, onEnableAlerts, alertsOn, date, setDate }: Props) {
  const sets = sortBySetTime(pinned).filter((a) => a.start);
  return (
    <section id="schedule" className="section">
      <div className="section-header">
        <h2>SCHEDULE</h2>
        <div className="controls">
          <label className="date-label">
            Festival day <input type="date" value={date} onChange={(e) => setDate(e.target.value)} suppressHydrationWarning />
          </label>
          <button className="notify-btn" onClick={onEnableAlerts} aria-pressed={alertsOn}>
            {alertsOn ? "⌚ Alerts on (15 min before)" : "⌚ Enable set alerts"}
          </button>
        </div>
      </div>
      <div className="timeline">
        <div className="time-slot">
          <span className="time">12:00 PM</span>
          <div className="event">Gates Open</div>
        </div>
        {sets.map((a) => (
          <div className="time-slot" key={a.id}>
            <span className="time">{formatTime(a.start)}</span>
            <div className="event">{a.name}{a.stage ? ` · ${a.stage}` : ""}</div>
          </div>
        ))}
        {sets.length === 0 && <p className="empty-state">Pin artists to build your day.</p>}
      </div>
    </section>
  );
}
