import { escHtml } from "../html.mjs";

/**
 * A homepage section's link to its archive: a lone arrow, named
 * "All <section>" for screen readers. styles.css (.section-more) keeps it out
 * of sight until the section is hovered or focused, except on touch screens.
 * Shared by the build and the live overlay, since the Thinking section's
 * arrow sits inside its live-rendered note (homeThinkingItemHtml).
 */
export function sectionMoreLinkHtml(label, archive) {
  const name = `All ${String(label).toLowerCase()}`;
  return `<a class="section-more" href="${escHtml(archive)}" aria-label="${escHtml(name)}" title="${escHtml(name)}"><span aria-hidden="true">→</span></a>`;
}
