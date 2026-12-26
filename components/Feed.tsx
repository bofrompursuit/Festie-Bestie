"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { Globe, Heart, Users } from "lucide-react";
import { supabase, isDemo } from "@/lib/supabase";
import { artistArt } from "@/lib/art";
import { avatarUrl } from "@/lib/geo";
import type { Artist } from "@/lib/types";

type Item = { key: string; who: string | null; artist: string; genre: string; at: number; saves?: number };

const ago = (t: number) => {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  return `${Math.round(s / 86400)}d`;
};

function demoFeed(artists: Artist[], friends: boolean): Item[] {
  const names = ["Sarah", "Mike", "Jess"];
  return artists.slice(0, 8).map((a, i) => ({
    key: `d${i}`, who: friends ? names[i % 3] : null, artist: a.name, genre: a.genre,
    at: Date.now() - (i * 7 + 3) * 60_000, saves: friends ? undefined : 40 - i * 4,
  }));
}

export function Feed({ userId, artists, active }: { userId: string | null; artists: Artist[]; active: boolean }) {
  const [mode, setMode] = useState<"everyone" | "friends">("everyone");
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    let gone = false;
    const load = async () => {
      if (isDemo || !supabase || !userId) return demoFeed(artists, mode === "friends");
      if (mode === "everyone") {
        const { data, error } = await supabase.rpc("feed_everyone", { max_rows: 30 });
        if (error) throw error;
        return (data as { artist_id: string; artist_name: string; genre: string; saves: number; last_saved_at: string }[])
          .map((r) => ({ key: r.artist_id, who: null, artist: r.artist_name, genre: r.genre, at: Date.parse(r.last_saved_at), saves: r.saves }));
      }
      const { data, error } = await supabase.rpc("feed_friends", { max_rows: 50 });
      if (error) throw error;
      return (data as { user_id: string; display_name: string; artist_id: string; artist_name: string; genre: string; saved_at: string }[])
        .map((r) => ({ key: r.user_id + r.artist_id, who: r.display_name, artist: r.artist_name, genre: r.genre, at: Date.parse(r.saved_at) }));
    };
    load()
      .then((r) => !gone && (setItems(r), setErr(null)))
      .catch((e) => !gone && setErr(e.message ?? "Couldn’t load the feed."));
    return () => {
      gone = true;
    };
  }, [active, mode, userId, artists]);

  const switchMode = (m: typeof mode) => {
    setItems(null);
    setMode(m);
  };

  return (
    <section id="feed-section" className="section">
      <h2 className="gradient-title">FEED</h2>
      <p className="section-sub">What the festival world is saving right now.</p>
      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={mode === "everyone"} className={mode === "everyone" ? "on" : ""} onClick={() => switchMode("everyone")}><Globe size={18} /> Everyone</button>
        <button role="tab" aria-selected={mode === "friends"} className={mode === "friends" ? "on" : ""} onClick={() => switchMode("friends")}><Users size={18} /> Friends</button>
      </div>
      {err && <p className="squad-error" role="alert">{err}</p>}
      {!items && !err && (
        <div className="feed-list">{[0, 1, 2].map((i) => <div key={i} className="feed-skel" />)}</div>
      )}
      {items && items.length === 0 && (
        <p className="empty-state">{mode === "friends" ? "Nothing from your group yet. Invite friends from the Groups tab." : "No saves yet this week. Be the first: pin an artist!"}</p>
      )}
      {items && items.length > 0 && (
        <ul className="feed-list">
          {items.map((it) => (
            <li key={it.key} className="feed-item">
              <img className="feed-avatar" src={it.who ? avatarUrl(it.who) : artistArt(it.artist, it.genre)} alt="" />
              <div className="feed-body">
                <p>
                  {it.who ? <><strong>{it.who}</strong> saved </> : null}
                  <strong className="feed-artist">{it.artist}</strong>
                  {!it.who && it.saves ? <> · <Heart size={13} className="inline-icon" /> {it.saves} save{it.saves === 1 ? "" : "s"}</> : null}
                </p>
                <small>{it.genre || "Artist"} · {ago(it.at)} ago</small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
