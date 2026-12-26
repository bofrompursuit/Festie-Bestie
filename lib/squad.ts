"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { usePersistentState } from "./storage";
import { avatarUrl, distanceMeters, formatDistance } from "./geo";
import type { ChatMessage, Friend } from "./types";

export type Squad = { id: string; code: string; name: string; meetup_lat: number | null; meetup_lng: number | null };
type MsgRow = { id: string; user_id: string; sender_name: string; text: string; created_at: number };
type Member = { id: string; name: string; lat: number | null; lng: number | null; battery: number | null; at: number };
type State = { squad: Squad; members: Member[]; messages: MsgRow[]; pings: { id: string; from_name: string }[]; now: number };

const POLL_MS = 4000;
const toMsg = (r: MsgRow, me: string | null): ChatMessage => ({ id: r.id, sender: r.sender_name, text: r.text, mine: r.user_id === me, at: r.created_at });

async function readBattery(): Promise<number | undefined> {
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
  try {
    return nav.getBattery ? Math.round((await nav.getBattery()).level * 100) : undefined;
  } catch {
    return undefined;
  }
}

/** Squad membership, live locations, meetup pin, pings and chat — polled from the Cloudflare D1 API. */
export function useSquad(userId: string | null, notify: (msg: string) => void) {
  const [squadId, setSquadId] = usePersistentState<string | null>("fb:squad", null);
  const [name, setName] = usePersistentState("fb:name", "");
  const [sharing, setSharing] = usePersistentState("fb:sharing", false);
  const [squad, setSquad] = useState<Squad | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const since = useRef(0);
  const seenPings = useRef(new Set<string>());
  const notifyRef = useRef(notify);
  useEffect(() => void (notifyRef.current = notify));

  // Keep display name in sync
  useEffect(() => {
    if (!userId || !name.trim()) return;
    const t = setTimeout(() => api("me", { method: "PUT", body: { name: name.trim() } }).catch(() => {}), 600);
    return () => clearTimeout(t);
  }, [userId, name]);

  // Poll squad state (only while the page is visible)
  useEffect(() => {
    if (!userId || !squadId) return;
    let stop = false;
    since.current = 0;
    const poll = async () => {
      if (stop || document.hidden) return;
      try {
        const s = await api<State>(`squads/${squadId}/state?since=${Math.max(0, since.current - 5000)}`);
        if (stop) return;
        setSquad((cur) => {
          if (cur && s.squad.meetup_lat != null && (s.squad.meetup_lat !== cur.meetup_lat || s.squad.meetup_lng !== cur.meetup_lng)) notifyRef.current("📍 New squad meetup point!");
          return s.squad;
        });
        setMembers(s.members);
        if (s.messages.length) setMessages((cur) => {
          const ids = new Set(cur.map((m) => m.id));
          const add = s.messages.filter((m) => !ids.has(m.id)).map((m) => toMsg(m, userId));
          return add.length ? [...cur, ...add] : cur;
        });
        for (const p of s.pings) if (!seenPings.current.has(p.id)) {
          seenPings.current.add(p.id);
          if (since.current) notifyRef.current(`👋 ${p.from_name} pinged you!`);
        }
        since.current = s.now;
        setError(null);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 403 || e.status === 404)) {
          setSquad(null);
          setSquadId(null);
        } else setError("Reconnecting…");
      }
    };
    poll();
    const t = setInterval(poll, POLL_MS);
    const onVis = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", onVis);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [userId, squadId, setSquadId]);

  // Geolocation (opt-in)
  useEffect(() => {
    if (!sharing || !("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (p) => setMe({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => {
        setSharing(false);
        notifyRef.current(e.code === e.PERMISSION_DENIED ? "Location permission denied." : "Couldn’t get your location.");
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [sharing, setSharing]);

  // Push my location/battery (throttled to one write per 10s)
  const lastPush = useRef(0);
  useEffect(() => {
    if (!userId || !squad) return;
    const push = async () => {
      lastPush.current = Date.now();
      const battery = await readBattery();
      api(`squads/${squad.id}/presence`, { method: "POST", body: { battery, ...(sharing && me ? me : { lat: null, lng: null }) } }).catch(() => {});
    };
    const wait = Math.max(0, 10_000 - (Date.now() - lastPush.current));
    const t = setTimeout(push, wait);
    return () => clearTimeout(t);
  }, [userId, squad, me, sharing]);

  const friends: Friend[] = members
    .filter((m) => m.id !== userId && m.lat != null && m.lng != null)
    .map((m) => ({
      id: m.id, name: m.name || "Festie", image: avatarUrl(m.name || m.id), lat: m.lat!, lng: m.lng!, battery: m.battery ?? 0,
      status: `Updated ${new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`,
      location: me ? formatDistance(distanceMeters(me, { lat: m.lat!, lng: m.lng! })) : "Live",
    }));

  const enter = useCallback(async (path: string, body: Record<string, string>) => {
    setError(null);
    try {
      const s = await api<Squad>(path, { method: "POST", body });
      setMessages([]);
      setSquad(s);
      setSquadId(s.id);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [setSquadId]);

  const leave = useCallback(async () => {
    if (squadId) await api(`squads/${squadId}/leave`, { method: "POST", body: {} }).catch(() => {});
    setSquadId(null);
    setSquad(null);
    setMembers([]);
    setMessages([]);
  }, [squadId, setSquadId]);

  const setMeetup = useCallback(async (p: { lat: number; lng: number }) => {
    if (!squad) return;
    setSquad({ ...squad, meetup_lat: p.lat, meetup_lng: p.lng });
    api(`squads/${squad.id}/meetup`, { method: "POST", body: p }).catch(() => notifyRef.current("Couldn’t save meetup pin."));
  }, [squad]);

  const ping = useCallback((f: Friend) => {
    if (!squad) return;
    api(`squads/${squad.id}/ping`, { method: "POST", body: { to: f.id, from: name || "A friend" } })
      .then(() => notifyRef.current(`👋 Pinged ${f.name}!`), () => notifyRef.current("Ping failed."));
  }, [squad, name]);

  const send = useCallback(async (text: string) => {
    if (!squad) return;
    try {
      const r = await api<MsgRow>(`squads/${squad.id}/messages`, { method: "POST", body: { text, name: name || "Festie" } });
      const m = toMsg(r, userId);
      setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
    } catch (e) {
      notifyRef.current((e as Error).message || "Message failed to send.");
    }
  }, [squad, name, userId]);

  return {
    squad, name, setName, sharing, setSharing, friends, memberCount: members.length, messages, error,
    meetup: squad?.meetup_lat != null && squad.meetup_lng != null ? { lat: squad.meetup_lat, lng: squad.meetup_lng } : null,
    create: (n: string) => enter("squads", { name: n }),
    join: (code: string) => enter("squads/join", { code }),
    leave, setMeetup, ping, send,
  };
}
