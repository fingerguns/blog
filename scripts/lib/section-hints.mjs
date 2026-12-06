/**
 * Section tooltips: the line that opens on hover, focus or tap beside each
 * section heading (sectionHeading in scripts/build.mjs). Hand-written and
 * fixed. Until November 2026 the four content sections' lines were redrafted
 * by Claude Fable from recent posts after every change; that drifted into long
 * paragraphs and cost an extra rebuild per write, so they are plain copy now.
 * Edit here; nothing in D1 overrides them.
 */
export const SECTION_HINTS = {
  Thinking: "Short notes and media",
  Writing: "Longer form writing",
  Reading: "Current books and all-time recs",
  Sharing: "Linklog of recent web finds",
  Elsewhere: "About me, what I'm doing now, and where else you can find me",
};

/**
 * The Now page's section tooltips. Thinking and Reading there show one item
 * each, so they get their own lines rather than the homepage's.
 */
export const NOW_SECTION_HINTS = {
  Thinking: "My latest note",
  Reading: "The book I'm reading",
  Working: "What I do for work",
  Walking: "Steps from my Oura ring",
  "Current Location": "The neighborhood I'm in, never an exact spot",
};
