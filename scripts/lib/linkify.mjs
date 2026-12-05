import { escHtml } from "./html.mjs";

/** Bluesky hashtag search pages — rommy.blog links here for #tags in Thinking. */
export const BSKY_HASHTAG_BASE = "https://bsky.app/hashtag/";

/**
 * Visible length of a bare URL on rommy.blog, after dropping the scheme.
 * Longer addresses end in an ellipsis; the href stays the full URL.
 * Cross-posts are sent unshortened — Micro.blog, Bluesky, and Mastodon
 * clip them in their own clients.
 */
export const URL_DISPLAY_MAX = 40;

export function blueskyHashtagUrl(tag) {
  return `${BSKY_HASHTAG_BASE}${encodeURIComponent(tag)}`;
}

/**
 * Up to 64 tag characters (Bluesky's limit), starting with a letter or
 * underscore. Letters are any script's, not just ASCII, with their combining
 * marks, so #smør, #café and #東京 are whole tags rather than stopping at the
 * first accented letter.
 */
const TAG = "[\\p{L}_][\\p{L}\\p{M}\\p{N}_]{0,63}";
const HASHTAG_BODY = new RegExp(`#(${TAG})`, "gu");

/** Hashtag must follow start-of-string or whitespace/open-paren (not mid-word). */
const HASHTAG_FACET_RE = new RegExp(`(?:^|[\\s(])(#${TAG})`, "gu");

/** Decode the few entities `escHtml` introduces, so we measure the real URL. */
function decodeHref(href) {
  return String(href).replace(/&amp;/g, "&").replace(/&quot;/g, '"');
}

/**
 * Label shown for a URL on the page: scheme stripped, then clipped with a
 * trailing ellipsis if it would still run long. Does not change the href.
 */
export function urlDisplayLabel(href) {
  const bare = decodeHref(href).replace(/^https?:\/\//i, "");
  if (bare.length <= URL_DISPLAY_MAX) return bare;
  return `${bare.slice(0, URL_DISPLAY_MAX - 1)}…`;
}

export function linkifyUrls(html) {
  return html.replace(/https?:\/\/[^\s<>"]+/g, (url) => {
    const clean = url.replace(/[.,;:!?)"']+$/, "");
    const trail = url.slice(clean.length);
    const decoded = decodeHref(clean);
    const label = urlDisplayLabel(clean);
    const title = label.length < decoded.replace(/^https?:\/\//i, "").length ? ` title="${escHtml(decoded)}"` : "";
    return `<a href="${clean}"${title} target="_blank" rel="noopener">${escHtml(label)}</a>${trail}`;
  });
}

export function linkifyHashtags(html) {
  const parts = html.split(/(<a\b[^>]*>[\s\S]*?<\/a>)/gi);
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return part;
      return part.replace(HASHTAG_BODY, (match, tag) => {
        const href = blueskyHashtagUrl(tag);
        return `<a class="hashtag" href="${href}" rel="noopener" target="_blank">${match}</a>`;
      });
    })
    .join("");
}

/** Link bare URLs and #hashtags in escaped Thinking paragraph HTML. */
export function linkifyThinkingEscapedHtml(html) {
  return linkifyHashtags(linkifyUrls(html));
}

function facetOverlaps(facets, byteStart, byteEnd) {
  return facets.some(
    (f) => f.index.byteStart < byteEnd && f.index.byteEnd > byteStart
  );
}

/** Append Bluesky tag facets for #hashtags in plain post text. */
export function addHashtagFacets(text, facets, enc) {
  let m;
  while ((m = HASHTAG_FACET_RE.exec(text)) !== null) {
    let tagWithHash = m[1].replace(/[^\p{L}\p{M}\p{N}_#]+$/gu, "");
    if (tagWithHash.length <= 1) continue;
    const tag = tagWithHash.slice(1);
    if (tag.length > 64) continue;
    const index = m.index + m[0].length - tagWithHash.length;
    const byteStart = enc.encode(text.slice(0, index)).length;
    const byteEnd = byteStart + enc.encode(tagWithHash).length;
    if (facetOverlaps(facets, byteStart, byteEnd)) continue;
    facets.push({
      $type: "app.bsky.richtext.facet",
      index: { byteStart, byteEnd },
      features: [{ $type: "app.bsky.richtext.facet#tag", tag }],
    });
  }
}
