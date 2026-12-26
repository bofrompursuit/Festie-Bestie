"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Festival, Genre, Region } from "./festivals";

type EventRow = { id: string; name: string; city: string; region: string; genre: string; date: string | null; image: string | null; created_by: string };
type GoingState = { mine: string[]; homies: Record<string, string[]>; events: EventRow[] };
export type NewEvent = { name: string; city: string; date: string; genre: Genre; region: Region | "Other"; image?: string | null };
export type EventPreview = { name: string; city: string; date: string | null; genre: string; region: string; image: string | null; url: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const eventToFestival = (e: EventRow, me: string | null): Festival & { mineEvent?: boolean } => {
  const d = e.date ? new Date(`${e.date}T12:00:00`) : null;
  return {
    id: e.id, name: e.name, city: e.city || "Location TBA", region: e.region as Region, genre: e.genre as Genre,
    when: d ? d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "Date TBA",
    month: d ? d.getMonth() + 1 : 13, date: e.date ?? undefined, image: e.image ?? undefined, mineEvent: e.created_by === me,
  };
};
export { MONTHS };

/** "I'm going" + user-added events, shared with squad mates. */
export function useGoing(userId: string | null, notify: (m: string) => void) {
  const [state, setState] = useState<GoingState>({ mine: [], homies: {}, events: [] });
  const refresh = useCallback(() => {
    if (!userId) return;
    api<GoingState>("going").then(setState, () => {});
  }, [userId]);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 60_000);
    return () => clearInterval(t);
  }, [refresh]);

  const toggle = useCallback((id: string) => {
    if (!userId) return notify("Connecting… try again in a moment.");
    const going = state.mine.includes(id);
    setState((s) => ({ ...s, mine: going ? s.mine.filter((x) => x !== id) : [...s.mine, id] }));
    api(`going/${encodeURIComponent(id)}`, { method: going ? "DELETE" : "PUT" }).catch(() => { notify("Couldn’t save. Check your connection."); refresh(); });
  }, [userId, state.mine, notify, refresh]);

  const addEvent = useCallback(async (e: NewEvent) => {
    const ev = await api<EventRow>("events", { method: "POST", body: e });
    setState((s) => ({ ...s, mine: [...s.mine, ev.id], events: [...s.events, ev] }));
    return ev;
  }, []);

  const preview = useCallback((url: string) => api<EventPreview>("events/preview", { method: "POST", body: { url } }), []);

  const removeEvent = useCallback((id: string) => {
    setState((s) => ({ ...s, mine: s.mine.filter((x) => x !== id), events: s.events.filter((x) => x.id !== id) }));
    api(`events/${id}`, { method: "DELETE" }).catch(refresh);
  }, [refresh]);

  return { ...state, toggle, addEvent, removeEvent, preview, events: state.events.map((e) => eventToFestival(e, userId)) };
}
