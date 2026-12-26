import { describe, expect, it } from "vitest";
import { findDate, guessRegion, parseEventPage } from "./eventMeta";

describe("parseEventPage", () => {
  it("prefers JSON-LD Event data", () => {
    const html = `<html><head><title>Ignore me</title><meta property="og:image" content="https://x.com/og.jpg">
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"MusicEvent","name":"Lovers &amp; Friends 2027",
      "startDate":"2027-05-08T12:00:00-07:00","location":{"@type":"Place","name":"Las Vegas Festival Grounds","address":{"addressLocality":"Las Vegas","addressRegion":"NV","addressCountry":"US"}},
      "description":"R&B and hip-hop throwbacks","image":["https://x.com/hero.jpg"]}</script></head></html>`;
    expect(parseEventPage(html, "https://x.com/e")).toEqual({ name: "Lovers & Friends 2027", city: "Las Vegas, NV", date: "2027-05-08", genre: "Hip-Hop", region: "USA", image: "https://x.com/hero.jpg" });
  });
  it("falls back to Open Graph + text dates", () => {
    const html = `<meta property="og:title" content="Rave Fest | Tickets"><meta property="og:description" content="Techno all night. June 12–14, 2027 in Toronto, ON">`;
    const r = parseEventPage(html, "https://r.com/");
    expect([r.name, r.date, r.genre, r.region]).toEqual(["Rave Fest", "2027-06-12", "EDM", "Canada"]);
  });
});
describe("helpers", () => {
  it("findDate handles day-first", () => expect(findDate("Boom, Belgium 17 July 2027")).toBe("2027-07-17"));
  it("guessRegion", () => {
    expect(guessRegion("Somerset, England")).toBe("Europe");
    expect(guessRegion("Chicago, IL Four days on the lake in Grant Park")).toBe("USA");
    expect(guessRegion("Toronto, ON")).toBe("Canada");
  });
  it("skips generic title parts and trims street addresses", () => {
    const r = parseEventPage(`<title>Home - Glastonbury Festival</title><script type="application/ld+json">{"@type":"Event","name":"","location":{"address":{"addressLocality":"7000 N Las Vegas Blvd, Las Vegas, NV 89115"}}}</script>`, "https://g.uk/");
    expect([r.name, r.city]).toEqual(["Glastonbury Festival", "Las Vegas, NV"]);
  });
});
