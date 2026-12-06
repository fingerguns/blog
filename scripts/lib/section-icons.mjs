// Icons for the section headings on the homepage and the Now page. Thinking,
// Writing, Reading and Sharing use the same glyphs as their admin tabs
// (admin/index.html, `.tab-glyph`), so a section looks the same in both
// places — keep the two in step; so does Current Location (the admin
// Location tab's pin). Elsewhere is a globe, Working a briefcase and Walking
// a walk-signal figure (or footprints: WALKING_ICON), which have no admin tab.

const svg = (paths) =>
  `<svg class="section-icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;

// The Now page's Walking icon, switchable: "walker" is the striding figure of
// a New York walk signal (drawn for this site: a solid head and thick limbs,
// unlike the outlined set around it, because the signal's figure is solid);
// "footprints" is the outlined pair it replaced. Change WALKING_ICON to swap.
export const WALKING_ICONS = {
  walker: svg(
    '<circle cx="13.5" cy="3.6" r="2" fill="currentColor" stroke="none"/><path d="M12.6 7.6 11 13.6" stroke-width="3.4"/><path d="M11 13.6 8.4 17.2 5.6 20.6M11 13.6l2.9 3.4 1.4 4.4M12.3 8.6l-3 2.2-1.6 2.6M12.6 8.6l2.4 2.6 2.7.9" stroke-width="2.4"/>'
  ),
  footprints: svg(
    '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>'
  ),
};
export const WALKING_ICON = "walker";

export const SECTION_ICONS = {
  // speech bubble
  Thinking: svg('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'),
  // pen
  Writing: svg(
    '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>'
  ),
  // open book
  Reading: svg(
    '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>'
  ),
  // link
  Sharing: svg(
    '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'
  ),
  // globe
  Elsewhere: svg('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'),
  // Now page only: briefcase, the walking icon above, map pin
  Working: svg('<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>'),
  Walking: WALKING_ICONS[WALKING_ICON],
  "Current Location": svg(
    '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>'
  ),
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * What goes inside a section heading's hint span: the label as text, or —
 * when `icon` is set and the label has one — the icon, with the label kept
 * as visually hidden text so the heading's accessible name is unchanged.
 */
export function sectionLabelHtml(label, { icon = false } = {}) {
  const glyph = icon ? SECTION_ICONS[label] : null;
  if (!glyph) return esc(label);
  return `${glyph}<span class="visually-hidden">${esc(label)}</span>`;
}

/**
 * The tooltip's contents. An icon heading's tooltip starts with the section's
 * name, since the icon alone doesn't say it; that name is aria-hidden because
 * a screen reader already has it as the heading text.
 */
export function sectionTipHtml(label, hint, { icon = false } = {}) {
  const name = icon && SECTION_ICONS[label] ? `<span class="section-hint-name" aria-hidden="true">${esc(label)}</span>` : "";
  return `${name}${esc(hint ?? "")}`;
}
