import { describe, expect, it } from "vitest";
import { parseLineupText } from "./parseLineup";

describe("parseLineupText", () => {
  it("splits poster-style lines and drops noise", () => {
    const text = `GOVERNORS BALL 2026\nJUNE 6 • 7 • 8\nTHE STROKES • SZA • KENDRICK LAMAR\nTame Impala | Lizzo\nTICKETS ON SALE NOW www.govball.com`;
    const names = parseLineupText(text).map((a) => a.name);
    expect(names).toEqual(expect.arrayContaining(["The Strokes", "Sza", "Kendrick Lamar", "Tame Impala", "Lizzo"]));
    expect(names.some((n) => /ticket|june|govball/i.test(n))).toBe(false);
  });
  it("extracts times", () => {
    const [a] = parseLineupText("8:30 PM - Phoebe Bridgers");
    expect(a).toEqual({ name: "Phoebe Bridgers", start: "20:30" });
  });
  it("dedupes case-insensitively", () => {
    expect(parseLineupText("Lizzo\nLIZZO\nlizzo")).toHaveLength(1);
  });
});
