import type { Artist } from "@/lib/types";
import { formatTime } from "@/lib/time";
import { Thumb } from "./Thumb";

type Props = { artist: Artist; pinned: boolean; onToggle: (id: string) => void; showTime?: boolean };

export function ArtistCard({ artist, pinned, onToggle, showTime }: Props) {
  return (
    <div className="artist-card">
      <div className="card-img-container">
        <Thumb name={artist.name} genre={artist.genre} src={artist.image || undefined} />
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
