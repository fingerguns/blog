/**
 * Atom and JSON Feed documents for the per-section feeds (/thinking/feed.xml,
 * /sharing/feed.xml) and the combined /feed.json. The build gathers the
 * entries; this file only serializes them, so it is testable without D1.
 *
 * Entry shape: { id, url, title, published, updated?, contentHtml?, summary?,
 *                externalUrl?, tags? } — dates are ISO strings.
 */
import { escXml } from "./html.mjs";

/** How many entries a section feed carries: enough for any reader's catch-up. */
export const FEED_ENTRY_LIMIT = 50;

export function atomFeedXml({ base, title, path, alternatePath, subtitle = "", author, entries }) {
  const updated = entries.reduce((max, e) => {
    const t = e.updated || e.published;
    return t > max ? t : max;
  }, "1970-01-01T00:00:00.000Z");
  const entriesXml = entries
    .map((e) => {
      const lines = [
        `  <entry>`,
        `    <title>${escXml(e.title)}</title>`,
        `    <link href="${escXml(e.url)}" rel="alternate" type="text/html" />`,
      ];
      if (e.externalUrl && e.externalUrl !== e.url) lines.push(`    <link href="${escXml(e.externalUrl)}" rel="related" type="text/html" />`);
      lines.push(
        `    <id>${escXml(e.id)}</id>`,
        `    <published>${e.published}</published>`,
        `    <updated>${e.updated || e.published}</updated>`
      );
      for (const tag of e.tags || []) lines.push(`    <category term="${escXml(tag)}" />`);
      if (e.summary) lines.push(`    <summary type="text">${escXml(e.summary)}</summary>`);
      if (e.contentHtml) lines.push(`    <content type="html">${escXml(e.contentHtml)}</content>`);
      lines.push(`  </entry>`);
      return lines.join("\n");
    })
    .join("\n");
  // xml:base resolves any root-relative URL in entry content (/media/…) the
  // way the site itself would.
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en" xml:base="${escXml(base)}/">
  <title>${escXml(title)}</title>
  <link href="${escXml(base + path)}" rel="self" type="application/atom+xml" />
  <link href="${escXml(base + alternatePath)}" rel="alternate" type="text/html" />
  <id>${escXml(base + path)}</id>
  <updated>${updated}</updated>
  <author>
    <name>${escXml(author)}</name>
    <uri>${escXml(base)}/</uri>
  </author>
${subtitle ? `  <subtitle type="text">${escXml(subtitle)}</subtitle>\n` : ""}${entriesXml}
</feed>
`;
}

/** A JSON Feed 1.1 document (https://jsonfeed.org/version/1.1). */
export function jsonFeed({ base, title, path, description = "", author, icon, entries }) {
  const feed = {
    version: "https://jsonfeed.org/version/1.1",
    title,
    home_page_url: `${base}/`,
    feed_url: `${base}${path}`,
    language: "en",
    authors: [{ name: author, url: `${base}/` }],
    items: entries.map((e) => {
      const item = { id: e.id, url: e.url, title: e.title, date_published: e.published };
      if (e.updated && e.updated !== e.published) item.date_modified = e.updated;
      if (e.externalUrl) item.external_url = e.externalUrl;
      if (e.contentHtml) item.content_html = e.contentHtml;
      if (e.summary) item.summary = e.summary;
      if (!e.contentHtml) item.content_text = e.summary || e.title;
      if (e.tags?.length) item.tags = e.tags;
      return item;
    }),
  };
  if (description) feed.description = description;
  if (icon) feed.icon = icon;
  return `${JSON.stringify(feed, null, 2)}\n`;
}

/** Newest first, by published date. */
export function newestFirst(a, b) {
  return a.published < b.published ? 1 : a.published > b.published ? -1 : 0;
}
