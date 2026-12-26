"use client";
/* eslint-disable @next/next/no-img-element -- remote public photos */
import { useState } from "react";
import { artistArt } from "@/lib/art";

/** Real photo from public sources (via /api/img), falling back to generated art. */
export function Thumb({ name, genre = "", kind = "artist", src, className }: { name: string; genre?: string; kind?: "artist" | "festival"; src?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const fallback = artistArt(name, genre);
  const url = src || `/api/img?kind=${kind}&q=${encodeURIComponent(name)}`;
  return <img className={className} src={failed ? fallback : url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}
