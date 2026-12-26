"use client";
import { useState } from "react";
import type { ParsedArtist } from "@/lib/parseLineup";
import { formatTime } from "@/lib/time";

type Props = { source: string; items: ParsedArtist[]; onConfirm: (items: ParsedArtist[]) => void; onCancel: () => void };

export function ImportReview({ source, items, onConfirm, onCancel }: Props) {
  const [picked, setPicked] = useState(() => new Set(items.map((i) => i.name)));
  const toggle = (n: string) => setPicked((s) => {
    const next = new Set(s);
    if (next.has(n)) next.delete(n);
    else next.add(n);
    return next;
  });
  return (
    <div className="scan-modal active" role="dialog" aria-modal="true" aria-label="Review imported artists">
      <div className="scan-content review-content">
        <h3>Found {items.length} artists from {source}</h3>
        <p className="review-hint">Untick anything that isn’t an artist.</p>
        <ul className="review-list">
          {items.map((i) => (
            <li key={i.name}>
              <label>
                <input type="checkbox" checked={picked.has(i.name)} onChange={() => toggle(i.name)} />
                {i.name}
                {i.start && <span className="artist-meta"> · {formatTime(i.start)}</span>}
              </label>
            </li>
          ))}
        </ul>
        <div className="review-actions">
          <button className="link-btn" onClick={onCancel}>Cancel</button>
          <button className="cta-btn" disabled={!picked.size} onClick={() => onConfirm(items.filter((i) => picked.has(i.name)))}>
            Add {picked.size}
          </button>
        </div>
      </div>
    </div>
  );
}
