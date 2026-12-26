import type { Artist } from "./types";

export const FESTIVAL = {
  name: "Governors Ball",
  location: "Flushing Meadows Corona Park, Queens, NY",
  center: { lat: 40.7968, lng: -73.9225 },
};

export const SEED_ARTISTS: Artist[] = [
  { id: "a1", name: "The Strokes", genre: "Indie Rock", image: "", stage: "Main Stage", start: "20:00", end: "21:30" },
  { id: "a2", name: "SZA", genre: "R&B", image: "", stage: "Main Stage", start: "21:00", end: "22:30" },
  { id: "a3", name: "Kendrick Lamar", genre: "Hip Hop", image: "", stage: "Main Stage", start: "18:00", end: "19:00" },
  { id: "a4", name: "Tame Impala", genre: "Psychedelic", image: "", stage: "Bacardi Stage", start: "19:30", end: "21:00" },
  { id: "a5", name: "Lizzo", genre: "Pop", image: "", stage: "Bacardi Stage", start: "16:00", end: "17:30" },
];
