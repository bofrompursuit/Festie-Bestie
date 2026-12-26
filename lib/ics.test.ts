import { expect, it } from "vitest";
import { buildIcs } from "./ics";
import { htmlToText } from "./htmlToText";
import { parseLineupText } from "./parseLineup";

it("builds one event per timed set, handling past-midnight ends", () => {
  const ics = buildIcs(
    [
      { id: "a", name: "Late, Show", genre: "", image: "", start: "23:30", end: "00:30", stage: "Main" },
      { id: "b", name: "TBA act", genre: "", image: "" },
    ],
    "2027-06-04",
    "NYC",
  );
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(ics).toContain("DTSTART:20270604T233000");
  expect(ics).toContain("DTEND:20270605T003000");
  expect(ics).toContain("SUMMARY:Late\\, Show");
});

it("scraped HTML feeds the lineup parser", () => {
  const html = `<html><script>var x=1</script><ul data-mw='{"a":"<b>noise</b>"}'><li>Phoebe Bridgers</li><li>Fred again..</li><li>Buy Tickets</li></ul></html>`;
  const names = parseLineupText(htmlToText(html)).map((a) => a.name);
  expect(names).toEqual(expect.arrayContaining(["Phoebe Bridgers", "Fred again.."]));
  expect(names.join()).not.toMatch(/var x|Tickets/);
});
