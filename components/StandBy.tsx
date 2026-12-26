"use client";
import { useEffect, useState } from "react";
import type { Artist } from "@/lib/types";
import { formatTime, sortBySetTime } from "@/lib/time";
import { FESTIVALS } from "@/lib/festivals";

const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * Glanceable, high-contrast view for StandBy / always-on / folded cover displays.
 * Shown by CSS only on short landscape or very small viewports; "Open app" dismisses it for the session.
 */
/** Next festival to count down to: the user's chosen fest date if it's ahead, else the next fest on the calendar (approximate). */
function nextFest(now: Date, festName: string, festDate: string, festWhere = "") {
  if (festDate) {
    const at = new Date(`${festDate}T12:00:00`);
    if (at > now) return { name: festName, at, approx: false, where: festWhere && festWhere !== "Location TBA" ? `${festWhere} · ${at.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}` : "" };
  }
  const m = now.getMonth() + 1;
  const f = [...FESTIVALS].sort((a, b) => ((a.month - m + 12) % 12 || 12) - ((b.month - m + 12) % 12 || 12))[0];
  const y = now.getFullYear() + (f.month <= m ? 1 : 0);
  return { name: f.name, at: new Date(y, f.month - 1, 1, 12), approx: true, where: f.city };
}
const pad = (n: number) => String(n).padStart(2, "0");

export function StandBy({ pinned, date, meetupSet, festName, festDate, festWhere }: { pinned: Artist[]; date: string; meetupSet: boolean; festName: string; festDate: string; festWhere?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [forced, setForced] = useState(false);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 1000);
    // Folding a Duo shrinks the viewport from the wide inner screen to the cover screen: show StandBy then.
    let w = window.innerWidth;
    const onResize = () => {
      const nw = window.innerWidth;
      if (w > 720 && nw <= 720) { setForced(true); setDismissed(false); }
      if (nw > 720) setForced(false);
      w = nw;
    };
    window.addEventListener("resize", onResize);
    return () => { clearInterval(t); window.removeEventListener("resize", onResize); };
  }, []);
  if (dismissed || !now) return null;

  const today = now.toLocaleDateString("en-CA") === date;
  const nowM = now.getHours() * 60 + now.getMinutes();
  const timed = sortBySetTime(pinned).filter((a) => a.start);
  const live = today ? timed.find((a) => mins(a.start!) <= nowM && nowM < mins(a.end ?? a.start!)) : undefined;
  const next = today ? timed.find((a) => mins(a.start!) > nowM) : timed[0];
  const inMin = next && today ? mins(next.start!) - nowM : null;
  const fest = nextFest(now, festName, festDate, festWhere);
  const left = Math.max(0, fest.at.getTime() - now.getTime());
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, mi = Math.floor(left / 6e4) % 60, se = Math.floor(left / 1e3) % 60;

  return (
    <div className={forced ? "standby sb-forced" : "standby"} role="region" aria-label="StandBy glance">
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
        {!live && today && next && (<><small>UP NEXT{inMin != null ? ` · ${inMin} MIN` : ""}</small><strong>{next.name}</strong><span>{formatTime(next.start)}{next.stage ? ` · ${next.stage}` : ""}</span></>)}
        {!live && !(today && next) && (
          <>
            <small>NEXT FEST{fest.approx ? " · EST." : ""}</small>
            <strong>{fest.name}</strong>
            <div className="sb-count" aria-label={`${d} days ${h} hours ${mi} minutes until ${fest.name}`}>
              <b>{d}<i>days</i></b><b>{pad(h)}<i>hrs</i></b><b>{pad(mi)}<i>min</i></b><b>{pad(se)}<i>sec</i></b>
            </div>
            <span>{fest.where || fest.at.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}{fest.approx ? ` · ${fest.at.toLocaleDateString([], { month: "long" })}` : ""}</span>
          </>
        )}
        {meetupSet && <span className="sb-meet">📍 Meetup pin is set</span>}
      </div>
      <button className="sb-exit" onClick={() => setDismissed(true)}>Open app</button>
    </div>
  );
}
