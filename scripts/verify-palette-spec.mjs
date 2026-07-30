// Palette-spec verifier — proves the role spec matches what the BROWSER resolves.
//
// The hub's palette-check.mjs (PALETTES.md) grades a palette described in ROLES.
// That grade is only worth the spec it was handed: a mistyped hex or a
// mis-reasoned cascade produces a confident, precise, wrong answer. This script
// closes that gap by booting the built app in every theme, asking Chromium what
// each token actually resolved to, and diffing against the spec.
//
// Two measurement traps from PALETTES.md §7 are deliberately designed around:
//
//   - "String-comparing colours fails silently." getComputedStyle on an
//     unregistered custom property hands back the AUTHORED token stream
//     ("#F5F1E8"), not a resolution — comparing those strings would pass a spec
//     the browser never agreed with. We paint each token onto a probe element
//     and read `color` back as rgb(), then compare NUMERICALLY.
//   - "Computed style reports a gradient page as transparent." The page colour is
//     additionally read as a real PIXEL off a screenshot, so the backdrop is
//     measured rather than inferred.
//
// Run: npm run a11y:palette   (needs `npm run build` first)

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname, normalize } from 'node:path';
import { chromium } from 'playwright-core';
import { FAMILY_LIST, MODES, CONTRASTS, resolvePaletteName } from '../src/styles/tokens.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DIST = join(ROOT, 'dist');
// An explicit path lets a refactor be proved against the PREVIOUS spec: if the
// browser still matches the spec written before the change, the change moved
// nothing. Comparing a regenerated spec with CSS generated from the same source
// would agree even if both were wrong.
const SPEC = process.argv[2] ? process.argv[2] : join(ROOT, 'palettes', 'nd-toolbox.json');

if (!existsSync(DIST)) {
  console.error('No dist/ — run `npm run build` first.');
  process.exit(1);
}

function resolveChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const known = [
    '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
    '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell',
  ];
  for (const p of known) if (existsSync(p)) return p;
  try {
    const p = chromium.executablePath();
    if (p && existsSync(p)) return p;
  } catch { /* no registered browser; fall through to the default */ }
  return null;
}

// ---------------------------------------------------------------------------
// The role → token map. This is the ONLY place the app's token names meet the
// hub's role vocabulary; PALETTES.md §1 is the contract it implements.
// ---------------------------------------------------------------------------
const ROLE_TOKENS = {
  page: ['--bg'],
  surfaces: ['--surface', '--surface-2', '--surface-3'],
  rail: ['--line'],
  text: ['--ink', '--ink-soft', '--ink-faint'],
  accents: { primary: '--accent' },
};

// Spec name → the settings that reach that palette, and the system colour-scheme
// to emulate. DERIVED from tokens.mjs rather than typed here: the route table
// and the shipping app now answer "which palette does this setting land on?"
// from the same function, so a palette cannot be added without being measured.
//
// `auto` is the DEFAULT theme and therefore the most-used path through this CSS,
// and it is the only one that depends on a media query rather than an attribute.
// It was not covered here until 2026-07-30. Each auto row asserts that the
// default setting lands on the same palette an explicit choice does — which is
// the actual promise "match my system" makes.
const THEME_SETTINGS = {};
for (const f of FAMILY_LIST) {
  for (const mode of MODES) {
    for (const contrast of CONTRASTS) {
      const settings = { theme: mode, palette: f.id, contrast };
      const auto = { theme: 'auto', palette: f.id, contrast };
      const name = resolvePaletteName(settings, mode === 'dark');
      (THEME_SETTINGS[name] ||= []).push({ settings, scheme: mode });
      (THEME_SETTINGS[name] ||= []).push({
        settings: auto, scheme: mode, via: `auto @ system ${mode}`,
      });
    }
  }
}

const SETTINGS_KEY = 'nd-toolbox:settings:v1';

/* ---------- colour parsing (numeric, never string comparison) ---------- */
// Returns [r, g, b, a]. The rail and the hairline are legitimately TRANSLUCENT
// in three of the four families — that is the right shape for an edge, since it
// composites against whatever fill it happens to sit on instead of being tuned
// for one of them. So alpha is compared rather than waived: a rail that shipped
// at .62 when the spec said .68 is a real difference and the gate should say so.
function parseAny(s) {
  const t = String(s).trim();
  if (t.startsWith('#')) {
    const h = t.slice(1);
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [...[0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)), 1];
  }
  const n = (t.match(/[\d.]+/g) || []).map(Number);
  if (n.length < 3) return null;
  return [...n.slice(0, 3), n.length > 3 ? n[3] : 1];
}
// Roles that are a BACKGROUND for something else must be opaque, or the
// contrast maths downstream is computing against a colour nothing renders.
const OPAQUE_ROLES = /^(page|surface|text|accent)/;
const same = (a, b) => a && b
  && a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= 1)
  && Math.abs(a[3] - b[3]) <= 0.01;
const fmt = (c) => (c
  ? (c[3] >= 1 ? `rgb(${c.slice(0, 3).map((v) => Math.round(v)).join(',')})`
    : `rgba(${c.slice(0, 3).map((v) => Math.round(v)).join(',')},${c[3]})`)
  : 'unresolvable');

/* ---------- static file server for dist/ ---------- */
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.map': 'application/json', '.woff2': 'font/woff2',
};
const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let rel = normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
    if (rel === '/' || rel === '\\') rel = '/index.html';
    let file = join(DIST, rel);
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) file = join(DIST, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(500); res.end('server error');
  }
});
const port = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const origin = `http://127.0.0.1:${port}`;

/* ---------- run ---------- */
const spec = JSON.parse(await readFile(SPEC, 'utf8'));
const browser = await chromium.launch(
  resolveChrome() ? { executablePath: resolveChrome() } : {});
const problems = [];
let compared = 0;

// Every spec palette must have a route to reach it, and every reachable theme
// must be in the spec. A silently skipped theme is the failure mode the hub's
// a11y-gate.mjs calls "a registry that fails loudly" (Doctrine §4).
const specNames = Object.keys(spec).filter((k) => !k.startsWith('_'));
for (const n of specNames) {
  if (!THEME_SETTINGS[n]) problems.push(`spec declares palette "${n}" with no way to reach it in the app`);
}
for (const n of Object.keys(THEME_SETTINGS)) {
  if (!specNames.includes(n)) problems.push(`the app can reach theme "${n}" but the spec never declares it`);
}

try {
  for (const name of specNames) {
    const routes = THEME_SETTINGS[name];
    if (!routes) continue;
    const p = spec[name];
    for (const route of routes) {
    const where = route.via ? `${name} (${route.via})` : name;
    const context = await browser.newContext({
      viewport: { width: 900, height: 700 }, colorScheme: route.scheme,
    });
    const page = await context.newPage();
    await page.addInitScript(([k, v]) => {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
    }, [SETTINGS_KEY, route.settings]);
    await page.goto(`${origin}/#/`, { waitUntil: 'load' });
    await page.waitForSelector('[data-focus], main', { timeout: 5000 }).catch(() => {});

    // Ask the BROWSER what each token resolves to, by painting it and reading
    // `color` back — never by string-comparing the authored custom property.
    const resolved = await page.evaluate((tokens) => {
      const probe = document.createElement('span');
      probe.style.position = 'absolute';
      probe.style.opacity = '0';
      probe.setAttribute('aria-hidden', 'true');
      document.body.appendChild(probe);
      const out = {};
      for (const t of tokens) {
        probe.style.color = '';
        probe.style.color = `var(${t})`;
        const c = getComputedStyle(probe).color;
        // An undeclared token leaves color at its inherited value; mark it absent
        // by checking the property actually exists on the root.
        const declared = getComputedStyle(document.documentElement)
          .getPropertyValue(t).trim() !== '';
        out[t] = declared ? c : null;
      }
      probe.remove();
      return out;
    }, [...new Set([
      ...ROLE_TOKENS.page, ...ROLE_TOKENS.surfaces, ...ROLE_TOKENS.rail,
      ...ROLE_TOKENS.text, ...Object.values(ROLE_TOKENS.accents),
    ])]);

    // The page colour again, as a real pixel — closes the "computed style
    // reports a gradient page as transparent" trap.
    const shot = await page.screenshot({ clip: { x: 2, y: 2, width: 4, height: 4 } });
    const pixel = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(1, 1, 1, 1).data;
      // Alpha 1: a screenshot pixel is what was actually painted, by definition.
      return [d[0], d[1], d[2], 1];
    }, shot.toString('base64'));

    const check = (role, specValue, tokenName) => {
      const want = parseAny(specValue);
      const got = parseAny(resolved[tokenName] ?? '');
      compared++;
      if (!want) { problems.push(`${where}: spec ${role} "${specValue}" is not a colour`); return; }
      if (OPAQUE_ROLES.test(role) && want[3] < 1) {
        problems.push(`${where}: ${role} is translucent (${specValue}) — it is a background for something, so it must be opaque`);
        return;
      }
      if (!got) { problems.push(`${where}: ${role} — token ${tokenName} is not declared in the browser`); return; }
      if (!same(want, got)) {
        problems.push(`${where}: ${role} spec says ${fmt(want)} (${specValue}) but ${tokenName} resolves to ${fmt(got)}`);
      }
    };

    check('page', p.page, ROLE_TOKENS.page[0]);
    (p.surfaces || []).forEach((s, i) => {
      const tok = ROLE_TOKENS.surfaces[i];
      if (!tok) { problems.push(`${where}: spec declares surface ${i + 1} with no token mapped to it`); return; }
      check(`surface ${i + 1}`, s, tok);
    });
    // A token the app declares but the spec never lists is uncovered surface.
    ROLE_TOKENS.surfaces.forEach((tok, i) => {
      if (resolved[tok] && !(p.surfaces || [])[i]) {
        problems.push(`${where}: the app declares ${tok} but the spec lists no surface ${i + 1} — uncovered fill`);
      }
    });
    if (p.rail) check('rail', p.rail, ROLE_TOKENS.rail[0]);
    (p.text || []).forEach((t, i) => {
      const tok = ROLE_TOKENS.text[i];
      if (!tok) { problems.push(`${where}: spec declares text ${i + 1} with no token mapped to it`); return; }
      check(`text ${i + 1}`, t, tok);
    });
    ROLE_TOKENS.text.forEach((tok, i) => {
      if (resolved[tok] && !(p.text || [])[i]) {
        problems.push(`${where}: the app declares ${tok} but the spec lists no text ${i + 1} — uncovered text token`);
      }
    });
    for (const [role, tok] of Object.entries(ROLE_TOKENS.accents)) {
      if (p.accents?.[role]) check(`accent ${role}`, p.accents[role], tok);
    }

    // Pixel cross-check of the page.
    const wantPage = parseAny(p.page);
    compared++;
    if (!same(wantPage, pixel)) {
      problems.push(`${where}: page PIXEL reads ${fmt(pixel)} but the spec says ${fmt(wantPage)} (${p.page})`);
    }

    console.log(`  ${problems.length ? ' ' : '✓'} ${where.padEnd(38)} page ${fmt(pixel)}`
      + `  surfaces ${(p.surfaces || []).map((_, i) => fmt(parseAny(resolved[ROLE_TOKENS.surfaces[i]] ?? ''))).join(' ')}`);
    await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

console.log('');
if (problems.length) {
  console.error(`  Spec/browser disagreements (${problems.length}):`);
  for (const p of problems) console.error(`    ✗ ${p}`);
  console.error(`\nFAIL — palettes/nd-toolbox.json does not describe what the browser renders.`
    + `\n       Fix the spec (or the CSS) before trusting any palette-check.mjs grade built on it.`);
  process.exit(1);
}
const routeCount = Object.values(THEME_SETTINGS).reduce((n, r) => n + r.length, 0);
console.log(`PASS — ${compared} role values across ${specNames.length} palettes`
  + ` (${routeCount} settings routes, incl. data-theme="auto" under both system schemes)`
  + ` match what Chromium resolves.`);
