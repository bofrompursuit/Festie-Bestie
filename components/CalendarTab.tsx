"use client";
import { useState, type ReactNode } from "react";
import { Activity, CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import type { Artist } from "@/lib/types";
import { formatTime, sortBySetTime } from "@/lib/time";

type Sub = "calendar" | "schedule" | "now";
type Props = { pinned: Artist[]; date: string; setDate: (d: string) => void; schedule: ReactNode };

const ymd = (d: Date) => d.toLocaleDateString("en-CA");
const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export function CalendarTab({ pinned, date, setDate, schedule }: Props) {
  const [sub, setSub] = useState<Sub>("calendar");
  const [cursor, setCursor] = useState(() => {
    const d = new Date(`${date}T00:00:00`);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const today = ymd(new Date());
  const timed = sortBySetTime(pinned).filter((a) => a.start);

  const first = cursor.getDay();
  const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));

  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const isFestDay = date === today;
  const playing = isFestDay ? timed.filter((a) => mins(a.start!) <= nowM && nowM < mins(a.end ?? a.start!) + (a.end && a.end < a.start! ? 1440 : 0)) : [];
  const next = isFestDay ? timed.find((a) => mins(a.start!) > nowM) : timed[0];

  return (
    <section id="calendar-section" className="section">
      <div className="subtabs" role="tablist">
        {([["calendar", "Calendar", CalendarDays], ["schedule", "My Schedule", Clock], ["now", "Now Playing", Activity]] as const).map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={sub === id} className={sub === id ? "on" : ""} onClick={() => setSub(id)}>
            <Icon size={18} /> {label}
          </button>
        ))}
      </div>

      {sub === "calendar" && (
        <>
          <div className="cal-head">
            <div>
              <h2>Festival Calendar</h2>
              <p className="section-sub">{cursor.toLocaleDateString([], { month: "long", year: "numeric" })}</p>
            </div>
            <div className="cal-nav">
              <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
              <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="cal-grid" role="grid">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="cal-dow">{d}</div>)}
            {cells.map((n, i) => {
              if (!n) return <div key={i} className="cal-cell empty" />;
              const iso = ymd(new Date(cursor.getFullYear(), cursor.getMonth(), n));
              const fest = iso === date;
              return (
                <button key={i} className={`cal-cell ${iso === today ? "today" : ""} ${fest ? "fest" : ""}`} onClick={() => setDate(iso)}
                  aria-label={`${iso}${fest ? `, festival day, ${timed.length} sets` : ""}`}>
                  <span>{n}</span>
                  {fest && <em>{timed.length ? `${timed.length} set${timed.length === 1 ? "" : "s"}` : "Fest"}</em>}
                </button>
              );
            })}
          </div>
          <p className="section-sub cal-hint">Tap a day to set your festival day. Alerts and calendar export use it.</p>
        </>
      )}

      {sub === "schedule" && schedule}

      {sub === "now" && (
        <div className="now-wrap">
          {!isFestDay && <p className="empty-state">Now Playing goes live on your festival day ({new Date(`${date}T00:00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}).</p>}
          {playing.map((a) => (
            <div key={a.id} className="now-card live">
              <span className="live-dot" /> <strong>{a.name}</strong>
              <small>{a.stage ?? "Stage TBA"} · until {formatTime(a.end)}</small>
            </div>
          ))}
          {isFestDay && playing.length === 0 && <p className="empty-state">None of your pinned sets are on right now.</p>}
          {next && (
            <div className="now-card">
              <small>UP NEXT</small>
              <strong>{next.name}</strong>
              <small>{formatTime(next.start)}{next.stage ? ` · ${next.stage}` : ""}</small>
            </div>
          )}
          {!timed.length && <p className="empty-state">Pin artists with set times to see them here.</p>}
        </div>
      )}
    </section>
  );
}
