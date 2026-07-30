// Computed contrast gate (Doctrine §4: "Contrast is COMPUTED, never eyeballed:
// a CI gate that exits non-zero on any failure. New fg/bg pairs are added to the
// gate in the SAME commit.").
//
// Checks each meaning-bearing foreground/background pair in every palette
// against the FAMILY floors (hub PALETTES.md §2 — text 4.6, rail 3.4), which sit
// above the bare WCAG numbers on purpose. Exits non-zero on any failure so CI
// blocks the merge. scripts/verify-palette-spec.mjs is the companion that proves
// these values are the ones the browser actually resolves.
//
// Hues are decorative here (label + icon + shape carry meaning — Doctrine §4),
// so the six --core-* colors are NOT gated as text. Anything that carries
// meaning as text, or as a focus indicator, IS.
//
// SOURCE OF TRUTH: src/styles/tokens.mjs, imported below. These values used to
// be typed out again in this file, "mirroring theme.css", with a comment asking
// the next person to remember to change both. That is the drift factory the
// hub's PALETTES.md §6 describes; the mirror is gone.

import { PALETTES } from '../src/styles/tokens.mjs';

// ---------------------------------------------------------------------------
// WCAG relative luminance + contrast ratio (WCAG 2.1, sRGB).
// ---------------------------------------------------------------------------
function hexToRgb(hex) {
  const h = hex.replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
}
// Accepts "#rrggbb" and "rgba(r,g,b,a)". Three of the four palette families use
// a TRANSLUCENT rail, which is the right shape for the job — it composites
// against whatever fill it happens to edge instead of being tuned for one of
// them. It also means the rail has no colour of its own until you name the
// backdrop, so it is resolved per pair rather than once.
function parseColor(value) {
  const t = String(value).trim();
  if (t.startsWith('#')) return { rgb: hexToRgb(t), alpha: 1 };
  const n = (t.match(/[\d.]+/g) || []).map(Number);
  if (n.length < 3) throw new Error(`unparseable colour: ${t}`);
  return { rgb: n.slice(0, 3).map((v) => v / 255), alpha: n.length > 3 ? n[3] : 1 };
}
const over = (fg, bg) => (fg.alpha >= 1 ? fg.rgb
  : fg.rgb.map((v, i) => v * fg.alpha + bg.rgb[i] * (1 - fg.alpha)));
function relLuminance(rgb) {
  const [r, g, b] = rgb.map((c) =>
    (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const bg = parseColor(b);
  if (bg.alpha < 1) throw new Error(`a background may not be translucent: ${b}`);
  const la = relLuminance(over(parseColor(a), bg));
  const lb = relLuminance(bg.rgb);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// ---------------------------------------------------------------------------
// The pairs. `min` is the WCAG threshold; `kind` documents why.
//   text      → 4.5:1 (WCAG 1.4.3, normal-size body text)
//   large     → 3.0:1 (WCAG 1.4.3, >=18pt / >=14pt bold — used sparingly)
//   nonText   → 3.0:1 (WCAG 1.4.11, focus rings & active component borders)
// fg/bg are token names resolved within each palette above.
// ---------------------------------------------------------------------------
// Family floors (hub PALETTES.md §2), not the bare WCAG numbers:
//   TEXT 4.6, not AA's 4.5 — a value specced AT the line drifts under it the
//     first time a neighbouring token moves. This app shipped --accent at
//     exactly 4.50 on --surface-2 and the old 4.5 threshold called it a pass.
//   RAIL 3.4, not 1.4.11's 3.0 — a 1px edge renders ~0.15 below its arithmetic
//     because of antialiasing. Measured by the family, not assumed.
const TEXT = 4.6;
const LARGE = 3.0;
const NONTEXT = 3.0;
const RAIL = 3.4;

const PAIRS = [
  // Body + card text.
  { fg: 'ink', bg: 'bg', min: TEXT, note: 'body text on page' },
  { fg: 'ink', bg: 'surface', min: TEXT, note: 'text on cards / inputs / buttons' },
  { fg: 'ink', bg: 'surface-2', min: TEXT, note: 'text on hover / selected surface' },
  // Muted / secondary text (definitions, hints, taglines, footer, breadcrumb sep).
  { fg: 'ink-soft', bg: 'bg', min: TEXT, note: 'muted text on page' },
  { fg: 'ink-soft', bg: 'surface', min: TEXT, note: 'muted text on cards' },
  { fg: 'ink-soft', bg: 'surface-2', min: TEXT, note: 'muted text on hover / selected surface' },
  // Accent as link text (breadcrumb crumbs are underlined accent-colored links).
  { fg: 'accent', bg: 'bg', min: TEXT, note: 'accent link text (breadcrumbs) on page' },
  // Inverse: primary/bar/toggle/seg active buttons paint --bg text on --accent.
  { fg: 'bg', bg: 'accent', min: TEXT, note: 'button label (--bg) on --accent fill' },
  // Accent also lands as text on a card and on the hover/selected fill; it is
  // additionally the border of a checked radio/checkbox, so it owes both floors.
  { fg: 'accent', bg: 'surface', min: TEXT, note: 'accent link text / active border on cards' },
  { fg: 'accent', bg: 'surface-2', min: TEXT, note: 'accent link text / active border on hover / selected' },
  // Focus ring must be visible against the surfaces it draws on (non-text UI).
  { fg: 'focus', bg: 'bg', min: NONTEXT, note: 'focus ring on page' },
  { fg: 'focus', bg: 'surface', min: NONTEXT, note: 'focus ring on cards' },
  { fg: 'focus', bg: 'surface-2', min: NONTEXT, note: 'focus ring on hover / selected surface' },
  // THE RAIL (WCAG 1.4.11). --line is the 1px border on every card, chip, input,
  // segmented button, radio and checkbox. Page→surface fill separation is only
  // ~1.13:1, so this border is not decoration — it is the only thing telling a
  // control from the page, which by PALETTES.md §1 makes it a rail whatever it
  // is named. It was absent from this gate entirely until 2026-07-30, which is
  // how it shipped at 1.16–1.56:1 through two accessibility audits.
  { fg: 'line', bg: 'bg', min: RAIL, note: 'control edge against the page' },
  { fg: 'line', bg: 'surface', min: RAIL, note: 'control edge against the card fill' },
  { fg: 'line', bg: 'surface-2', min: RAIL, note: 'control edge against hover / selected' },
  { fg: 'line', bg: 'surface-3', min: RAIL, note: 'control edge against the checked fill' },
  // The checked/pressed fill is a real background too — text, muted text and the
  // accent all land on it (a ticked word in the outside-in grid, a chosen radio).
  { fg: 'ink', bg: 'surface-3', min: TEXT, note: 'text on the checked fill' },
  { fg: 'ink-soft', bg: 'surface-3', min: TEXT, note: 'muted text on the checked fill' },
  { fg: 'accent', bg: 'surface-3', min: TEXT, note: 'accent text / active border on the checked fill' },
  { fg: 'focus', bg: 'surface-3', min: NONTEXT, note: 'focus ring on the checked fill' },
];

// ---------------------------------------------------------------------------
// Shape checks run FIRST. A palette missing a token used to reach the maths as
// `undefined` and throw a stack trace out of relLuminance — non-zero, so not
// unsafe, but the operator got a crash instead of the name of the broken token.
// A gate should say what is wrong, not merely refuse to finish.
// ---------------------------------------------------------------------------
const failures = [];
const OPAQUE = /^#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?$/;
const TRANSLUCENT_OK = new Set(['line', 'hairline']);
for (const [mode, palette] of Object.entries(PALETTES)) {
  for (const [token, value] of Object.entries(palette)) {
    let ok = typeof value === 'string' && OPAQUE.test(value);
    if (!ok && TRANSLUCENT_OK.has(token)) {
      try { parseColor(value); ok = true; } catch { ok = false; }
    }
    if (!ok) {
      console.error(`  ✗ palette "${mode}" token --${token} is not a usable colour: ${JSON.stringify(value)}`
        + (TRANSLUCENT_OK.has(token) ? '' : ' (only the rail and hairline may be translucent — everything else is a backdrop for something)'));
      failures.push({ shape: true });
    }
  }
  // One line per missing token, not one per pair that happens to use it.
  const needed = new Set(PAIRS.flatMap((p) => [p.fg, p.bg]));
  for (const role of needed) {
    if (!(role in palette)) {
      console.error(`  ✗ palette "${mode}" does not declare --${role}, which the gate checks`);
      failures.push({ shape: true });
    }
  }
}
if (failures.length) {
  console.error(`\nFAIL — ${failures.length} malformed palette(s); fix src/styles/tokens.mjs.`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Run the gate.
// ---------------------------------------------------------------------------
const rows = [];
for (const [mode, palette] of Object.entries(PALETTES)) {
  for (const p of PAIRS) {
    const fg = palette[p.fg];
    const bg = palette[p.bg];
    const ratio = contrast(fg, bg);
    const pass = ratio >= p.min;
    if (!pass) failures.push({ mode, ...p, fg, bg, ratio });
    rows.push({ mode, pair: `${p.fg} on ${p.bg}`, ratio: ratio.toFixed(2), min: p.min.toFixed(1), pass, note: p.note });
  }
}

// Report.
let curMode = null;
for (const r of rows) {
  if (r.mode !== curMode) { curMode = r.mode; console.log(`\n  ${curMode}`); }
  const mark = r.pass ? '✓' : '✗';
  console.log(`    ${mark} ${r.pair.padEnd(24)} ${r.ratio.padStart(6)} : 1  (min ${r.min})  ${r.note}`);
}

// ---------------------------------------------------------------------------
// Drift guards. Two, and both FAIL rather than warn — the hub's a11y-gate.mjs
// rule that "a registry that stops matching must fail loudly, never be skipped".
//
// 1. Every colour token tokens.mjs declares is either gated above or listed here
//    with a reason. A new token that nobody gated is the exact way --line went
//    unchecked for the whole life of this app.
// 2. Every palette declares the same token set, so one theme cannot quietly
//    omit a token and fall back to another palette's value.
// ---------------------------------------------------------------------------
const UNGATED = {
  // The hairline is DECORATIVE by definition (PALETTES.md §1) and deliberately
  // sits below the rail floor. It is only used on non-interactive container
  // edges whose own fill already separates them from the page by >= 1.5:1, so it
  // is never the only thing identifying anything. scripts/audit-a11y.mjs asserts
  // that separation rather than trusting this sentence.
  hairline: 'decorative container edge, never a control boundary; the container fill carries the separation',
  'core-joyful': 'decorative category hue — band/wedge/bar only, never text; meaning rides on the adjacent label and glyph (Doctrine §4)',
  'core-powerful': 'as above',
  'core-peaceful': 'as above',
  'core-sad': 'as above',
  'core-mad': 'as above',
  'core-scared': 'as above',
};
const gated = new Set(PAIRS.flatMap((p) => [p.fg, p.bg]));
const tokenSets = Object.entries(PALETTES).map(([n, p]) => [n, Object.keys(p)]);
const allTokens = [...new Set(tokenSets.flatMap(([, ks]) => ks))];

const ungoverned = allTokens.filter((t) => !gated.has(t) && !(t in UNGATED));
if (ungoverned.length) {
  console.error(`\n  ✗ tokens.mjs declares colour token(s) this gate never checks:`
    + ` ${ungoverned.join(', ')}`);
  console.error('    Add a pair above, or an explicit reason to UNGATED, in this same commit.');
  failures.push({ drift: true });
}
const stale = Object.keys(UNGATED).filter((t) => !allTokens.includes(t));
if (stale.length) {
  console.error(`\n  ✗ UNGATED excuses token(s) that no longer exist: ${stale.join(', ')}`);
  console.error('    An excuse that matches nothing hides the next real gap — delete it.');
  failures.push({ drift: true });
}
const reference = tokenSets[0];
for (const [name, keys] of tokenSets.slice(1)) {
  const missing = reference[1].filter((k) => !keys.includes(k));
  const extra = keys.filter((k) => !reference[1].includes(k));
  if (missing.length || extra.length) {
    console.error(`\n  ✗ palette "${name}" does not declare the same tokens as "${reference[0]}"`
      + `${missing.length ? ` — missing ${missing.join(', ')}` : ''}`
      + `${extra.length ? ` — extra ${extra.join(', ')}` : ''}`);
    failures.push({ drift: true });
  }
}

console.log('');
if (failures.length) {
  console.error(`FAIL — ${failures.length} contrast issue(s). Fix the tokens or the gate before merging.`);
  process.exit(1);
}
console.log(`PASS — ${rows.length} pairs across ${Object.keys(PALETTES).length} palettes`
  + ` meet the family floors (text ${TEXT}, rail ${RAIL}, non-text ${NONTEXT}).`);
