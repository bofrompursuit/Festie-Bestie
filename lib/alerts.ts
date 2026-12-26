"use client";
import { useEffect } from "react";
import type { Artist } from "./types";

const LEAD_MIN = 15;

export async function showNotification(title: string, body: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) await reg.showNotification(title, { body, icon: "/brand/icon-192.png", badge: "/brand/icon-192.png", tag: body });
  else new Notification(title, { body, icon: "/brand/icon-192.png" });
  return true;
}

/** Fires a notification LEAD_MIN before each pinned set while the app is open (no push server needed). */
export function useSetAlerts(sets: Artist[], date: string, enabled: boolean, onFire: (msg: string) => void) {
  const key = sets.map((s) => `${s.id}@${s.start}`).join(",");
  useEffect(() => {
    if (!enabled || !date) return;
    const now = Date.now();
    const timers = sets
      .filter((a) => a.start)
      .map((a) => {
        const at = new Date(`${date}T${a.start}:00`).getTime() - LEAD_MIN * 60_000;
        if (Number.isNaN(at) || at < now || at - now > 2 ** 31 - 1) return null;
        return setTimeout(() => {
          const msg = `${a.name} starts in ${LEAD_MIN} min${a.stage ? ` at ${a.stage}` : ""}!`;
          onFire(`⌚ ${msg}`);
          showNotification("⌚ Festie Bestie", msg);
        }, at - now);
      });
    return () => timers.forEach((t) => t && clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on set ids/times
  }, [key, date, enabled]);
}
