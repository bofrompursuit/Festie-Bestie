"use client";
import { useMemo, useState } from "react";
import type { Artist } from "@/lib/types";
import { ArtistCard } from "./ArtistCard";

type Props = {
  artists: Artist[];
  favorites: string[];
  onToggle: (id: string) => void;
  onScanPoster: () => void;
  onImportLink: () => void;
};

export function Lineup({ artists, favorites, onToggle, onScanPoster, onImportLink }: Props) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? artists.filter((a) => `${a.name} ${a.genre}`.toLowerCase().includes(t)) : artists;
  }, [artists, q]);

  return (
    <section id="lineup-section" className="section">
      <div className="section-header">
        <h2>THE LINEUP</h2>
        <div className="controls">
          <input type="search" placeholder="Search artists or genres…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search artists" />
          <div className="import-group">
            <button className="action-btn" onClick={onScanPoster}>📷 Scan Poster</button>
            <button className="action-btn" onClick={onImportLink}>🔗 Import Link</button>
          </div>
        </div>
      </div>
      <div className="artist-grid">
        {list.length === 0 ? (
          <p className="empty-state">No artists match “{q}”.</p>
        ) : (
          list.map((a) => <ArtistCard key={a.id} artist={a} pinned={favorites.includes(a.id)} onToggle={onToggle} />)
        )}
      </div>
    </section>
  );
}
