// Device-local settings. Stored in localStorage (small, synchronous, survives
// reloads). Included in backups per the plan. App updates never clear this.
import { PALETTES, resolvePaletteName, resolveFamily } from '../../styles/tokens.mjs';

const KEY = 'nd-toolbox:settings:v1';

export const DEFAULT_SETTINGS = {
  // TWO INDEPENDENT AXES (hub PALETTES.md §6): theme is the MODE, palette is the
  // FAMILY. They used to be one control, which is why "Calm monochrome" had no
  // dark version — it was sitting on the mode axis, so choosing it meant giving
  // up the choice of light or dark.
  theme: 'auto', // auto | light | dark
  reducedMotion: false, // manual toggle (system preference also honored)
  palette: 'instrument', // instrument | paper | mono | soft (see tokens.mjs)
  contrast: 'normal', // normal | high
  density: 'comfortable', // comfortable | low-stim
  textScale: 1, // 0.9 .. 1.6
  navMode: 'columns', // columns | wheel
  wordDepth: 3, // 2 | 3
  simpleMode: false, // fewer words, bigger targets (kids / overwhelming days)
  updatesPaused: false, // block updates entirely until turned back on
  loggingEnabled: false,
  datasetVersion: 1,
};

// Someone who chose "Calm monochrome" chose no colour, and that is a PALETTE
// choice — it used to live on the mode axis, where it also silently meant "and
// light". Move it across so the choice survives and finally gains a dark
// version. Runs on every load, so it also catches a settings blob restored from
// an older backup, not just what happens to be in localStorage.
function migrate(settings) {
  if (settings.theme === 'mono') {
    return { ...settings, theme: 'auto', palette: 'mono' };
  }
  return settings;
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    const stored = raw ? JSON.parse(raw) : {};
    return migrate({ ...DEFAULT_SETTINGS, ...stored });
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage may be unavailable in private mode; app still works in-session */
  }
}

// The browser status bar / window chrome colour. index.html shipped a static
// #2E3440 — a colour in no theme here — which left the bar wrong in every mode.
// It follows the resolved palette instead, and keeps following it when the
// system flips light/dark under data-theme="auto".
let schemeQuery = null;
function paintBrowserChrome(settings) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  if (!schemeQuery && window.matchMedia) {
    schemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    schemeQuery.addEventListener('change', () => paintBrowserChrome(loadSettings()));
  }
  const name = resolvePaletteName(settings, !!schemeQuery?.matches);
  meta.setAttribute('content', PALETTES[name].bg);
}

// Reflect settings onto the document root so CSS can respond.
export function applySettings(settings) {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.palette = resolveFamily(settings);
  root.dataset.contrast = settings.contrast;
  root.dataset.density = settings.density;
  root.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
  root.dataset.simple = settings.simpleMode ? 'on' : 'off';
  root.style.setProperty('--text-scale', String(settings.textScale));
  paintBrowserChrome(settings);
}
