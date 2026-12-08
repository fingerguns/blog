// Run with: npm test
// IndieWeb markup and webmention plumbing: syndication links, reply context,
// the microformats classes on Thinking notes, endpoint discovery, the targets
// a post notifies, and the section feeds.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  blueskyPostUrl,
  endpointFromHtml,
  endpointFromLinkHeader,
  hrefsInHtml,
  isPrivateHost,
  replyContextHtml,
  syndicationHtml,
  syndicationLinks,
  urlsInText,
  webmentionTargets,
  MAX_WEBMENTION_TARGETS,
} from "./indieweb.mjs";
import { thinkingItemFromRow, thinkingListEntryHtml, homeThinkingItemHtml } from "./render/thinking.mjs";
import { thinkingPermalinkParts } from "./render/pages.mjs";
import { renderLinklogArchiveItem, renderLinklogItem, renderPostItem } from "./render/lists.mjs";
import { atomFeedXml, jsonFeed } from "./feeds.mjs";

const AT = "at://did:plc:abc123/app.bsky.feed.post/3lxyz";

test("a Bluesky at:// post URI becomes its bsky.app address", () => {
  assert.equal(blueskyPostUrl(AT), "https://bsky.app/profile/did:plc:abc123/post/3lxyz");
  assert.equal(blueskyPostUrl("at://did:plc:abc123/app.bsky.feed.like/3lxyz"), "");
  assert.equal(blueskyPostUrl(""), "");
});

test("syndication links come only from URIs that are really there", () => {
  assert.deepEqual(syndicationLinks({ bluesky_uri: AT, mastodon_uri: "https://mas.to/@rommy/1" }), [
    { label: "Bluesky", url: "https://bsky.app/profile/did:plc:abc123/post/3lxyz" },
    { label: "Mastodon", url: "https://mas.to/@rommy/1" },
  ]);
  assert.deepEqual(syndicationLinks({ mastodon_uri: "javascript:alert(1)" }), []);
  assert.equal(syndicationHtml([]), "");
  assert.match(
    syndicationHtml(syndicationLinks({ bluesky_uri: AT })),
    /Also on <a class="u-syndication" rel="syndication noopener" href="https:\/\/bsky\.app\/[^"]+" target="_blank">Bluesky<\/a>/
  );
});

test("reply context is marked up as u-in-reply-to and refuses non-http URLs", () => {
  assert.match(
    replyContextHtml("https://example.com/2026/12/post/"),
    /<p class="reply-context">In reply to <a class="u-in-reply-to" href="https:\/\/example\.com\/2026\/12\/post\/"[^>]*>example\.com\/2026\/12\/post<\/a><\/p>/
  );
  assert.equal(replyContextHtml("javascript:alert(1)"), "");
  assert.equal(replyContextHtml(""), "");
});

const row = {
  slug: "2026-12-04-2130",
  text: "hello",
  media_url: "",
  media_alt: "",
  media_type: "",
  media_urls: [],
  content_html: "<p>hello</p>",
  datetime: "2026-12-05T02:30:00.000Z",
  location_label: "",
  bluesky_uri: AT,
  mastodon_uri: "https://mas.to/@rommy/1",
  in_reply_to: "https://example.com/post",
};
const ctx = { base: "https://rommy.blog", thinkingUnfurls: {}, spotifyThumbnails: {}, videoPosters: {} };

test("a Thinking list entry is an h-entry with its URL, date, content and reply", () => {
  const html = thinkingListEntryHtml(thinkingItemFromRow(row, ctx), ctx);
  assert.match(html, /class="microblog-entry h-entry"/);
  assert.match(html, /class="microblog-body e-content"/);
  assert.match(html, /<time class="post-date dt-published" datetime="2026-12-05T02:30:00.000Z"><a class="u-url" href="\/thinking\/2026-12-04-2130\/">/);
  assert.doesNotMatch(html, /u-syndication/, "syndication links are for the permalink only");
  assert.match(html, /class="u-in-reply-to" href="https:\/\/example\.com\/post"/);
  assert.ok(html.indexOf("reply-context") < html.indexOf("e-content"), "the reply line comes before the note");
});

test("the Thinking permalink body and the homepage note carry the same markup", () => {
  const item = thinkingItemFromRow(row, ctx);
  const parts = thinkingPermalinkParts(item, row.slug, item.content_html, { base: ctx.base, siteTitle: "rommy.blog" }, ctx);
  assert.match(parts.body, /u-in-reply-to/);
  assert.match(parts.body, /microblog-body e-content/);
  assert.match(parts.body, /class="u-syndication"[^>]*href="https:\/\/bsky\.app\/profile\/did:plc:abc123\/post\/3lxyz"/);
  assert.match(parts.body, /class="u-syndication"[^>]*href="https:\/\/mas\.to\/@rommy\/1"/);
  const home = homeThinkingItemHtml({ text: "hello" }, item, ctx);
  assert.match(home, /microblog-entry h-entry/);
  assert.match(home, /u-in-reply-to/);
});

test("Writing and Sharing list items are h-entries", () => {
  const post = { slug: "hello", title: "Hello", date: "2026-12-01", datetime: "2026-12-01T15:00:00.000Z" };
  assert.match(renderPostItem(post, true), /<li class="h-entry">[\s\S]*<time class="dt-published" datetime="2026-12-01">[\s\S]*<a class="u-url p-name" href="\/posts\/hello\/">/);
  const link = { id: 7, url: "https://example.com/a", title: "A #food", date: "2026-12-01", datetime: "2026-12-01T15:00:00.000Z", tags: ["food"] };
  assert.match(renderLinklogItem(link), /<li class="h-entry" data-tags="food">[\s\S]*class="u-bookmark-of p-name" href="https:\/\/example\.com\/a"/);
  const card = renderLinklogArchiveItem(link, null);
  assert.match(card, /<li class="h-entry" data-tags="food">/);
  assert.match(card, /class="linklog-card u-bookmark-of"/);
  assert.match(card, /class="linklog-card-title p-name">A</);
});

test("webmention endpoints are found in Link headers", () => {
  const base = "https://example.com/post";
  assert.equal(
    endpointFromLinkHeader('<https://webmention.io/example.com/webmention>; rel="webmention"', base),
    "https://webmention.io/example.com/webmention"
  );
  assert.equal(endpointFromLinkHeader("</wm>; rel=webmention", base), "https://example.com/wm");
  assert.equal(
    endpointFromLinkHeader('<https://a.example/x>; rel="other", </wm?a=1>; rel="webmention somethingelse"', base),
    "https://example.com/wm?a=1"
  );
  assert.equal(endpointFromLinkHeader('<https://a.example/x>; rel="nofollow"', base), "");
  assert.equal(endpointFromLinkHeader("<http://localhost/wm>; rel=webmention", base), "");
});

test("webmention endpoints are found in HTML, first in document order", () => {
  const base = "https://example.com/post";
  assert.equal(endpointFromHtml('<link rel="webmention" href="/endpoint">', base), "https://example.com/endpoint");
  assert.equal(
    endpointFromHtml('<!-- <link rel="webmention" href="/commented"> --><a href="/a-tag" rel="me webmention">x</a>', base),
    "https://example.com/a-tag"
  );
  assert.equal(endpointFromHtml('<link href="/wm?x=1&amp;y=2" rel="webmention">', base), "https://example.com/wm?x=1&y=2");
  assert.equal(endpointFromHtml('<link rel="webmention" href="">', base), base);
  assert.equal(endpointFromHtml('<link rel="stylesheet" href="/s.css">', base), "");
});

test("webmention targets skip this site, private hosts, duplicates and non-http URLs", () => {
  const urls = [
    "https://rommy.blog/thinking/x/",
    "https://www.rommy.blog/posts/y/",
    "https://example.com/a#frag",
    "https://example.com/a",
    "http://127.0.0.1/admin",
    "mailto:me@example.com",
    "https://other.example/b",
  ];
  assert.deepEqual(webmentionTargets(urls, "rommy.blog"), ["https://example.com/a", "https://other.example/b"]);
  const many = Array.from({ length: 40 }, (_, i) => `https://example.com/${i}`);
  assert.equal(webmentionTargets(many, "rommy.blog").length, MAX_WEBMENTION_TARGETS);
  assert.equal(isPrivateHost("fdroid.org"), false);
  assert.equal(isPrivateHost("::1"), true);
  assert.equal(isPrivateHost("192.168.1.10"), true);
});

test("links are read from note text and post HTML", () => {
  assert.deepEqual(urlsInText("see https://example.com/a, and (https://b.example/c)."), [
    "https://example.com/a",
    "https://b.example/c",
  ]);
  assert.deepEqual(hrefsInHtml('<p><a href="https://example.com/?a=1&amp;b=2">x</a> <a class="y" href=\'/local\'>y</a></p>'), [
    "https://example.com/?a=1&b=2",
    "/local",
  ]);
});

test("section feeds serialize as Atom and JSON Feed", () => {
  const entries = [
    { id: "https://rommy.blog/thinking/a/", url: "https://rommy.blog/thinking/a/", title: "A <b>", published: "2026-12-01T00:00:00.000Z", contentHtml: "<p>A</p>" },
    { id: "https://rommy.blog/sharing/#link-1", url: "https://example.com/x", externalUrl: "https://example.com/x", title: "X", published: "2026-12-02T00:00:00.000Z", tags: ["Food & Recipes"] },
  ];
  const xml = atomFeedXml({ base: "https://rommy.blog", title: "T", path: "/thinking/feed.xml", alternatePath: "/thinking/", author: "R", entries });
  assert.match(xml, /<updated>2026-12-02T00:00:00.000Z<\/updated>/);
  assert.match(xml, /<title>A &lt;b&gt;<\/title>/);
  assert.match(xml, /<content type="html">&lt;p&gt;A&lt;\/p&gt;<\/content>/);
  assert.match(xml, /<category term="Food &amp; Recipes" \/>/);
  assert.doesNotMatch(xml, /rel="related"/, "a related link equal to the alternate is left out");
  const feed = JSON.parse(jsonFeed({ base: "https://rommy.blog", title: "T", path: "/feed.json", author: "R", entries }));
  assert.equal(feed.version, "https://jsonfeed.org/version/1.1");
  assert.equal(feed.items[1].external_url, "https://example.com/x");
  assert.equal(feed.items[1].content_text, "X");
  assert.equal(feed.items[0].content_html, "<p>A</p>");
});
