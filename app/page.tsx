"use client";
import { useEffect, useState } from "react";
import type { ChatMessage, Friend } from "@/lib/types";
import { DEMO_FRIENDS } from "@/lib/seed";
import { usePersistentState } from "@/lib/storage";
import { useFavorites, useLineup, useSession } from "@/lib/cloud";
import { isDemo } from "@/lib/supabase";
import { sortBySetTime, formatTime } from "@/lib/time";
import { ToastProvider, useToast } from "@/components/Toast";
import { Lineup } from "@/components/Lineup";
import { FriendFinder } from "@/components/FriendFinder";
import { Favorites } from "@/components/Favorites";
import { Survival } from "@/components/Survival";
import { Schedule } from "@/components/Schedule";
import { Chat } from "@/components/Chat";
import { ScanModal } from "@/components/ScanModal";
import { WatchOverlay } from "@/components/WatchOverlay";

const NAV = [
  ["hero", "Home"],
  ["lineup", "Lineup"],
  ["map-finder", "Map"],
  ["schedule", "Schedule"],
  ["favorites", "My Festie"],
] as const;

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
const uid = () => crypto.randomUUID();

function App() {
  const toast = useToast();
  const { userId } = useSession();
  const { artists } = useLineup(userId);
  const { favorites, toggle: toggleFavorite } = useFavorites(userId);
  const [meetup, setMeetup] = usePersistentState<{ lat: number; lng: number } | null>("fb:meetup", null);
  const [friends, setFriends] = useState<Friend[]>(DEMO_FRIENDS);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "m0", sender: "Sarah", text: "Where is everyone heading?? 🎪", mine: false, at: 0 },
  ]);
  const [scan, setScan] = useState<{ status: string; details: string } | null>(null);
  const [watch, setWatch] = useState<{ title: string; body: string } | null>(null);

  // Demo mode: jitter friend positions (replaced by realtime presence in slice 3)
  useEffect(() => {
    const t = setInterval(() => {
      setFriends((fs) => fs.map((f) => ({ ...f, lat: f.lat + (Math.random() - 0.5) * 3e-4, lng: f.lng + (Math.random() - 0.5) * 3e-4 })));
    }, 3000);
    return () => clearInterval(t);
  }, []);

  const pinned = artists.filter((a) => favorites.includes(a.id));

  const comingSoon = (what: string) => {
    setScan({ status: `${what}…`, details: "Real import lands in the next slice." });
    setTimeout(() => setScan(null), 1500);
  };

  const enableAlerts = async () => {
    const next = sortBySetTime(pinned).find((a) => a.start);
    const body = next ? `${next.name} starts at ${formatTime(next.start)}${next.stage ? ` on ${next.stage}` : ""}!` : "Pin artists to get set alerts.";
    setWatch({ title: next ? "SET ALERT" : "NO SETS PINNED", body });
    if ("Notification" in window && (await Notification.requestPermission()) === "granted" && next) {
      new Notification("⌚ Festie Bestie", { body });
    }
  };

  const sendChat = (text: string) => {
    setMessages((m) => [...m, { id: uid(), sender: "You", text, mine: true, at: Date.now() }]);
    // Demo mode reply (replaced by realtime chat in slice 4)
    setTimeout(() => {
      const f = friends[Math.floor(Math.random() * friends.length)];
      const replies = ["Omg yes! ⚡️", "On my way! 🏃‍♀️", "Meet at the left speaker?", "Wait for me!!", "This set is gonna be INSANE 🔥"];
      setMessages((m) => [...m, { id: uid(), sender: f.name, text: replies[Math.floor(Math.random() * replies.length)], mine: false, at: Date.now() }]);
    }, 1500 + Math.random() * 1500);
  };

  return (
    <>
      <header className="main-header">
        <div className="logo">FESTIE BESTIE</div>
        {isDemo && <span className="demo-badge" title="No backend configured: data stays on this device">DEMO</span>}
        <nav>
          {NAV.map(([id, label]) => (
            <button key={id} onClick={() => scrollTo(id)}>{label}</button>
          ))}
        </nav>
      </header>

      <div id="hero" className="hero-section">
        <div className="hero-content">
          <h1>FESTIE BESTIE</h1>
          <p>YOUR ULTIMATE FESTIVAL COMPANION</p>
          <button className="cta-btn" onClick={() => scrollTo("lineup")}>EXPLORE LINEUP</button>
        </div>
      </div>

      <main className="container">
        <Lineup artists={artists} favorites={favorites} onToggle={toggleFavorite} onScanPoster={() => comingSoon("Scanning poster")} onImportLink={() => comingSoon("Importing link")} />
        <FriendFinder friends={friends} meetup={meetup} onSetMeetup={setMeetup} onPing={(f) => toast(`👋 Pinged ${f.name}!`)} />
        <Favorites pinned={pinned} onToggle={toggleFavorite} />
        <Survival />
        <Schedule pinned={pinned} onEnableAlerts={enableAlerts} />
      </main>

      <Chat messages={messages} onSend={sendChat} memberCount={friends.length + 1} />
      {scan && <ScanModal {...scan} />}
      {watch && <WatchOverlay {...watch} onClose={() => setWatch(null)} />}
    </>
  );
}

export default function Page() {
  return (
    <ToastProvider>
      <App />
    </ToastProvider>
  );
}
