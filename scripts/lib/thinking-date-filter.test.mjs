// Run with: npm test
// The Thinking archive's date filter compares each note's ET day, stamped as
// data-date on list entries and grid tiles and as `day` on map posts.

import { test } from "node:test";
import assert from "node:assert/strict";

import { thinkingDayET, thinkingListEntryHtml, thinkingGridItemHtml } from "./render/thinking.mjs";
import { groupThinkingByPlace } from "./thinking-map.mjs";

test("thinkingDayET is the day in New York, not UTC", () => {
  // 02:30 UTC on 5 Dec is still 4 Dec in New York.
  assert.equal(thinkingDayET("2026-12-05T02:30:00.000Z"), "2026-12-04");
  assert.equal(thinkingDayET("2026-12-05T20:20:25.826Z"), "2026-12-05");
  assert.equal(thinkingDayET("not a date"), "");
});

const item = {
  _slug: "2026-12-04-2130",
  _text: "hello",
  content_html: "<p>hello</p>",
  date_published: "2026-12-05T02:30:00.000Z",
  url: "",
  location_label: "",
};
const ctx = { base: "https://rommy.blog", spotifyThumbnails: {}, videoPosters: {} };

test("list entries carry their ET day", () => {
  assert.match(thinkingListEntryHtml(item, ctx), /class="microblog-entry h-entry"[^>]* data-date="2026-12-04"/);
});

test("grid tiles carry their ET day", () => {
  assert.match(thinkingGridItemHtml(item, ctx), /class="thinking-grid-item[^"]*"[^>]* data-date="2026-12-04"/);
  const photo = { ...item, content_html: '<p><img src="https://rommy.blog/media/thinking/a.jpg" alt="x"></p>' };
  assert.match(thinkingGridItemHtml(photo, ctx), /data-kind="photo" data-date="2026-12-04"/);
});

test("map posts keep their day through grouping", () => {
  const places = groupThinkingByPlace(
    [{ slug: "s", label: "Clinton Hill, Brooklyn", kind: "text", text: "t", date: "d", day: "2026-12-04", dateText: "x" }],
    { "Clinton Hill, Brooklyn": { lat: 40.689, lon: -73.965 } }
  );
  assert.equal(places[0].posts[0].day, "2026-12-04");
});
