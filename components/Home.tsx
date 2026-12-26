"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Flame, History, MapPin, Search, Sparkles, Star } from "lucide-react";
import { FESTIVALS, GENRES, REGIONS, type Festival, type Genre, type Region } from "@/lib/festivals";
import { Thumb } from "./Thumb";
import { avatarUrl } from "@/lib/geo";
import { usePersistentState } from "@/lib/storage";

/** Demo: which festivals your homies are going to (replaced by squad data when wired). */
const HOMIES: Record<string, string[]> = { coachella: ["Sarah", "Mike"], "edc-lv": ["Jess"], lolla: ["Sarah"], "warped-orl": ["Mike", "Jess"] };

export function Home({ onOpen }: { onOpen: (f: Festival) => void }) {
  const featured = FESTIVALS.filter((f) => f.featured);
  const [slide, setSlide] = useState(0);
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState<Genre | "All">("All");
  const [region, setRegion] = useState<Region | "All">("All");
  const [homies, setHomies] = useState(false);
  const [history, setHistory] = useState(false);
  const [starred, setStarred] = usePersistentState<Genre[]>("fb:genres", []);
  const month = new Date().getMonth() + 1;

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % featured.length), 6000);
    return () => clearInterval(t);
  }, [featured.length]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return FESTIVALS.filter((f) =>
      (genre === "All" || f.genre === genre) && (region === "All" || f.region === region) &&
      (!homies || HOMIES[f.id]) && (!history || f.month < month) &&
      (!needle || [f.name, f.city, f.genre, ...(HOMIES[f.id] ?? [])].some((s) => s.toLowerCase().includes(needle))),
    ).sort((a, b) => Number(starred.includes(b.genre)) - Number(starred.includes(a.genre)) || ((a.month - month + 12) % 12) - ((b.month - month + 12) % 12));
  }, [q, genre, region, homies, history, starred, month]);

  const f = featured[slide];
  const toggleStar = (g: Genre) => setStarred(starred.includes(g) ? starred.filter((x) => x !== g) : [...starred, g]);

  return (
    <section className="home" aria-label="Home">
      <div className="home-hero">
        <div className="home-slide">
          <span className="home-slide-icon"><Flame size={20} /></span>
          <div>
            <small className="home-kicker">🔥 Just added</small>
            <h2>{f.name} is live</h2>
            <p>{f.featured}</p>
            <button className="home-cta" onClick={() => onOpen(f)}>View festival →</button>
          </div>
        </div>
        <div className="home-dots">
          <div>{featured.map((x, i) => <button key={x.id} aria-label={`Show ${x.name}`} className={i === slide ? "on" : ""} onClick={() => setSlide(i)} />)}</div>
          <div>
            <button aria-label="Previous" onClick={() => setSlide((slide - 1 + featured.length) % featured.length)}><ChevronLeft size={16} /></button>
            <button aria-label="Next" onClick={() => setSlide((slide + 1) % featured.length)}><ChevronRight size={16} /></button>
          </div>
        </div>
      </div>

      <label className="home-search">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search festivals, artists, friends, locations" />
      </label>

      <div className="home-filter">
        <h3>Genre <small>tap ☆ to personalize your feed</small></h3>
        <div className="chips">
          <button className={genre === "All" ? "chip on" : "chip"} onClick={() => setGenre("All")}>All</button>
          {GENRES.map((g) => (
            <span key={g} className="chip-wrap">
              <button className={genre === g ? "chip on" : "chip"} onClick={() => setGenre(g)}>{g}</button>
              <button className={starred.includes(g) ? "star on" : "star"} aria-label={`Favorite ${g}`} aria-pressed={starred.includes(g)} onClick={() => toggleStar(g)}>
                <Star size={14} fill={starred.includes(g) ? "currentColor" : "none"} />
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="home-filter">
        <h3>Region</h3>
        <div className="chips">
          {(["All", ...REGIONS] as const).map((r) => (
            <button key={r} className={region === r ? "chip on alt" : "chip"} onClick={() => setRegion(r)}>{r}</button>
          ))}
        </div>
      </div>

      <button className={homies ? "chip homies on" : "chip homies"} aria-pressed={homies} onClick={() => setHomies(!homies)}>
        <Sparkles size={14} /> Homies only
      </button>

      <h2 className="home-title">{history ? "Festival history" : "All festivals"}</h2>
      {list.length === 0 && <p className="home-empty">No festivals match. Try another filter.</p>}
      <div className="fest-grid">
        {list.map((x) => (
          <button key={x.id} className="fest-card" onClick={() => onOpen(x)}>
            <Thumb kind="festival" name={x.wiki ?? x.name} genre={x.genre} />
            <div className="fest-body">
              <strong>{x.name}</strong>
              <span><MapPin size={12} /> {x.city} · {x.when}</span>
              <span className="fest-tags"><em>{x.genre}</em><em>{x.region}</em></span>
              {HOMIES[x.id] && (
                <span className="fest-homies">
                  {HOMIES[x.id].map((n) => <img key={n} src={avatarUrl(n)} alt={n} title={n} />)}
                  <small>{HOMIES[x.id].join(", ")} going</small>
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      <button className="chip history" onClick={() => setHistory(!history)}><History size={14} /> {history ? "Back to all festivals" : "Festival history"}</button>
    </section>
  );
}
