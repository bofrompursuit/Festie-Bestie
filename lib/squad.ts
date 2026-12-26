"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { usePersistentState } from "./storage";
import { avatarUrl, distanceMeters, formatDistance } from "./geo";
import type { ChatMessage, Friend } from "./types";

export type Squad = { id: string; code: string; name: string; meetup_lat: number | null; meetup_lng: number | null };
type MsgRow = { id: string; user_id: string; sender_name: string; text: string; created_at: string };
type PresenceMeta = { name: string; lat?: number; lng?: number; battery?: number; at: number };

const toMsg = (r: MsgRow, me: string | null): ChatMessage => ({
  id: r.id, sender: r.sender_name, text: r.text, mine: r.user_id === me, at: Date.parse(r.created_at),
});

async function readBattery(): Promise<number | undefined> {
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
  try {
    return nav.getBattery ? Math.round((await nav.getBattery()).level * 100) : undefined;
  } catch {
    return undefined;
  }
}

/** Squad membership, live presence/locations, meetup pin, pings and chat over Supabase Realtime. */
export function useSquad(userId: string | null, notify: (msg: string) => void) {
  const [squadId, setSquadId] = usePersistentState<string | null>("fb:squad", null);
  const [name, setName] = usePersistentState("fb:name", "");
  const [sharing, setSharing] = usePersistentState("fb:sharing", false);
  const [squad, setSquad] = useState<Squad | null>(null);
  const [members, setMembers] = useState<(PresenceMeta & { id: string })[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const channel = useRef<RealtimeChannel | null>(null);
  const joined = useRef(false);
  const notifyRef = useRef(notify);
  useEffect(() => void (notifyRef.current = notify));

  // Load squad row
  useEffect(() => {
    if (!supabase || !userId || !squadId) return;
    supabase.from("squads").select("id,code,name,meetup_lat,meetup_lng").eq("id", squadId).maybeSingle()
      .then(({ data, error: e }) => {
        if (e || !data) {
          setSquad(null);
          return setSquadId(null);
        }
        setSquad(data as Squad);
      });
  }, [userId, squadId, setSquadId]);

  // Keep profile name in sync
  useEffect(() => {
    if (!supabase || !userId || !name.trim()) return;
    supabase.from("profiles").upsert({ id: userId, display_name: name.trim().slice(0, 40) }).then(() => {});
  }, [userId, name]);

  // Realtime channel: presence + chat + meetup + pings
  const sid = squad?.id;
  useEffect(() => {
    if (!supabase || !userId || !sid) return;
    const sb = supabase;
    let cancelled = false;
    (async () => {
      const { data } = await sb.from("messages").select("id,user_id,sender_name,text,created_at")
        .eq("squad_id", sid).order("created_at", { ascending: false }).limit(50);
      if (!cancelled && data) setMessages((data as MsgRow[]).reverse().map((r) => toMsg(r, userId)));

      await sb.realtime.setAuth();
      if (cancelled) return;
      const ch = sb.channel(`squad:${sid}`, { config: { private: true, presence: { key: userId } } });
      ch.on("presence", { event: "sync" }, () => {
        const state = ch.presenceState<PresenceMeta>();
        setMembers(Object.entries(state).map(([id, metas]) => ({ id, ...metas[metas.length - 1] })));
      })
        .on("broadcast", { event: "ping" }, ({ payload }) => {
          if (payload?.to === userId) notifyRef.current(`👋 ${payload.from} pinged you!`);
        })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `squad_id=eq.${sid}` }, ({ new: r }) => {
          const m = toMsg(r as MsgRow, userId);
          setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "squads", filter: `id=eq.${sid}` }, ({ new: r }) => {
          setSquad((cur) => {
            const next = r as Squad;
            if (cur && next.meetup_lat !== cur.meetup_lat && next.meetup_lat != null) notifyRef.current("📍 New squad meetup point!");
            return next;
          });
        })
        .subscribe((status, err) => {
          joined.current = status === "SUBSCRIBED";
          if (status === "SUBSCRIBED") ch.track({ name: name || "Festie", at: Date.now() });
          if (status === "CHANNEL_ERROR") setError(err?.message ?? "Realtime connection failed");
        });
      channel.current = ch;
    })();
    return () => {
      cancelled = true;
      joined.current = false;
      if (channel.current) sb.removeChannel(channel.current);
      channel.current = null;
      setMembers([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- name changes are pushed via track below
  }, [userId, sid]);

  // Geolocation (opt-in) -> presence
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

  // Push my state to presence (throttled by watchPosition cadence)
  useEffect(() => {
    const ch = channel.current;
    if (!ch || !joined.current) return;
    readBattery().then((battery) =>
      ch.track({ name: name || "Festie", at: Date.now(), battery, ...(sharing && me ? me : {}) }),
    );
  }, [me, sharing, name, members.length]);

  const friends: Friend[] = members
    .filter((m) => m.id !== userId && m.lat != null && m.lng != null)
    .map((m) => ({
      id: m.id, name: m.name, image: avatarUrl(m.name), lat: m.lat!, lng: m.lng!, battery: m.battery ?? 0,
      status: `Updated ${new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`,
      location: me ? formatDistance(distanceMeters(me, { lat: m.lat!, lng: m.lng! })) : "Live",
    }));

  const run = useCallback(async (fn: "create_squad" | "join_squad", arg: Record<string, string>) => {
    if (!supabase) return;
    setError(null);
    const { data, error: e } = await supabase.rpc(fn, arg);
    if (e) return setError(e.message.includes("not found") ? "No squad with that code." : e.message);
    setSquad(data as Squad);
    setSquadId((data as Squad).id);
  }, [setSquadId]);

  const leave = useCallback(async () => {
    if (supabase && userId && squadId) await supabase.from("squad_members").delete().match({ squad_id: squadId, user_id: userId });
    setSquadId(null);
    setSquad(null);
    setMessages([]);
  }, [userId, squadId, setSquadId]);

  const setMeetup = useCallback(async (p: { lat: number; lng: number }) => {
    if (!supabase || !squad) return;
    setSquad({ ...squad, meetup_lat: p.lat, meetup_lng: p.lng });
    const { error: e } = await supabase.from("squads")
      .update({ meetup_lat: p.lat, meetup_lng: p.lng, meetup_set_at: new Date().toISOString() }).eq("id", squad.id);
    if (e) notifyRef.current("Couldn’t save meetup pin.");
  }, [squad]);

  const ping = useCallback((f: Friend) => {
    channel.current?.send({ type: "broadcast", event: "ping", payload: { to: f.id, from: name || "A friend" } });
  }, [name]);

  const send = useCallback(async (text: string) => {
    if (!supabase || !squad) return;
    const { data, error: e } = await supabase.from("messages")
      .insert({ squad_id: squad.id, sender_name: (name || "Festie").slice(0, 40), text })
      .select("id,user_id,sender_name,text,created_at").single();
    if (e) return notifyRef.current("Message failed to send.");
    const m = toMsg(data as MsgRow, userId);
    setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
  }, [squad, name, userId]);

  return {
    squad, name, setName, sharing, setSharing, friends, memberCount: members.length, messages, error,
    meetup: squad?.meetup_lat != null && squad.meetup_lng != null ? { lat: squad.meetup_lat, lng: squad.meetup_lng } : null,
    create: (n: string) => run("create_squad", { squad_name: n }),
    join: (code: string) => run("join_squad", { squad_code: code }),
    leave, setMeetup, ping, send,
  };
}
