// THE SINGLE SOURCE OF COLOUR. Nothing else in this repo declares a palette value.
//
// Before 2026-07-30 these values lived in six places — theme.css, the contrast
// gate's hand-typed mirror, the role spec, index.html's theme-color meta, the PWA
// manifest in vite.config.js, and the icon generator — and three of them had
// already drifted: the meta tag and the manifest both shipped #2E3440, a colour
// that appears in no theme, and the icon generator used six core hues that were
// not the app's six core hues. That is the "N sites x families x modes drift
// factory" the hub's PALETTES.md §6 warns about, and it is why consolidation
// happens BEFORE any new palette family is added, never after.
//
// Everything downstream is generated or imported from here:
//   src/styles/theme.css        <- scripts/build-theme.mjs (generated, committed)
//   palettes/nd-toolbox.json    <- scripts/build-theme.mjs (generated, committed)
//   scripts/check-contrast.mjs  <- imports PALETTES
//   scripts/generate-icons.mjs  <- imports CORES
//   vite.config.js              <- imports manifest colours
//   the theme-color meta tag    <- set at runtime by shell/services/settings.js
//
// Same idea as the feelings taxonomy: colour is DATA, not code. Edit here and
// run `npm run tokens`; the build fails if the generated files are stale.

// ---------------------------------------------------------------------------
// ROLES (hub PALETTES.md §1). Each palette below declares every token
// explicitly — no cascade arithmetic, no "this block inherits from that one".
// A reader should never have to compute specificity to know what ships.
//
//   bg         page      the backdrop everything sits on
//   surface    surfaces  the card / input / button fill
//   surface-2  surfaces  its hover and selected state
//   line       rail      LOAD-BEARING control edge; floor 3.4:1 on every fill
//   ink        text      primary
//   ink-soft   text      secondary
//   accent     accents   checked as TEXT (breadcrumb links are --accent)
//   focus      —         focus ring only, never text; checked as a ring at 3:1
//   core-*     —         six decorative category hues; never carry meaning alone
// ---------------------------------------------------------------------------

// The six core hues in their full-colour form, shared by every colour palette.
const COLOUR_CORES = {
  'core-joyful': '#C99A2E',
  'core-powerful': '#C57A2E',
  'core-peaceful': '#4E8C63',
  'core-sad': '#3E6E97',
  'core-mad': '#A84A4A',
  'core-scared': '#6E5D93',
};

// Monochrome: the hues collapse to one grey. Shape + label carry everything,
// which they must anyway — under deuteranopia the sad and scared hues separate
// by only ΔE 2.4, so hue was never a usable channel for those two.
const GREY_CORES = Object.fromEntries(
  Object.keys(COLOUR_CORES).map((k) => [k, '#6B6B6B']));

export const PALETTES = {
  light: {
    bg: '#F5F1E8', surface: '#FFFFFF', 'surface-2': '#EFEADD',
    ink: '#23262B', 'ink-soft': '#55595F', line: '#7E7A72',
    accent: '#3A6890', focus: '#1B65C4', ...COLOUR_CORES,
  },
  dark: {
    bg: '#23262B', surface: '#2C3037', 'surface-2': '#333841',
    ink: '#ECEEF1', 'ink-soft': '#AEB4BD', line: '#8A8E93',
    accent: '#8FB6DC', focus: '#8FB6DC', ...COLOUR_CORES,
  },
  mono: {
    bg: '#F3F3F3', surface: '#FFFFFF', 'surface-2': '#E8E8E8',
    ink: '#1C1C1C', 'ink-soft': '#55595F', line: '#787878',
    accent: '#333333', focus: '#000000', ...GREY_CORES,
  },
  // High contrast is a deliberate request for maximum separation, so it is the
  // one place the halation cap (PALETTES.md §4, ~13-15:1) is knowingly exceeded:
  // pure black on pure white is 21:1. That is the point of the setting.
  'light + high-contrast': {
    bg: '#FFFFFF', surface: '#FFFFFF', 'surface-2': '#EFEADD',
    ink: '#000000', 'ink-soft': '#1a1a1a', line: '#000000',
    accent: '#3A6890', focus: '#0033CC', ...COLOUR_CORES,
  },
  'dark + high-contrast': {
    bg: '#000000', surface: '#000000', 'surface-2': '#333841',
    ink: '#FFFFFF', 'ink-soft': '#EDEDED', line: '#FFFFFF',
    accent: '#8FB6DC', focus: '#7FB0FF', ...COLOUR_CORES,
  },
  'mono + high-contrast': {
    bg: '#FFFFFF', surface: '#FFFFFF', 'surface-2': '#E8E8E8',
    ink: '#000000', 'ink-soft': '#1a1a1a', line: '#000000',
    accent: '#333333', focus: '#0033CC', ...GREY_CORES,
  },
};

// ---------------------------------------------------------------------------
// Which CSS selector reaches each palette. Explicit and complete: every block
// declares every token, so nothing depends on one rule overriding another.
// `media` entries are emitted inside a prefers-color-scheme: dark query.
// ---------------------------------------------------------------------------
export const SELECTORS = [
  { palette: 'light', selector: ':root' },
  { palette: 'light', selector: ":root[data-theme='light']" },
  { palette: 'dark', selector: ":root[data-theme='auto']", media: 'dark' },
  { palette: 'dark', selector: ":root[data-theme='dark']" },
  { palette: 'mono', selector: ":root[data-theme='mono']" },
  { palette: 'light + high-contrast', selector: ":root[data-contrast='high']" },
  { palette: 'light + high-contrast', selector: ":root[data-theme='light'][data-contrast='high']" },
  { palette: 'dark + high-contrast', selector: ":root[data-theme='auto'][data-contrast='high']", media: 'dark' },
  { palette: 'dark + high-contrast', selector: ":root[data-theme='dark'][data-contrast='high']" },
  { palette: 'mono + high-contrast', selector: ":root[data-theme='mono'][data-contrast='high']" },
];

// The settings combination that reaches each palette. The runtime uses this to
// pick the theme-color meta; the gates use it to prove every palette is
// reachable and every reachable combination is graded.
export const REACHED_BY = {
  'light': { theme: 'light', contrast: 'normal' },
  'dark': { theme: 'dark', contrast: 'normal' },
  'mono': { theme: 'mono', contrast: 'normal' },
  'light + high-contrast': { theme: 'light', contrast: 'high' },
  'dark + high-contrast': { theme: 'dark', contrast: 'high' },
  'mono + high-contrast': { theme: 'mono', contrast: 'high' },
};

// Which palette a given settings combination lands on. One function, shared by
// the runtime (to colour the status bar) and by the gates (to know which
// combinations must be graded) — so "what ships" and "what is measured" cannot
// answer this question differently.
export function resolvePaletteName(settings = {}, prefersDark = false) {
  const chosen = settings.theme === 'auto' || !settings.theme
    ? (prefersDark ? 'dark' : 'light')
    : settings.theme;
  const base = ['light', 'dark', 'mono'].includes(chosen) ? chosen : 'light';
  const name = settings.contrast === 'high' ? `${base} + high-contrast` : base;
  return name in PALETTES ? name : 'light';
}

// Non-palette design tokens that belong in :root but never vary by theme.
export const CONSTANTS = { radius: '14px', tap: '44px' };

// The PWA manifest and the install icons. Chosen from the palette rather than
// typed separately — the manifest shipped #2E3440 for months, a colour that
// exists in no theme in this app.
export const MANIFEST = {
  background_color: PALETTES.light.bg,
  theme_color: PALETTES.light.bg,
};
export const ICON_HUB = PALETTES.light.bg;
// DELIBERATELY NOT the six --core-* hues. The install icon paints its wedges on
// a watercolour photograph, and the app hues go muddy over it; these are lighter
// tints of the same six, in the same order. Recorded here so the pair is visible
// in one place — they were previously typed only inside the icon script, where
// nothing connected them to the palette they represent. If the core hues ever
// change, these need a matching pass and a re-run of `npm run icons`; the icons
// are committed PNGs and CI does not regenerate them.
export const ICON_CORES = ['#E6C56B', '#E0A56B', '#8FBF9F', '#7FA8C9', '#C98A8A', '#A99BC1'];
