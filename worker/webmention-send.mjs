/**
 * Sending webmentions: when a Thinking note, Sharing link or Writing post
 * goes up, tell each page it links to (and the page a reply answers).
 * https://www.w3.org/TR/webmention/#sending-webmentions
 *
 * Runs in the background (ctx.waitUntil) after the content is saved and its
 * content change recorded, so the source page the receiver fetches to verify
 * is already live through the overlay. Failures are logged and otherwise
 * ignored: a missed webmention is not worth failing a publish over.
 *
 * Parsing (endpoint discovery, target selection) lives in
 * scripts/lib/indieweb.mjs, where npm test covers it.
 */
import { endpointFromHtml, endpointFromLinkHeader, webmentionTargets } from "../scripts/lib/indieweb.mjs";

const SITE_HOST = "rommy.blog";
const FETCH_TIMEOUT_MS = 8000;
// Endpoint discovery needs only the page's <head> and early body; reading
// stops here, so a huge or endless response costs nothing more.
const MAX_DISCOVERY_BYTES = 256 * 1024;
const USER_AGENT = "rommy.blog webmention sender (+https://rommy.blog/colophon/)";

/** Read at most `limit` bytes of a response body as text, then cancel the rest. */
async function readCapped(res, limit) {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (size < limit) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const bytes = new Uint8Array(Math.min(size, limit));
  let offset = 0;
  for (const c of chunks) {
    const take = Math.min(c.byteLength, bytes.byteLength - offset);
    if (take <= 0) break;
    bytes.set(c.subarray(0, take), offset);
    offset += take;
  }
  return new TextDecoder().decode(bytes);
}

/** The webmention endpoint for `target`, or "" when it advertises none. */
export async function discoverEndpoint(target, fetchImpl = fetch) {
  const res = await fetchImpl(target, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  // Relative endpoints resolve against the URL the page came from after redirects.
  const base = res.url || target;
  const fromHeader = endpointFromLinkHeader(res.headers.get("Link"), base);
  if (fromHeader) {
    await res.body?.cancel().catch(() => {});
    return fromHeader;
  }
  const type = res.headers.get("Content-Type") || "";
  if (!res.ok || !/html/i.test(type)) {
    await res.body?.cancel().catch(() => {});
    return "";
  }
  return endpointFromHtml(await readCapped(res, MAX_DISCOVERY_BYTES), base);
}

/** Send one webmention; returns a short outcome for the log line. */
async function sendOne(source, target, fetchImpl) {
  const endpoint = await discoverEndpoint(target, fetchImpl);
  if (!endpoint) return "no endpoint";
  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ source, target }).toString(),
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  await res.body?.cancel().catch(() => {});
  return res.ok ? `sent (${res.status})` : `refused (${res.status})`;
}

/**
 * Notify every page `source` links to. `urls` are raw links from the content
 * (text or hrefs); this filters them (webmentionTargets) and sends to each in
 * turn — sequentially, since a post links to a handful at most and the
 * Worker's subrequest budget is shared with the publish that started this.
 * Resolves with [{ target, result }]; never rejects.
 */
export async function sendWebmentions(source, urls, { fetchImpl = fetch } = {}) {
  const targets = webmentionTargets(urls, SITE_HOST);
  const results = [];
  for (const target of targets) {
    let result;
    try {
      result = await sendOne(source, target, fetchImpl);
    } catch (err) {
      result = `failed (${err?.name === "TimeoutError" ? "timeout" : err?.message || "error"})`;
    }
    results.push({ target, result });
  }
  if (results.length) {
    console.log(JSON.stringify({ event: "webmentions", source, results }));
  }
  return results;
}
