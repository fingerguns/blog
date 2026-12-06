import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import {
  SITE_FONT,
  SITE_FONTS,
  fontPreloadTag,
  applySiteFontToHtml,
  applySiteFontToCss,
} from "./site-font.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const css = readFileSync(join(root, "styles.css"), "utf8");

test("SITE_FONT names a known font", () => {
  assert.ok(SITE_FONT in SITE_FONTS);
});

test("styles.css defines a stack and @font-face rules for every switchable font", () => {
  for (const [key, font] of Object.entries(SITE_FONTS)) {
    assert.match(css, new RegExp(`--font-${key}:\\s*"${font.name}"`), `--font-${key} stack`);
    assert.ok(css.includes(`font-family: "${font.name}";`), `@font-face for ${font.name}`);
    assert.ok(css.includes(`url("${font.preload}")`), `@font-face serves the preloaded file for ${font.name}`);
  }
});

test("styles.css sets --font-sans exactly once, and nothing names a font directly", () => {
  assert.equal(css.match(/--font-sans:\s*var\(--font-[a-z0-9-]+\);/g)?.length, 1);
  const direct = css
    .split("\n")
    .filter((l) => /^\s*font-family:/.test(l))
    .filter((l) => !/var\(--font-sans\)|inherit|monospace/.test(l));
  // The only direct names allowed are the @font-face declarations themselves.
  for (const line of direct) {
    assert.ok(Object.values(SITE_FONTS).some((f) => line.trim() === `font-family: "${f.name}";`), line);
  }
});

test("applySiteFontToCss swaps the --font-sans target", () => {
  const out = applySiteFontToCss(css, "abc-areal");
  assert.ok(out.includes("--font-sans: var(--font-abc-areal);"));
  assert.ok(applySiteFontToCss(out, "schibsted-grotesk").includes("--font-sans: var(--font-schibsted-grotesk);"));
});

test("applySiteFontToHtml swaps a font preload and leaves other preloads alone", () => {
  const html = `${fontPreloadTag("abc-areal")}\n<link rel="preload" href="/x.jpg" as="image" />`;
  const out = applySiteFontToHtml(html, "schibsted-grotesk");
  assert.ok(out.includes(SITE_FONTS["schibsted-grotesk"].preload));
  assert.ok(!out.includes(SITE_FONTS["abc-areal"].preload));
  assert.ok(out.includes('href="/x.jpg"'));
});

test("hand-authored pages carry a preload the build can rewrite", () => {
  for (const page of ["about", "colophon", "contact"]) {
    const html = readFileSync(join(root, page, "index.html"), "utf8");
    assert.equal(applySiteFontToHtml(html, "abc-areal").includes(SITE_FONTS["abc-areal"].preload), true, page);
  }
});

test("an unknown font is an error, not a silent fallback", () => {
  assert.throws(() => fontPreloadTag("comic-sans"), /Unknown site font/);
  assert.throws(() => applySiteFontToCss(css, "comic-sans"), /Unknown site font/);
});

test("the blog title's type is set by one rule, so it matches on every page", () => {
  // Every rule whose selector names .site-title, with its body.
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*\.site-title[^{}]*)\{([^}]*)\}/g)].map((m) => ({
    selector: m[1].trim().replace(/\s+/g, " "),
    body: m[2],
  }));
  const typeRules = rules.filter((r) => /\b(font(-size|-weight|-family)?|letter-spacing|line-height)\s*:/.test(r.body));
  assert.deepEqual(
    typeRules.map((r) => r.selector),
    [".site-title, .post .site-title"],
    "only the shared .site-title rule may set the title's font"
  );
});

test("every generated page head preloads the site font", () => {
  const build = readFileSync(join(root, "scripts", "build.mjs"), "utf8");
  const stylesheetLinks = build.match(/<link rel="stylesheet" href="[./]*styles\.css\?v=\$\{cssV\}" \/>/g) || [];
  const preloads = build.match(/\$\{fontPreloadTag\(\)\}/g) || [];
  assert.ok(stylesheetLinks.length > 0);
  assert.equal(preloads.length, stylesheetLinks.length, "a page head links styles.css without the font preload");
});
