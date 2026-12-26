"use client";
import { useEffect, useState } from "react";
import type { Artist } from "@/lib/types";
import { formatTime, sortBySetTime } from "@/lib/time";

const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * Glanceable, high-contrast view for StandBy / always-on / folded cover displays.
 * Shown by CSS only on short landscape or very small viewports; "Open app" dismisses it for the session.
 */
export function StandBy({ pinned, date, meetupSet }: { pinned: Artist[]; date: string; meetupSet: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, []);
  if (dismissed || !now) return null;

  const today = now.toLocaleDateString("en-CA") === date;
  const nowM = now.getHours() * 60 + now.getMinutes();
  const timed = sortBySetTime(pinned).filter((a) => a.start);
  const live = today ? timed.find((a) => mins(a.start!) <= nowM && nowM < mins(a.end ?? a.start!)) : undefined;
  const next = today ? timed.find((a) => mins(a.start!) > nowM) : timed[0];
  const inMin = next && today ? mins(next.start!) - nowM : null;

  return (
    <div className="standby" role="region" aria-label="StandBy glance">
      <div className="sb-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="sb-icon" src="/apple-touch-icon.png" alt="" width={40} height={40} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="sb-wordmark" src="/brand/logo.png" alt="Festie Bestie" width={720} height={275} />
      </div>
      <div className="sb-clock">
        <time>{now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/i, "")}</time>
        <span>{now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span>
      </div>
      <div className="sb-info">
        {live && (<><small className="sb-live">● NOW PLAYING</small><strong>{live.name}</strong><span>{live.stage ?? ""} · until {formatTime(live.end)}</span></>)}
        {!live && next && (<><small>UP NEXT{inMin != null ? ` · ${inMin} MIN` : ""}</small><strong>{next.name}</strong><span>{formatTime(next.start)}{next.stage ? ` · ${next.stage}` : ""}</span></>)}
        {!live && !next && (<><small>YOUR DAY</small><strong>No sets pinned</strong><span>Open the app to build your day</span></>)}
        {meetupSet && <span className="sb-meet">📍 Meetup pin is set</span>}
      </div>
      <button className="sb-exit" onClick={() => setDismissed(true)}>Open app</button>
    </div>
  );
}
