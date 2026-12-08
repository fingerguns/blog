/**
 * IndieWeb plumbing shared by the build, the live overlay and the Worker:
 * syndication links (u-syndication), reply context (u-in-reply-to) and
 * webmention endpoint discovery and target selection.
 *
 * Pure and free of Node built-ins: the Worker bundles this file.
 */
import { escHtml } from "./html.mjs";

const MAX_URL_LENGTH = 2048;

/**
 * A Bluesky post's at:// URI as the bsky.app address people can open:
 * at://did:plc:abc/app.bsky.feed.post/3kxyz → https://bsky.app/profile/did:plc:abc/post/3kxyz.
 * "" for anything that is not a post URI.
 */
export function blueskyPostUrl(atUri) {
  const m = /^at:\/\/([^/]+)\/app\.bsky\.feed\.post\/([A-Za-z0-9._:~-]+)$/.exec(String(atUri || "").trim());
  return m ? `https://bsky.app/profile/${m[1]}/post/${m[2]}` : "";
}

/** An http(s) URL, trimmed, or "" — the only kind of URL these helpers put in an href. */
export function httpUrl(value) {
  const s = String(value || "").trim();
  if (!s || s.length > MAX_URL_LENGTH) return "";
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}

/**
 * Where a Thinking note was cross-posted, from its row's stored URIs:
 * [{ label: "Bluesky", url }, { label: "Mastodon", url }], each only when known.
 */
export function syndicationLinks({ bluesky_uri, mastodon_uri } = {}) {
  const out = [];
  const bsky = blueskyPostUrl(bluesky_uri);
  if (bsky) out.push({ label: "Bluesky", url: bsky });
  const masto = httpUrl(mastodon_uri);
  if (masto) out.push({ label: "Mastodon", url: masto });
  return out;
}

/**
 * The "Also on Bluesky, Mastodon" tail of a note's date row. rel="syndication"
 * and u-syndication are what Bridgy reads to match a reply on Bluesky or
 * Mastodon back to the note it answers.
 */
export function syndicationHtml(links) {
  if (!Array.isArray(links) || links.length === 0) return "";
  const anchors = links
    .map(
      (l) =>
        `<a class="u-syndication" rel="syndication noopener" href="${escHtml(l.url)}" target="_blank">${escHtml(l.label)}</a>`
    )
    .join(", ");
  return `<span class="post-meta-sep" aria-hidden="true">·</span><span class="post-syndication">Also on ${anchors}</span>`;
}

/** "example.com/some/post" — a URL shortened for display. */
export function displayUrl(url) {
  try {
    const u = new URL(url);
    const path = (u.pathname + u.search).replace(/\/$/, "");
    const shown = `${u.hostname.replace(/^www\./, "")}${path}`;
    return shown.length > 60 ? `${shown.slice(0, 59)}…` : shown;
  } catch {
    return String(url || "");
  }
}

/** The line above a reply: what it answers, marked up as u-in-reply-to. */
export function replyContextHtml(inReplyTo) {
  const url = httpUrl(inReplyTo);
  if (!url) return "";
  return `<p class="reply-context">In reply to <a class="u-in-reply-to" href="${escHtml(url)}" target="_blank" rel="noopener">${escHtml(displayUrl(url))}</a></p>`;
}

// ─── Sending webmentions ─────────────────────────────────────────────────────

/** At most this many targets per source, so one link-heavy post stays cheap. */
// Each target costs two subrequests (discovery, then the send), shared with
// the publish that triggered them.
export const MAX_WEBMENTION_TARGETS = 10;

/** Every http(s) URL in plain text (a Thinking note's source text). */
export function urlsInText(text) {
  return (String(text || "").match(/https?:\/\/[^\s<>"']+/gi) || []).map((u) => u.replace(/[).,;:!?\]]+$/, ""));
}

/** Every href in an HTML fragment (a Writing post's body). */
export function hrefsInHtml(html) {
  const out = [];
  const re = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let m;
  while ((m = re.exec(String(html || "")))) out.push(decodeEntities(m[1] ?? m[2] ?? ""));
  return out;
}

/**
 * The URLs a source should notify: http(s) only, not on this site's own host,
 * fragment dropped, deduplicated, capped at MAX_WEBMENTION_TARGETS.
 */
export function webmentionTargets(urls, siteHost) {
  const own = String(siteHost || "").toLowerCase().replace(/^www\./, "");
  const seen = new Set();
  const out = [];
  for (const raw of urls || []) {
    const url = httpUrl(raw);
    if (!url) continue;
    const u = new URL(url);
    if (u.hostname.toLowerCase().replace(/^www\./, "") === own) continue;
    if (isPrivateHost(u.hostname)) continue;
    u.hash = "";
    if (seen.has(u.href)) continue;
    seen.add(u.href);
    out.push(u.href);
    if (out.length >= MAX_WEBMENTION_TARGETS) break;
  }
  return out;
}

/** Hosts a webmention is never sent to or discovered at. */
export function isPrivateHost(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (h.includes(":")) return h === "::1" || /^(fc|fd|fe80)/.test(h);
  return false;
}

function decodeEntities(s) {
  return String(s)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/** Whether a rel attribute's value lists "webmention" among its space-separated words. */
function relHasWebmention(rel) {
  return String(rel || "")
    .toLowerCase()
    .split(/\s+/)
    .includes("webmention");
}

/** Resolve an endpoint against the page it came from; only http(s) survives. */
function resolveEndpoint(href, base) {
  try {
    const u = new URL(decodeEntities(href), base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    if (isPrivateHost(u.hostname)) return "";
    return u.href;
  } catch {
    return "";
  }
}

/**
 * The webmention endpoint named in an HTTP Link header, resolved against
 * `base` (the URL the response came from), or "".
 * Link: <https://webmention.io/x/webmention>; rel="webmention", <…>; rel=other
 */
export function endpointFromLinkHeader(header, base) {
  if (!header) return "";
  for (const part of String(header).split(/,(?=\s*<)/)) {
    const m = /^\s*<([^>]*)>(.*)$/.exec(part);
    if (!m) continue;
    const rel = /;\s*rel\s*=\s*(?:"([^"]*)"|([^\s";,]+))/i.exec(m[2]);
    if (rel && relHasWebmention(rel[1] ?? rel[2])) {
      const endpoint = resolveEndpoint(m[1], base);
      if (endpoint) return endpoint;
    }
  }
  return "";
}

/**
 * The first <link> or <a> with rel="webmention" in a page's HTML, in document
 * order, resolved against `base`. An empty href means the page itself (the
 * spec's rule), which is returned as `base`.
 */
export function endpointFromHtml(html, base) {
  const src = String(html || "").replace(/<!--[\s\S]*?-->/g, "");
  const re = /<(?:link|a)\b([^>]*)>/gi;
  let m;
  while ((m = re.exec(src))) {
    const attrs = m[1];
    const rel = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    if (!rel || !relHasWebmention(rel[1] ?? rel[2] ?? rel[3])) continue;
    const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    if (!href) continue;
    const value = href[1] ?? href[2] ?? href[3] ?? "";
    if (value === "") return base;
    const endpoint = resolveEndpoint(value, base);
    if (endpoint) return endpoint;
  }
  return "";
}
