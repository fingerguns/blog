/**
 * The site's one typeface, chosen in one place.
 *
 * To swap fonts, change SITE_FONT to another key of SITE_FONTS and rebuild.
 * The build then applies the choice everywhere it shows up:
 *   - `--font-sans` in styles.css, which every font-family rule uses;
 *   - the font `<link rel="preload">` in the generated pages' heads;
 *   - the same preload in the hand-authored pages (about/, colophon/, contact/).
 *
 * Each font's @font-face rules stay in styles.css and its files stay in R2
 * under /media/fonts/, so the font you are not using costs nothing (a browser
 * downloads a face only when a rule asks for it) and switching back needs no
 * upload. The colophon and README name the current font in prose, so update
 * those by hand when you swap.
 */

export const SITE_FONTS = {
  // Schibsted Grotesk (Schibsted, SIL Open Font License 1.1), Fontsource's
  // variable WOFF2s, split into latin and latin-ext by unicode-range.
  "schibsted-grotesk": {
    name: "Schibsted Grotesk",
    preload: "/media/fonts/schibsted-grotesk/v1/schibsted-grotesk-latin-wght-normal.woff2",
  },
  // ABC Areal (Dinamo), self-hosted under rommy.blog's web license.
  "abc-areal": {
    name: "ABC Areal",
    preload: "/media/fonts/abc-areal/v1/ABCArealVariable.woff2",
  },
};

export const SITE_FONT = "schibsted-grotesk";

function fontFor(key) {
  const font = SITE_FONTS[key];
  if (!font) throw new Error(`Unknown site font "${key}"; expected one of: ${Object.keys(SITE_FONTS).join(", ")}`);
  return font;
}

export function fontPreloadTag(key = SITE_FONT) {
  return `<link rel="preload" href="${fontFor(key).preload}" as="font" type="font/woff2" crossorigin />`;
}

const FONT_PRELOAD_LINK = /<link rel="preload" href="\/media\/fonts\/[^"]+" as="font" type="font\/woff2" crossorigin \/>/g;
const FONT_SANS_DECL = /--font-sans:\s*var\(--font-[a-z0-9-]+\);/g;

/** Point a hand-authored page's font preload at the chosen font. */
export function applySiteFontToHtml(html, key = SITE_FONT) {
  const tag = fontPreloadTag(key);
  return String(html).replace(FONT_PRELOAD_LINK, tag);
}

/** Point styles.css's `--font-sans` at the chosen font's stack. */
export function applySiteFontToCss(css, key = SITE_FONT) {
  fontFor(key);
  return String(css).replace(FONT_SANS_DECL, `--font-sans: var(--font-${key});`);
}
