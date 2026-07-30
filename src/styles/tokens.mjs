// THE SINGLE SOURCE OF COLOUR. Nothing else in this repo declares a palette value.
//
// Before 2026-07-30 these values lived in six places — theme.css, the contrast
// gate's hand-typed mirror, the role spec, index.html's theme-color meta, the PWA
// manifest in vite.config.js, and the icon generator — and three of them had
// already drifted: the meta tag and the manifest both shipped #2E3440, a colour
// that appears in no theme, and the icon generator used six core hues that were
// not the app's six core hues. That is the "N sites x families x modes drift
// factory" the hub's PALETTES.md §6 warns about, and it is why consolidation
// happened BEFORE these four families were added, never after: at four families
// x two modes x two contrast settings, six declaration sites would have been 96
// blocks that must never disagree.
//
// Everything downstream is generated or imported from here:
//   src/styles/theme.css        <- scripts/build-theme.mjs (generated, committed)
//   palettes/nd-toolbox.json    <- scripts/build-theme.mjs (generated, committed)
//   scripts/check-contrast.mjs  <- imports PALETTES
//   scripts/generate-icons.mjs  <- imports ICON_*
//   vite.config.js              <- imports MANIFEST
//   the theme-color meta tag    <- set at runtime by shell/services/settings.js
//
// Same idea as the feelings taxonomy: colour is DATA, not code. Edit here and
// run `npm run tokens`; the build fails if the generated files are stale.

// ---------------------------------------------------------------------------
// ROLES (hub PALETTES.md §1).
//
//   bg         page      the backdrop everything sits on
//   surface    surfaces  rest — the card / input / button fill
//   surface-2  surfaces  raised — hover
//   surface-3  surfaces  pressed — checked / selected
//   line       rail      LOAD-BEARING control edge; floor 3.4:1 on every fill
//   hairline   hairline  DECORATIVE container edge; deliberately below the rail
//                        floor, and only ever used where the container's own
//                        fill already separates it from the page (>= 1.5:1), so
//                        it is never the sole thing identifying anything
//   ink        text      primary
//   ink-soft   text      secondary
//   accent     accents   checked as TEXT — breadcrumb links are --accent
//   focus      —         focus ring; checked as a ring at 3:1, never as text
//   core-*     —         six decorative category hues; never carry meaning alone
//
// TWO AXES, INDEPENDENT (PALETTES.md §6): data-theme is the MODE (light/dark,
// or auto), data-palette is the FAMILY. data-contrast is a third, orthogonal
// overlay that this app already had. No new token NAMES per family — a reskin
// stays a drop-in value swap.
// ---------------------------------------------------------------------------

const COLOUR_CORES = {
  'core-joyful': '#C99A2E',
  'core-powerful': '#C57A2E',
  'core-peaceful': '#4E8C63',
  'core-sad': '#3E6E97',
  'core-mad': '#A84A4A',
  'core-scared': '#6E5D93',
};
// The hues collapse to one grey in the monochrome family. Shape + label carry
// everything, which they must anyway: under deuteranopia the sad and scared hues
// separate by only ΔE 2.4, so hue was never a usable channel for that pair.
const GREY_CORES = Object.fromEntries(
  Object.keys(COLOUR_CORES).map((k) => [k, '#6B6B6B']));

// ---------------------------------------------------------------------------
// The four verified families, VERBATIM from the hub's palettes/families.json
// (the "app" entries, not the hub-shaped "tiles" variants). Derived by the
// 2026-07-30 palette council and re-verified on one shared instrument; all four
// clear every hard floor in both modes. Nothing here is invented — PALETTES.md
// §3 exists because tuning one of these roles in isolation breaks another.
//
// The families give three surfaces and three text steps. This app uses all three
// surfaces (rest / hover / checked) and two of the three text steps; it has no
// tertiary text role, and inventing a use for one to consume the value would be
// worse than leaving it.
// ---------------------------------------------------------------------------
const FAMILIES = {
  instrument: {
    label: 'Instrument',
    hint: 'Neutral at night, warm by day. The default.',
    cores: COLOUR_CORES,
    dark: {
      bg: '#1a1a1a', surface: '#3a3a3a', 'surface-2': '#414141', 'surface-3': '#484848',
      line: 'rgba(255,255,255,.62)', hairline: 'rgba(255,255,255,.17)',
      ink: '#eaeaea', 'ink-soft': '#d2d2d2', accent: '#9fc2f5',
    },
    light: {
      bg: '#c4bcab', surface: '#eee6d6', 'surface-2': '#f4ecdd', 'surface-3': '#faf3e5',
      line: 'rgba(39,33,25,.68)', hairline: 'rgba(39,33,25,.22)',
      ink: '#272119', 'ink-soft': '#363026', accent: '#17458f',
    },
  },
  paper: {
    label: 'Paper',
    hint: 'Cool at night, warm paper by day.',
    cores: COLOUR_CORES,
    dark: {
      bg: '#141519', surface: '#35373c', 'surface-2': '#3e4045', 'surface-3': '#484a4f',
      line: 'rgba(255,255,255,.64)', hairline: 'rgba(255,255,255,.16)',
      ink: '#e6e8ec', 'ink-soft': '#c9ccd2', accent: '#a3c4ff',
    },
    light: {
      bg: '#c8c1b0', surface: '#f2eee3', 'surface-2': '#f6f3ea', 'surface-3': '#fbf9f3',
      line: 'rgba(43,36,24,.66)', hairline: 'rgba(43,36,24,.24)',
      ink: '#322e25', 'ink-soft': '#433d30', accent: '#164493',
    },
  },
  // The monochrome family is also the one that greys the six category hues.
  // That is what "Calm monochrome" has always meant in this app, and keeping the
  // two together means the setting a reader already chose keeps its meaning —
  // while finally gaining a dark version, which it never had.
  mono: {
    label: 'Calm monochrome',
    hint: 'No colour at all — shape and label carry everything.',
    cores: GREY_CORES,
    dark: {
      bg: '#131313', surface: '#363636', 'surface-2': '#3e3e3e', 'surface-3': '#454545',
      line: 'rgba(255,255,255,.62)', hairline: 'rgba(255,255,255,.14)',
      ink: '#e6e6e6', 'ink-soft': '#cfcfcf', accent: '#93b9ea',
    },
    light: {
      bg: '#c5c5c5', surface: '#efefef', 'surface-2': '#f5f5f5', 'surface-3': '#fbfbfb',
      line: 'rgba(20,20,20,.60)', hairline: 'rgba(20,20,20,.24)',
      ink: '#252525', 'ink-soft': '#353535', accent: '#274b86',
    },
  },
  soft: {
    label: 'Soft',
    hint: 'The lowest glare, with contrast kept gentle.',
    cores: COLOUR_CORES,
    dark: {
      bg: '#15161a', surface: '#36373c', 'surface-2': '#3c3d43', 'surface-3': '#43444a',
      line: '#9da1a9', hairline: 'rgba(255,255,255,.17)',
      ink: '#e0e2e7', 'ink-soft': '#c9cbd1', accent: '#97b8ec',
    },
    light: {
      bg: '#bfbab0', surface: '#e8e4da', 'surface-2': '#eeebe2', 'surface-3': '#f5f2ea',
      line: '#5f594c', hairline: 'rgba(46,41,33,.28)',
      ink: '#2e2921', 'ink-soft': '#3e392f', accent: '#204478',
    },
  },
};

export const FAMILY_LIST = Object.entries(FAMILIES)
  .map(([id, f]) => ({ id, label: f.label, hint: f.hint }));
export const DEFAULT_FAMILY = 'instrument';

// ---------------------------------------------------------------------------
// High contrast is a functional override, not a look: someone who turns it on is
// asking for maximum separation, so the chrome goes to the extremes and stops
// expressing the family. The family's accent and category hues survive, because
// those are what still tell one thing from another.
//
// This is also the one place the halation cap (PALETTES.md §4, ~13-15:1) is
// knowingly exceeded — pure black on pure white is 21:1. That is the setting's
// entire purpose, so the cap is reported and overridden rather than obeyed.
//
// The surface ladder still steps monotonically away from the page: white cards
// on a white page separated by a pure-black rail, then a grey hover, then a
// darker checked state.
// ---------------------------------------------------------------------------
const HIGH_CONTRAST = {
  light: {
    bg: '#FFFFFF', surface: '#FFFFFF', 'surface-2': '#E8E8E8', 'surface-3': '#DADADA',
    line: '#000000', hairline: '#000000',
    ink: '#000000', 'ink-soft': '#1a1a1a', focus: '#0033CC',
  },
  dark: {
    bg: '#000000', surface: '#000000', 'surface-2': '#262626', 'surface-3': '#383838',
    line: '#FFFFFF', hairline: '#FFFFFF',
    ink: '#FFFFFF', 'ink-soft': '#EDEDED', focus: '#7FB0FF',
  },
};

export const MODES = ['light', 'dark'];
export const CONTRASTS = ['normal', 'high'];

export const paletteName = (family, mode, contrast) =>
  `${family}-${mode}${contrast === 'high' ? '-high' : ''}`;

// Build every family x mode x contrast combination. One function, so no
// combination can be forgotten and none can be special-cased by hand.
function buildPalettes() {
  const out = {};
  for (const [family, f] of Object.entries(FAMILIES)) {
    for (const mode of MODES) {
      for (const contrast of CONTRASTS) {
        const base = f[mode];
        const hc = contrast === 'high' ? HIGH_CONTRAST[mode] : null;
        out[paletteName(family, mode, contrast)] = {
          ...base,
          // --focus follows the accent at normal contrast (the families verify
          // their accent as a ring as well as as text); high contrast supplies
          // its own, brighter one.
          focus: base.accent,
          ...(hc || {}),
          ...f.cores,
        };
      }
    }
  }
  return out;
}

export const PALETTES = buildPalettes();

// ---------------------------------------------------------------------------
// Which CSS selector reaches each palette. Both attributes are on <html>, and
// every block declares every token — no cascade arithmetic, nothing depending on
// one rule overriding another. `media` entries go inside prefers-color-scheme.
// ---------------------------------------------------------------------------
export const SELECTORS = (() => {
  const out = [];
  for (const family of Object.keys(FAMILIES)) {
    // data-palette is absent until the shell writes it, so the default family
    // also answers to "no data-palette at all".
    const at = family === DEFAULT_FAMILY
      ? [':root:not([data-palette])', `:root[data-palette='${family}']`]
      : [`:root[data-palette='${family}']`];
    for (const contrast of CONTRASTS) {
      const c = contrast === 'high' ? "[data-contrast='high']" : ":not([data-contrast='high'])";
      const sel = (themeSel) => at.map((a) => `${a}${themeSel}${c}`).join(',\n');
      // NEGATIVE selectors on purpose. "Light unless explicitly dark" and "dark
      // unless explicitly light" leave no gap: a data-theme this app has never
      // heard of — a stale value from an old build, a hand-edited attribute —
      // still lands on a complete palette. Matching only the values we expect
      // would leave the page with NO tokens at all, which renders as unstyled
      // black-on-white rather than as an obvious bug.
      out.push({ palette: paletteName(family, 'light', contrast), selector: sel(":not([data-theme='dark'])") });
      out.push({ palette: paletteName(family, 'dark', contrast), selector: sel("[data-theme='dark']") });
      out.push({
        palette: paletteName(family, 'dark', contrast),
        selector: sel(":not([data-theme='light']):not([data-theme='dark'])"),
        media: 'dark',
      });
    }
  }
  return out;
})();

// The family a settings blob resolves to, validated. Exported so the shell writes
// a data-palette the CSS is guaranteed to have a block for.
export function resolveFamily(settings = {}) {
  return settings.palette in FAMILIES ? settings.palette : DEFAULT_FAMILY;
}

// Which palette a given settings combination lands on. One function, shared by
// the runtime (to colour the status bar) and by the gates (to know which
// combinations must be graded) — so "what ships" and "what is measured" cannot
// answer this question differently.
export function resolvePaletteName(settings = {}, prefersDark = false) {
  const family = resolveFamily(settings);
  const chosen = !settings.theme || settings.theme === 'auto'
    ? (prefersDark ? 'dark' : 'light')
    : settings.theme;
  const mode = MODES.includes(chosen) ? chosen : 'light';
  const name = paletteName(family, mode, settings.contrast === 'high' ? 'high' : 'normal');
  return name in PALETTES ? name : paletteName(DEFAULT_FAMILY, 'light', 'normal');
}

// Non-palette design tokens that belong in :root but never vary by theme.
export const CONSTANTS = { radius: '14px', tap: '44px' };

// The PWA manifest and the install icons. Chosen from the palette rather than
// typed separately — the manifest shipped #2E3440 for months, a colour that
// exists in no theme in this app. The manifest cannot follow a live setting, so
// it takes the default family's light page.
export const MANIFEST = {
  background_color: PALETTES[paletteName(DEFAULT_FAMILY, 'light', 'normal')].bg,
  theme_color: PALETTES[paletteName(DEFAULT_FAMILY, 'light', 'normal')].bg,
};
export const ICON_HUB = '#F5F1E8';
// DELIBERATELY NOT the six --core-* hues. The install icon paints its wedges on
// a watercolour photograph, and the app hues go muddy over it; these are lighter
// tints of the same six, in the same order. Recorded here so the pair is visible
// in one place — they were previously typed only inside the icon script, where
// nothing connected them to the palette they represent. If the core hues ever
// change, these need a matching pass and a re-run of `npm run icons`; the icons
// are committed PNGs and CI does not regenerate them.
export const ICON_CORES = ['#E6C56B', '#E0A56B', '#8FBF9F', '#7FA8C9', '#C98A8A', '#A99BC1'];
