"use client";
import type { Artist } from "@/lib/types";
import { formatTime, sortBySetTime } from "@/lib/time";

type Props = { pinned: Artist[]; onEnableAlerts: () => void };

export function Schedule({ pinned, onEnableAlerts }: Props) {
  const sets = sortBySetTime(pinned).filter((a) => a.start);
  return (
    <section id="schedule" className="section">
      <div className="section-header">
        <h2>SCHEDULE</h2>
        <button className="notify-btn" onClick={onEnableAlerts}>⌚ Enable Set Alerts</button>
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
