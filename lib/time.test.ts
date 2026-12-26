import { describe, expect, it } from "vitest";
import { findConflicts, formatTime, sortBySetTime } from "./time";
import { SEED_ARTISTS } from "./seed";

describe("formatTime", () => {
  it("formats 24h times", () => {
    expect(formatTime("20:00")).toBe("8:00 PM");
    expect(formatTime("12:05")).toBe("12:05 PM");
    expect(formatTime("00:30")).toBe("12:30 AM");
  });
  it("returns TBA for missing/invalid", () => {
    expect(formatTime()).toBe("TBA");
    expect(formatTime("nope")).toBe("TBA");
  });
});

describe("findConflicts", () => {
  it("detects overlapping sets", () => {
    const names = findConflicts(SEED_ARTISTS).map(([a, b]) => [a.name, b.name].sort().join("|"));
    expect(names).toContain("SZA|The Strokes");
    expect(names).toContain("Tame Impala|The Strokes");
    expect(names).not.toContain("Kendrick Lamar|Lizzo");
  });
  it("treats back-to-back sets as no conflict", () => {
    expect(findConflicts([
      { id: "x", name: "X", genre: "", image: "", start: "18:00", end: "19:00" },
      { id: "y", name: "Y", genre: "", image: "", start: "19:00", end: "20:00" },
    ])).toHaveLength(0);
  });
});

it("sorts by set time with TBA last", () => {
  const sorted = sortBySetTime([{ id: "t", name: "T", genre: "", image: "" }, ...SEED_ARTISTS]);
  expect(sorted[0].name).toBe("Lizzo");
  expect(sorted.at(-1)!.name).toBe("T");
});
