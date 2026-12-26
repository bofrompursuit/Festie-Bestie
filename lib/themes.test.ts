import { expect, it } from "vitest";
import { THEMES, isVipTier } from "./themes";

it("ships exactly 2 free themes, rest VIP", () => {
  expect(THEMES.filter((t) => t.free).map((t) => t.id)).toEqual(["festie", "edm"]);
  expect(THEMES.length).toBeGreaterThan(2);
});
it("treats any non-free tier as VIP", () => {
  expect(isVipTier("free")).toBe(false);
  expect(isVipTier(null)).toBe(false);
  for (const t of ["vip", "mod", "official", "artist"]) expect(isVipTier(t)).toBe(true);
});
