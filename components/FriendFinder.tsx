"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Map as MLMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Friend } from "@/lib/types";
import { FESTIVAL } from "@/lib/seed";
import { useToast } from "./Toast";

const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/dark";

type Props = {
  friends: Friend[];
  meetup: { lat: number; lng: number } | null;
  onSetMeetup: (p: { lat: number; lng: number }) => void;
  onPing: (f: Friend) => void;
  children?: ReactNode;
  active?: boolean;
};

export function FriendFinder({ friends, meetup, onSetMeetup, onPing, children, active = true }: Props) {
  const toast = useToast();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const meetupMarker = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [selected, setSelected] = useState<Friend | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("maplibre-gl")
      .then((ml) => {
        if (cancelled || !el.current) return;
        lib.current = ml;
        ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        const m = new ml.Map({
          container: el.current,
          style: STYLE_URL,
          center: [FESTIVAL.center.lng, FESTIVAL.center.lat],
          zoom: 15.5,
          attributionControl: { compact: true },
        });
        m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        m.on("load", () => setReady(true));
        m.on("error", (e) => console.warn("[map]", e.error?.message));
        map.current = m;
      })
      .catch(() => setMapError(true));
    const all = markers.current;
    return () => {
      cancelled = true;
      all.clear();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // MapLibre measures its container; re-measure when the tab becomes visible
  useEffect(() => {
    if (active) requestAnimationFrame(() => map.current?.resize());
  }, [active]);

  // Sync friend markers
  useEffect(() => {
    const ml = lib.current;
    if (!ready || !ml || !map.current) return;
    const seen = new Set<string>();
    for (const f of friends) {
      seen.add(f.id);
      const existing = markers.current.get(f.id);
      if (existing) {
        existing.setLngLat([f.lng, f.lat]);
        continue;
      }
      const pin = document.createElement("button");
      pin.className = "friend-pin";
      pin.dataset.name = f.name;
      pin.setAttribute("aria-label", `Show ${f.name}`);
      const img = document.createElement("img");
      img.src = f.image;
      img.alt = f.name;
      pin.appendChild(img);
      pin.addEventListener("click", () => setSelected(f));
      markers.current.set(f.id, new ml.Marker({ element: pin }).setLngLat([f.lng, f.lat]).addTo(map.current));
    }
    for (const [id, mk] of markers.current) {
      if (seen.has(id)) continue;
      mk.remove();
      markers.current.delete(id);
    }
  }, [friends, ready]);

  // Sync meetup marker
  useEffect(() => {
    const ml = lib.current;
    if (!ready || !ml || !map.current) return;
    meetupMarker.current?.remove();
    meetupMarker.current = null;
    if (!meetup) return;
    const pin = document.createElement("div");
    pin.className = "meetup-pin";
    pin.textContent = "📍";
    meetupMarker.current = new ml.Marker({ element: pin, anchor: "bottom" }).setLngLat([meetup.lng, meetup.lat]).addTo(map.current);
  }, [meetup, ready]);

  const dropPin = () => {
    if (!map.current) return toast("Map is still loading…");
    const c = map.current.getCenter();
    onSetMeetup({ lat: c.lat, lng: c.lng });
    toast("📍 Meetup point set at map center!", 3000);
  };

  const live = selected ? friends.find((f) => f.id === selected.id) ?? selected : null;

  return (
    <section id="map-finder" className="section">
      <div className="section-header">
        <h2>FRIEND FINDER</h2>
        <div className="controls">
          <button className="action-btn" onClick={dropPin}>📍 Drop Meetup Pin</button>
          <div className="live-indicator"><span className="dot" /> LIVE LOCATION SHARING</div>
        </div>
      </div>
      {children}
      <div className="map-container" ref={el}>
        {mapError && <p className="empty-state">Map couldn’t load. Check your connection.</p>}
      </div>

      {live && (
        <div className="friend-modal active" role="dialog" aria-modal="true" aria-label={live.name} onClick={() => setSelected(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="close-modal" onClick={() => setSelected(null)} aria-label="Close">&times;</button>
            <div className="friend-profile">
              <img src={live.image} alt={live.name} />
              <h3>{live.name}</h3>
              <p className="status-text">“{live.status}”</p>
              <div className="friend-stats">
                <span>🔋 {live.battery}%</span>
                <span>📍 {live.location || "Unknown"}</span>
              </div>
              <button className="action-btn" onClick={() => {
                onPing(live);
                setSelected(null);
              }}>👋 Ping</button>
            </div>
          </div>
        </div>
      )}

      <p className="map-note">Tap a friend to see their status. “Drop Meetup Pin” marks the map center for your squad.</p>
    </section>
  );
}
