/* eslint-disable @next/next/no-img-element -- static export, remote images */
import type { Artist } from "@/lib/types";
import { formatTime } from "@/lib/time";
import { artistArt } from "@/lib/art";

type Props = { artist: Artist; pinned: boolean; onToggle: (id: string) => void; showTime?: boolean };

export function ArtistCard({ artist, pinned, onToggle, showTime }: Props) {
  return (
    <div className="artist-card">
      <div className="card-img-container">
        <img src={artist.image || artistArt(artist.name, artist.genre)} alt="" loading="lazy" />
        <button
          className={`pin-btn ${pinned ? "active" : ""}`}
          onClick={() => onToggle(artist.id)}
          aria-pressed={pinned}
          aria-label={pinned ? `Unpin ${artist.name}` : `Pin ${artist.name}`}
        >
          {pinned ? "❤️" : "🤍"}
        </button>
      </div>
      <div className="card-info">
        <div className="artist-name">{artist.name}</div>
        <div className="artist-meta">
          {showTime ? `${formatTime(artist.start)} – ${formatTime(artist.end)}` : artist.genre}
          {artist.stage ? ` · ${artist.stage}` : ""}
        </div>
      </div>
    </div>
  );
}
