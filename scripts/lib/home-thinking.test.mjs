// Run with: npm test
// The homepage's Thinking note is rendered by the build and by the live
// overlay from one function, so the archive arrow on its date row survives a
// live update.

import { test } from "node:test";
import assert from "node:assert/strict";

import { homeThinkingItemHtml } from "./render/thinking.mjs";

test("the homepage note carries the archive arrow inside its date row", () => {
  const item = { _slug: "2026-12-05-1816", _text: "hi", content_html: "<p>hi</p>", date_published: "2026-12-05T23:16:00.000Z", url: "", location_label: "Prospect Heights, Brooklyn" };
  const html = homeThinkingItemHtml({ text: "hi", content_html: "<p>hi</p>" }, item, { base: "https://rommy.blog" });
  const meta = html.match(/<p class="post-meta">[\s\S]*?<\/p>/)?.[0] || "";
  assert.match(meta, /<a class="section-more" href="\/thinking\/" aria-label="All thinking"/);
  assert.ok(meta.indexOf("post-location") < meta.indexOf("section-more"), "arrow comes last in the row");
});
