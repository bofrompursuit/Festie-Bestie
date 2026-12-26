export type Genre = "EDM" | "Rock" | "Country" | "Hip-Hop" | "Multi-genre";
export type Region = "USA" | "Canada" | "Mexico" | "Europe" | "Other";
export type Festival = { id: string; name: string; city: string; region: Region; genre: Genre; when: string; month: number; featured?: string; wiki?: string; date?: string; image?: string };

export const GENRES: Genre[] = ["EDM", "Rock", "Country", "Hip-Hop", "Multi-genre"];
export const REGIONS: Region[] = ["USA", "Canada", "Mexico", "Europe"];

/** Typical timing (month 1–12); check each festival's site for exact dates. */
export const FESTIVALS: Festival[] = [
  { id: "warped-orl", wiki: "Warped Tour", name: "Warped Tour — Orlando", city: "Orlando, FL", region: "USA", genre: "Rock", when: "Nov", month: 11, featured: "100+ artists at Camping World Stadium Campus. Browse the full lineup." },
  { id: "coachella", wiki: "Coachella", name: "Coachella", city: "Indio, CA", region: "USA", genre: "Multi-genre", when: "Apr", month: 4, featured: "Two desert weekends. Pin your sets and dodge clashes." },
  { id: "edc-lv", wiki: "Electric Daisy Carnival", name: "EDC Las Vegas", city: "Las Vegas, NV", region: "USA", genre: "EDM", when: "May", month: 5, featured: "Under the electric sky — build your night-by-night plan." },
  { id: "stagecoach", wiki: "Stagecoach Festival", name: "Stagecoach", city: "Indio, CA", region: "USA", genre: "Country", when: "Apr", month: 4 },
  { id: "ultra", wiki: "Ultra Music Festival", name: "Ultra Music Festival", city: "Miami, FL", region: "USA", genre: "EDM", when: "Mar", month: 3 },
  { id: "rolling-loud", wiki: "Rolling Loud", name: "Rolling Loud", city: "Miami, FL", region: "USA", genre: "Hip-Hop", when: "Summer", month: 7 },
  { id: "bonnaroo", wiki: "Bonnaroo Music Festival", name: "Bonnaroo", city: "Manchester, TN", region: "USA", genre: "Multi-genre", when: "Jun", month: 6 },
  { id: "lolla", wiki: "Lollapalooza", name: "Lollapalooza", city: "Chicago, IL", region: "USA", genre: "Multi-genre", when: "Aug", month: 8 },
  { id: "osheaga", wiki: "Osheaga", name: "Osheaga", city: "Montréal, QC", region: "Canada", genre: "Multi-genre", when: "Aug", month: 8 },
  { id: "vive-latino", wiki: "Vive Latino", name: "Vive Latino", city: "Mexico City", region: "Mexico", genre: "Rock", when: "Mar", month: 3 },
  { id: "tomorrowland", wiki: "Tomorrowland (festival)", name: "Tomorrowland", city: "Boom, Belgium", region: "Europe", genre: "EDM", when: "Jul", month: 7 },
  { id: "glastonbury", wiki: "Glastonbury Festival", name: "Glastonbury", city: "Somerset, UK", region: "Europe", genre: "Multi-genre", when: "Jun", month: 6 },
];
