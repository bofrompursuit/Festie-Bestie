"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Flame, History, Link2, MapPin, Plus, Search, Sparkles, Star, Trash2, X } from "lucide-react";
import { FESTIVALS, GENRES, REGIONS, type Festival, type Genre, type Region } from "@/lib/festivals";
import { avatarUrl } from "@/lib/geo";
import { usePersistentState } from "@/lib/storage";
import type { EventPreview, NewEvent } from "@/lib/going";
import { Thumb } from "./Thumb";

type Going = {
  mine: string[];
  homies: Record<string, string[]>;
  events: (Festival & { mineEvent?: boolean })[];
  toggle: (id: string) => void;
  addEvent: (e: NewEvent) => Promise<unknown>;
  removeEvent: (id: string) => void;
  preview: (url: string) => Promise<EventPreview>;
};

function AddEvent({ onAdd, onPreview, onClose }: { onAdd: Going["addEvent"]; onPreview: Going["preview"]; onClose: () => void }) {
  const [f, setF] = useState<NewEvent>({ name: "", city: "", date: "", genre: "Multi-genre", region: "USA" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [reading, setReading] = useState(false);
  const [filled, setFilled] = useState<string | null>(null);
  const lastUrl = useRef("");
  const fromLink = async (raw = link) => {
    const url = raw.trim();
    if (!/^https?:\/\/\S+\.\S+/.test(url)) return setErr("Paste a full link, starting with https://");
    if (url === lastUrl.current && reading) return;
    lastUrl.current = url;
    setErr(null);
    setFilled(null);
    setReading(true);
    try {
      const p = await onPreview(url);
      if (lastUrl.current !== url) return; // a newer link was pasted
      setF((cur) => ({
        name: p.name || cur.name, city: p.city || cur.city, date: p.date ?? cur.date, image: p.image,
        genre: (GENRES as string[]).includes(p.genre) ? (p.genre as Genre) : cur.genre,
        region: ([...REGIONS, "Other"] as string[]).includes(p.region) ? (p.region as Region) : cur.region,
      }));
      const missing = [!p.name && "name", !p.city && "city", !p.date && "date"].filter(Boolean);
      const past = !!p.date && p.date < new Date().toLocaleDateString("en-CA");
      if (past) setErr(`That page still shows ${p.date}, which has passed. Update the date, then tap Add.`);
      else setFilled(missing.length ? `Filled from the link. Add the ${missing.join(" and ")} below.` : "Filled from the link. Check it, then tap Add.");
      requestAnimationFrame(() => addBtn.current?.focus());
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setReading(false);
    }
  };
  const addBtn = useRef<HTMLButtonElement>(null);
  const set = <K extends keyof NewEvent>(k: K, v: NewEvent[K]) => setF((x) => ({ ...x, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return setErr("Give your event a name.");
    setBusy(true);
    try {
      await onAdd({ ...f, name: f.name.trim(), city: f.city.trim() });
      onClose();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className={reading ? "add-event reading" : "add-event"} onSubmit={submit}>
      <div className="add-event-head">
        <strong>Add an event you’re going to</strong>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
      </div>
      <div className="add-event-link">
        <Link2 size={16} />
        <input type="url" inputMode="url" placeholder="Paste the event or ticket link" value={link} autoFocus
          onChange={(e) => { setLink(e.target.value); if (/^https?:\/\/\S+\.\S{2,}/.test(e.target.value.trim()) && e.target.value.length - link.length > 8) void fromLink(e.target.value); }}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), fromLink())} aria-label="Event link" />
        <button type="button" className="cta-btn" disabled={reading || !link.trim()} onClick={() => fromLink()}>{reading ? <><span className="spinner" aria-hidden /> Reading…</> : "Fill from link"}</button>
      </div>
      <small className="add-event-or">or fill it in yourself</small>
      <input required maxLength={80} placeholder="Event name (e.g. Lovers & Friends)" value={f.name} onChange={(e) => set("name", e.target.value)} aria-label="Event name" />
      <div className="add-event-row">
        <input maxLength={80} placeholder="City" value={f.city} onChange={(e) => set("city", e.target.value)} aria-label="City" />
        <input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} aria-label="Date" />
      </div>
      <div className="add-event-row">
        <select value={f.genre} onChange={(e) => set("genre", e.target.value as Genre)} aria-label="Genre">
          {GENRES.map((g) => <option key={g}>{g}</option>)}
        </select>
        <select value={f.region} onChange={(e) => set("region", e.target.value as Region)} aria-label="Region">
          {[...REGIONS, "Other"].map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      {filled && <p className="add-event-ok" role="status">✓ {filled}</p>}
      {err && <p className="squad-error" role="alert">{err}</p>}
      <button ref={addBtn} className="cta-btn" disabled={busy || reading}>{busy ? "Adding…" : "Add & mark I’m going"}</button>
    </form>
  );
}

export function Home({ onOpen, going }: { onOpen: (f: Festival) => void; going: Going }) {
  const featured = FESTIVALS.filter((f) => f.featured);
  const [slide, setSlide] = useState(0);
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState<Genre | "All">("All");
  const [region, setRegion] = useState<Region | "All">("All");
  const [homiesOnly, setHomiesOnly] = useState(false);
  const [history, setHistory] = useState(false);
  const [adding, setAdding] = useState(false);
  const [starred, setStarred] = usePersistentState<Genre[]>("fb:genres", []);
  const month = new Date().getMonth() + 1;
  const { mine, homies } = going;

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % featured.length), 6000);
    return () => clearInterval(t);
  }, [featured.length]);

  const all = useMemo(() => [...going.events, ...FESTIVALS], [going.events]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((f) =>
      (genre === "All" || f.genre === genre) && (region === "All" || f.region === region) &&
      (!homiesOnly || homies[f.id]?.length) && (!history || f.month < month) &&
      (!needle || [f.name, f.city, f.genre, ...(homies[f.id] ?? [])].some((s) => s.toLowerCase().includes(needle))),
    ).sort((a, b) =>
      Number(mine.includes(b.id)) - Number(mine.includes(a.id)) ||
      Number(starred.includes(b.genre)) - Number(starred.includes(a.genre)) ||
      ((a.month - month + 12) % 12) - ((b.month - month + 12) % 12));
  }, [all, q, genre, region, homiesOnly, history, starred, month, mine, homies]);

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

      {adding
        ? <AddEvent onAdd={going.addEvent} onPreview={going.preview} onClose={() => setAdding(false)} />
        : <button className="chip add-event-btn" onClick={() => setAdding(true)}><Plus size={15} /> Add an event you’re going to</button>}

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

      <button className={homiesOnly ? "chip homies on" : "chip homies"} aria-pressed={homiesOnly} onClick={() => setHomiesOnly(!homiesOnly)}>
        <Sparkles size={14} /> Homies only
      </button>

      <h2 className="home-title">{history ? "Festival history" : "All festivals"}</h2>
      {list.length === 0 && (
        <p className="home-empty">{homiesOnly ? "None of your squad has marked a festival yet. Start or join a squad in Groups, then tap “I’m going”." : "No festivals match. Try another filter."}</p>
      )}
      <div className="fest-grid">
        {list.map((x) => {
          const isGoing = mine.includes(x.id);
          const crew = homies[x.id] ?? [];
          const own = !!(x as { mineEvent?: boolean }).mineEvent;
          return (
            <article key={x.id} className={isGoing ? "fest-card going" : "fest-card"}>
              <button className="fest-open" onClick={() => onOpen(x)} aria-label={`Open ${x.name}`}>
                <Thumb kind="festival" name={x.wiki ?? x.name} genre={x.genre} src={x.image} />
              </button>
              <div className="fest-body">
                <strong>{x.name}</strong>
                <span><MapPin size={12} /> {x.city} · {x.when}</span>
                <span className="fest-tags"><em>{x.genre}</em>{x.region !== "Other" && <em>{x.region}</em>}{own && <em>Your event</em>}</span>
                {crew.length > 0 && (
                  <span className="fest-homies">
                    {crew.slice(0, 4).map((n, i) => <img key={n + i} src={avatarUrl(n)} alt={n} title={n} />)}
                    <small>{crew.slice(0, 3).join(", ")}{crew.length > 3 ? ` +${crew.length - 3}` : ""} going</small>
                  </span>
                )}
                <div className="fest-actions">
                  <button className={isGoing ? "going-btn on" : "going-btn"} aria-pressed={isGoing} onClick={() => going.toggle(x.id)}>
                    {isGoing ? <><Check size={15} /> I’m going</> : <><Plus size={15} /> I’m going</>}
                  </button>
                  {own && (
                    <button className="icon-btn" aria-label={`Delete ${x.name}`} onClick={() => confirm(`Delete “${x.name}”?`) && going.removeEvent(x.id)}><Trash2 size={15} /></button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <button className="chip history" onClick={() => setHistory(!history)}><History size={14} /> {history ? "Back to all festivals" : "Festival history"}</button>
    </section>
  );
}
