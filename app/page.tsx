"use client";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Friend } from "@/lib/types";
import { DEMO_FRIENDS } from "@/lib/seed";
import { usePersistentState } from "@/lib/storage";
import { useFavorites, useLineup, useSession } from "@/lib/cloud";
import { useSquad } from "@/lib/squad";
import { isDemo } from "@/lib/supabase";
import { parseLineupText, type ParsedArtist } from "@/lib/parseLineup";
import { ocrImage } from "@/lib/ocr";
import { avatarUrl } from "@/lib/geo";
import { sortBySetTime, formatTime } from "@/lib/time";
import { ToastProvider, useToast } from "@/components/Toast";
import { Lineup } from "@/components/Lineup";
import { FriendFinder } from "@/components/FriendFinder";
import { SquadPanel } from "@/components/SquadPanel";
import { Favorites } from "@/components/Favorites";
import { Survival } from "@/components/Survival";
import { Schedule } from "@/components/Schedule";
import { Chat } from "@/components/Chat";
import { ScanModal } from "@/components/ScanModal";
import { ImportReview } from "@/components/ImportReview";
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
const addHour = (hhmm?: string) => {
  if (!hhmm) return undefined;
  const [h, m] = hhmm.split(":").map(Number);
  return `${String((h + 1) % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

function useDemoSquad() {
  const toast = useToast();
  const [friends, setFriends] = useState<Friend[]>(() => DEMO_FRIENDS.map((f) => ({ ...f, image: avatarUrl(f.name) })));
  const [meetup, setMeetup] = usePersistentState<{ lat: number; lng: number } | null>("fb:meetup", null);
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: "m0", sender: "Sarah", text: "Where is everyone heading?? 🎪", mine: false, at: 0 }]);
  useEffect(() => {
    if (!isDemo) return;
    const t = setInterval(() => setFriends((fs) => fs.map((f) => ({ ...f, lat: f.lat + (Math.random() - 0.5) * 3e-4, lng: f.lng + (Math.random() - 0.5) * 3e-4 }))), 3000);
    return () => clearInterval(t);
  }, []);
  const send = (text: string) => {
    setMessages((m) => [...m, { id: uid(), sender: "You", text, mine: true, at: Date.now() }]);
    setTimeout(() => {
      const f = DEMO_FRIENDS[Math.floor(Math.random() * DEMO_FRIENDS.length)];
      const replies = ["Omg yes! ⚡️", "On my way! 🏃‍♀️", "Meet at the left speaker?", "Wait for me!!", "This set is gonna be INSANE 🔥"];
      setMessages((m) => [...m, { id: uid(), sender: f.name, text: replies[Math.floor(Math.random() * replies.length)], mine: false, at: Date.now() }]);
    }, 1500 + Math.random() * 1500);
  };
  return { friends, meetup, setMeetup, messages, send, ping: (f: Friend) => toast(`👋 Pinged ${f.name}! (demo)`), memberCount: friends.length + 1 };
}

function App() {
  const toast = useToast();
  const { userId, error: authError } = useSession();
  const { artists, addArtists } = useLineup(userId);
  const { favorites, toggle: toggleFavorite } = useFavorites(userId);
  const live = useSquad(userId, toast);
  const demo = useDemoSquad();
  const squadLive = !isDemo && !!live.squad;
  const friends = squadLive ? live.friends : isDemo ? demo.friends : [];
  const meetup = squadLive ? live.meetup : isDemo ? demo.meetup : null;

  const [scan, setScan] = useState<{ status: string; details: string } | null>(null);
  const [review, setReview] = useState<{ source: string; items: ParsedArtist[] } | null>(null);
  const [watch, setWatch] = useState<{ title: string; body: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (authError) toast(`Offline mode: ${authError}`, 6000);
  }, [authError, toast]);

  // Invite links: ?join=CODE
  const { join, squad, name, setName } = live;
  const handledInvite = useRef(false);
  useEffect(() => {
    const code = new URLSearchParams(location.search).get("join");
    if (!code || !userId || squad || handledInvite.current) return;
    handledInvite.current = true;
    history.replaceState(null, "", location.pathname);
    const n = name || window.prompt("You've been invited to a squad! What's your name?")?.trim();
    if (!n) return;
    if (!name) setName(n.slice(0, 40));
    join(code);
  }, [userId, squad, name, setName, join]);

  const pinned = artists.filter((a) => favorites.includes(a.id));

  const reviewParsed = (source: string, text: string) => {
    const known = new Set(artists.map((a) => a.name.toLowerCase()));
    const items = parseLineupText(text).filter((p) => !known.has(p.name.toLowerCase()));
    if (!items.length) return toast(`No new artist names found in that ${source.toLowerCase()}.`, 5000);
    setReview({ source, items });
  };

  const onPoster = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScan({ status: "Reading poster…", details: "Loading text recognizer" });
    try {
      const text = await ocrImage(file, (pct) => setScan({ status: "Reading poster…", details: `${pct}% scanned` }));
      setScan(null);
      reviewParsed("Poster", text);
    } catch (err) {
      console.error("[ocr]", err);
      setScan(null);
      toast("Couldn’t read that image. Try a sharper, well-lit photo.", 5000);
    }
  };

  const onLink = () => toast("Link import is coming in the next update.");

  const confirmImport = async (items: ParsedArtist[]) => {
    setReview(null);
    await addArtists(items.map((p) => ({ name: p.name, genre: "Imported", image: avatarUrl(p.name), start: p.start, end: addHour(p.start) })));
    toast(`✅ Added ${items.length} artist${items.length === 1 ? "" : "s"}.`);
  };

  const enableAlerts = async () => {
    const next = sortBySetTime(pinned).find((a) => a.start);
    const body = next ? `${next.name} starts at ${formatTime(next.start)}${next.stage ? ` on ${next.stage}` : ""}!` : "Pin artists to get set alerts.";
    setWatch({ title: next ? "SET ALERT" : "NO SETS PINNED", body });
    if ("Notification" in window && (await Notification.requestPermission()) === "granted" && next) {
      new Notification("⌚ Festie Bestie", { body });
    }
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
        <Lineup artists={artists} favorites={favorites} onToggle={toggleFavorite} onScanPoster={() => fileInput.current?.click()} onImportLink={onLink} />
        <FriendFinder
          friends={friends}
          meetup={meetup}
          onSetMeetup={squadLive ? live.setMeetup : isDemo ? demo.setMeetup : () => toast("Join a squad to share a meetup pin.")}
          onPing={squadLive ? live.ping : demo.ping}
        >
          <SquadPanel demo={isDemo} {...live} />
        </FriendFinder>
        <Favorites pinned={pinned} onToggle={toggleFavorite} />
        <Survival />
        <Schedule pinned={pinned} onEnableAlerts={enableAlerts} />
      </main>

      {(isDemo || squadLive) && (
        <Chat
          messages={squadLive ? live.messages : demo.messages}
          onSend={squadLive ? live.send : demo.send}
          memberCount={squadLive ? live.memberCount : demo.memberCount}
        />
      )}
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={onPoster} />
      {scan && <ScanModal {...scan} />}
      {review && <ImportReview {...review} onConfirm={confirmImport} onCancel={() => setReview(null)} />}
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
