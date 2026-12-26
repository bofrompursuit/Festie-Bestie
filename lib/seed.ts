import type { Artist, Friend } from "./types";

export const FESTIVAL = {
  name: "Governors Ball",
  location: "Flushing Meadows Corona Park, Queens, NY",
  center: { lat: 40.7968, lng: -73.9225 },
};

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=70`;

export const SEED_ARTISTS: Artist[] = [
  { id: "a1", name: "The Strokes", genre: "Indie Rock", image: img("photo-1598387993441-a364f854c3e1"), stage: "Main Stage", start: "20:00", end: "21:30" },
  { id: "a2", name: "SZA", genre: "R&B", image: img("photo-1493225255756-d9584f8606e9"), stage: "Main Stage", start: "21:00", end: "22:30" },
  { id: "a3", name: "Kendrick Lamar", genre: "Hip Hop", image: img("photo-1621360841013-c768371e93cf"), stage: "Main Stage", start: "18:00", end: "19:00" },
  { id: "a4", name: "Tame Impala", genre: "Psychedelic", image: img("photo-1514525253440-b39345208668"), stage: "Bacardi Stage", start: "19:30", end: "21:00" },
  { id: "a5", name: "Lizzo", genre: "Pop", image: img("photo-1516280440614-6697288d5d38"), stage: "Bacardi Stage", start: "16:00", end: "17:30" },
];

export const DEMO_FRIENDS: Friend[] = [
  { id: "f1", name: "Sarah", status: "At the Main Stage", location: "Main Stage", lat: 40.796, lng: -73.922, battery: 78, image: "https://i.pravatar.cc/150?u=sarah" },
  { id: "f2", name: "Mike", status: "Grabbing food", location: "Food Court", lat: 40.7975, lng: -73.924, battery: 45, image: "https://i.pravatar.cc/150?u=mike" },
  { id: "f3", name: "Jess", status: "Chilling @ VIP", location: "VIP Tent", lat: 40.7965, lng: -73.921, battery: 92, image: "https://i.pravatar.cc/150?u=jess" },
];
