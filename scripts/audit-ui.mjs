// The accessibility checks axe CANNOT make (Doctrine §4).
//
// axe is very good at roles, names and semantics and says nothing about whether
// a button is big enough to hit, whether a tremor overshoot lands on its
// neighbour, whether a focus ring is actually visible when a real Tab arrives,
// or whether a "decorative" border is secretly the only thing identifying a
// card. Those are measured here, on the rendered page.
//
// Two passes:
//   GEOMETRY — target size, effective hit area, spacing, tiny text, landmarks,
//              keyboard focus. Independent of palette, so it runs once per
//              layout scenario: narrow and wide, default and enlarged text,
//              simple mode, low-stimulation density.
//   COLOUR   — the promises the palette makes about itself: every container
//              wearing the decorative --hairline really is separated from its
//              backdrop by its own fill, and wheel labels really are legible
//              against the wedge they sit on. Runs across every palette.
//
// Both resting views AND expanded states, because most of this app's controls
// only exist once something is open, typed into, or ticked.
//
// Run: npm run a11y:ui   (needs `npm run build` first)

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
if (!existsSync(DIST)) { console.error('No dist/ — run `npm run build` first.'); process.exit(1); }

function resolveChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  for (const p of ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
    '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell']) {
    if (existsSync(p)) return p;
  }
  try { const p = chromium.executablePath(); if (p && existsSync(p)) return p; } catch { /* none */ }
  return null;
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.map': 'application/json' };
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
  } catch { res.writeHead(500); res.end('server error'); }
});
const port = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const origin = `http://127.0.0.1:${port}`;
const SETTINGS_KEY = 'nd-toolbox:settings:v1';

/* ------------------------------------------------------------------ */
/* Scenarios: resting views and expanded states                        */
/* ------------------------------------------------------------------ */
const ROUTES = [
  { path: '/', name: 'Suite home' },
  { path: '/feelings', name: 'Feelings home' },
  { path: '/feelings/n/joyful', name: 'Core node' },
  { path: '/feelings/n/satisfied', name: 'Landing word' },
  { path: '/feelings/outside-in', name: 'Outside-in grid' },
  { path: '/feelings/history', name: 'History', logging: true },
  { path: '/io', name: 'Body check-in' },
  { path: '/settings', name: 'Settings', logging: true },
  { path: '/about', name: 'About' },
];

const STATES = [
  {
    path: '/feelings/n/satisfied', name: 'guidance open',
    open: async (p) => {
      if (!(await p.locator('details.guidance').count())) throw new Error('no guidance panel');
      await p.locator('details.guidance > summary').first().click();
      await p.waitForTimeout(120);
    },
  },
  {
    path: '/feelings', name: 'search results',
    open: async (p) => {
      await p.locator("input[type='search']").fill('anx');
      await p.waitForTimeout(250);
      if (!(await p.locator('.result').count())) throw new Error('no results for "anx"');
    },
  },
  {
    path: '/feelings', name: 'wheel view',
    open: async (p) => {
      await p.getByRole('button', { name: 'Wheel', exact: true }).click();
      await p.waitForTimeout(200);
      if (!(await p.locator('svg.wheel').count())) throw new Error('no wheel rendered');
    },
  },
  {
    path: '/feelings/outside-in', name: 'words ticked + tray',
    open: async (p) => {
      const b = p.locator(".check-item input[type='checkbox']");
      if ((await b.count()) < 3) throw new Error('fewer than 3 words');
      for (let i = 0; i < 3; i++) await b.nth(i).check();
      await p.waitForTimeout(120);
      if (!(await p.locator('.tray').count())) throw new Error('no tray');
    },
  },
  {
    path: '/feelings/outside-in', name: 'clusters',
    open: async (p) => {
      const b = p.locator(".check-item input[type='checkbox']");
      for (let i = 0; i < 3; i++) await b.nth(i).check();
      await p.locator('.tray .primary-btn').click();
      await p.waitForTimeout(200);
      if (!(await p.locator('.cluster').count())) throw new Error('no clusters');
    },
  },
  {
    path: '/io', name: 'signal marked',
    open: async (p) => {
      await p.locator('.signal .seg-btn').first().click();
      await p.waitForTimeout(200);
    },
  },
];
const SCENARIOS = [
  ...ROUTES.map((r) => ({ ...r, label: r.name })),
  ...STATES.map((s) => ({ ...s, label: `${s.name} (${s.path})` })),
];

// Layout scenarios. A reader who enlarges text is, in layout terms, on a much
// smaller screen (Doctrine §4), so the enlarged case runs at the narrow width.
const LAYOUTS = [
  { name: '320px', width: 320, settings: {} },
  { name: '320px @ 140% text', width: 320, settings: { textScale: 1.4 } },
  { name: '320px simple mode', width: 320, settings: { simpleMode: true } },
  { name: '320px low-stim', width: 320, settings: { density: 'low-stim' } },
  { name: '768px', width: 768, settings: {} },
];

// ND_AUDIT_QUICK=1 trims the palette matrix to the default family only. For
// local iteration and for fail-testing the guards — never for a gate run, and
// the summary line says which mode produced it so a quick pass cannot be
// mistaken for full coverage.
const QUICK = process.env.ND_AUDIT_QUICK === '1';

/* ------------------------------------------------------------------ */
/* The in-page measurements                                            */
/* ------------------------------------------------------------------ */
const MEASURE = () => {
  const out = { targets: [], exempt: [], tiny: [], landmarks: [], spacing: [], hit: [],
    edges: [], ghostStops: [], exemptSpacing: [] };
  const MIN = 44;
  const RAIL = 3.4, FILL = 1.5;

  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const parse = (s) => {
    const n = (String(s).match(/[\d.]+/g) || []).map(Number);
    if (n.length < 3) return null;
    return { rgb: n.slice(0, 3), a: n.length > 3 ? n[3] : 1 };
  };
  const over = (fg, bg) => fg.rgb.map((v, i) => v * fg.a + bg[i] * (1 - fg.a));

  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'
      && cs.opacity !== '0';
  };
  // The sr-only clip pattern: present for screen readers, not a visual target.
  const srOnly = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width > 4 || r.height > 4) return false;
    return el.classList.contains('sr-only') || getComputedStyle(el).clipPath.includes('inset(50%)');
  };
  const inSticky = (el) => {
    let n = el;
    while (n && n.nodeType === 1) {
      const pos = getComputedStyle(n).position;
      if (pos === 'sticky' || pos === 'fixed') return true;
      n = n.parentElement;
    }
    return false;
  };
  const name = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className
      ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
    const txt = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 28);
    return `${el.tagName.toLowerCase()}${id}${cls}${txt ? ` "${txt}"` : ''}`;
  };
  const opaqueBehind = (el) => {
    let n = el.parentElement;
    while (n) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a >= 1) return c.rgb;
      n = n.parentElement;
    }
    const b = parse(getComputedStyle(document.body).backgroundColor);
    return b && b.a >= 1 ? b.rgb : null;
  };

  const interactive = [...document.querySelectorAll(
    'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role="button"]')]
    .filter(vis);

  // ---- an invisible thing you can still Tab to --------------------------
  // Not a size problem — a duplicate-tab-stop problem. The visible control
  // beside it is the real target; this one is a stop with nothing to see.
  for (const el of interactive) {
    if (!srOnly(el)) continue;
    if (el.tabIndex >= 0 && !el.closest('label')) out.ghostStops.push({ el: name(el) });
  }

  // ---- target size, with the WCAG 2.2 SC 2.5.8 inline exemption -------------
  // A target inline in a sentence is exempt, because forcing 44px mid-paragraph
  // breaks the text flow and makes the page worse. The exemption is APPLIED AND
  // NAMED — never silent (Doctrine §4).
  for (const el of interactive) {
    if (srOnly(el)) continue; // handled above; it is not a visual target
    const r = el.getBoundingClientRect();
    const wrapper = el.closest('label');
    const box = wrapper && el.tagName === 'INPUT' ? wrapper.getBoundingClientRect() : r;
    if (box.width >= MIN && box.height >= MIN) continue;

    const cs = getComputedStyle(el);
    const parent = el.parentElement;
    const inlineLevel = cs.display.startsWith('inline');
    const around = parent
      ? (parent.textContent || '').replace((el.textContent || ''), '').trim().length : 0;
    if (inlineLevel && around > 0) {
      out.exempt.push({ el: name(el), w: Math.round(box.width), h: Math.round(box.height),
        why: 'inline in a sentence (WCAG 2.2 SC 2.5.8)' });
      continue;
    }
    out.targets.push({ el: name(el), w: Math.round(box.width), h: Math.round(box.height) });
  }

  // ---- effective hit area --------------------------------------------------
  // Measuring the box is not measuring the target (PALETTES.md §7). Occlusion by
  // a STICKY bar is excluded here: that is scroll position, not a defect. What a
  // sticky bar can genuinely do — permanently bury the last row of content —
  // is checked separately, after scrolling to the very end.
  for (const el of interactive) {
    if (srOnly(el)) continue;
    const wrapper = el.closest('label');
    const target = wrapper && el.tagName === 'INPUT' ? wrapper : el;
    const r = target.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) continue;
    const hit = document.elementFromPoint(cx, cy);
    if (!hit) continue;
    if (target.contains(hit) || hit.contains(target)) continue;
    if (inSticky(hit) && !inSticky(target)) continue; // a sticky bar passing over
    out.hit.push({ el: name(target), covered_by: name(hit) });
  }

  // ---- spacing: tremor overshoots, so neighbours need clear air -------------
  // Only genuine NEIGHBOURS: same stacking flow (neither sticky/fixed), real
  // rectangles (an SVG pie wedge's bounding box overlaps its neighbours by
  // construction and says nothing about where the shape is), and touching along
  // an edge they actually share.
  const boxes = interactive
    .filter((el) => !srOnly(el) && !(el.closest('label') && el.tagName === 'INPUT'))
    .filter((el) => !(el instanceof SVGElement))
    .filter((el) => !inSticky(el))
    .map((el) => ({ el, r: el.getBoundingClientRect() }));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const gapX = Math.max(a.r.left - b.r.right, b.r.left - a.r.right);
      const gapY = Math.max(a.r.top - b.r.bottom, b.r.top - a.r.bottom);
      const sideBySide = gapY < 0 && gapX >= 0 && gapX < 1;
      const stacked = gapX < 0 && gapY >= 0 && gapY < 1;
      if (!(sideBySide || stacked)) continue;
      // A SEGMENTED CONTROL abuts on purpose — separating the halves of
      // List/Wheel would stop it reading as one control. Doctrine §4's spacing
      // rule is about overshoot landing somewhere costly, and neither half is
      // destructive or hard to undo. Exempt, and NAMED rather than silent.
      const seg = a.el.closest('.view-toggle') && a.el.closest('.view-toggle') === b.el.closest('.view-toggle');
      if (seg) { out.exemptSpacing.push({ a: name(a.el), b: name(b.el),
        why: 'two halves of one segmented control; neither is destructive' }); continue; }
      out.spacing.push({ a: name(a.el), b: name(b.el) });
    }
  }

  // ---- every visible edge earns its keep -----------------------------------
  // The real contract, checked WITHOUT asking which token drew the border —
  // in high contrast the rail and the hairline are the same colour, so
  // identifying a token by its resolved value cannot tell them apart.
  //   A border at or above the rail floor is a rail: fine.
  //   A border below it is decorative, and is only allowed if the element's own
  //   fill already separates it from its backdrop (>= 1.5:1).
  //   A weak border on something with no fill of its own has nothing to fall
  //   back on, and is the sole cue: fail.
  for (const el of document.querySelectorAll('*')) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    const w = parseFloat(cs.borderTopWidth) || 0;
    if (w < 1) continue;
    const border = parse(cs.borderTopColor);
    if (!border || border.a === 0) continue;
    const behind = opaqueBehind(el);
    if (!behind) continue;
    const own = parse(cs.backgroundColor);
    const fill = own && own.a >= 1 ? own.rgb : null;
    // The border sits between the element's own fill and what is behind it;
    // the weaker of the two readings is the one that matters.
    const against = fill ? [fill, behind] : [behind];
    const edge = Math.min(...against.map((bg) => cr(over(border, bg), bg)));
    if (edge >= RAIL) continue;
    const sep = fill ? cr(fill, behind) : 1;
    if (sep >= FILL) continue;
    out.edges.push({ el: name(el).slice(0, 60), edge: Math.round(edge * 100) / 100,
      sep: Math.round(sep * 100) / 100 });
  }

  // ---- text below 11px -----------------------------------------------------
  for (const el of document.querySelectorAll('*')) {
    if (!el.childNodes.length) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText || !vis(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (px < 11) out.tiny.push({ el: name(el), px: Math.round(px * 10) / 10 });
  }

  // ---- landmarks -----------------------------------------------------------
  const mains = document.querySelectorAll('main, [role="main"]');
  if (mains.length !== 1) out.landmarks.push(`expected exactly one main landmark, found ${mains.length}`);
  if (!document.querySelector('header, [role="banner"]')) out.landmarks.push('no banner/header landmark');
  if (!document.querySelector('footer, [role="contentinfo"]')) out.landmarks.push('no contentinfo/footer landmark');
  if (!document.documentElement.getAttribute('lang')) out.landmarks.push('<html> has no lang');

  return out;
};

// After scrolling to the very end, is anything still buried under a sticky bar?
// This is the question the per-element occlusion check deliberately does not ask,
// and the only version of it that describes a real dead control.
const BURIED = () => {
  const out = [];
  const sticky = [...document.querySelectorAll('*')]
    .filter((el) => ['sticky', 'fixed'].includes(getComputedStyle(el).position))
    .filter((el) => el.getBoundingClientRect().height > 0);
  if (!sticky.length) return out;
  for (const el of document.querySelectorAll('a[href], button, input, summary, [role="button"]')) {
    if (sticky.some((s) => s.contains(el))) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cy < 0 || cy > innerHeight) continue;
    const hit = document.elementFromPoint(cx, cy);
    if (hit && sticky.some((s) => s.contains(hit))) {
      out.push((el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30));
    }
  }
  return out;
};

/* ------------------------------------------------------------------ */
/* Run                                                                 */
/* ------------------------------------------------------------------ */
if (QUICK) { LAYOUTS.splice(1); FAMILY_LIST.splice(1); }

const browser = await chromium.launch(resolveChrome() ? { executablePath: resolveChrome() } : {});
const failures = [];
const exemptions = [];
let checks = 0;

async function openPage(ctxOpts, settings, path, open) {
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  await page.addInitScript(([k, v]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    [SETTINGS_KEY, settings]);
  await page.goto(`${origin}/#${path}`, { waitUntil: 'load' });
  await page.waitForSelector('[data-focus], main', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(180);
  if (open) await open(page);
  return { context, page };
}

try {
  /* ---------------- GEOMETRY ---------------- */
  for (const layout of LAYOUTS) {
    for (const sc of SCENARIOS) {
      const settings = {
        theme: 'light', palette: 'instrument', contrast: 'normal',
        // Motion off: a transition still settling would show up as a pixel
        // difference and be read as a focus indicator that is not there.
        reducedMotion: true,
        ...(sc.logging ? { loggingEnabled: true } : {}), ...layout.settings,
      };
      const where = `${sc.label} · ${layout.name}`;
      let handle;
      try {
        handle = await openPage({ viewport: { width: layout.width, height: 800 } },
          settings, sc.path, sc.open);
      } catch (e) {
        failures.push({ where, what: `state unreachable: ${e.message}` });
        continue;
      }
      const { context, page } = handle;
      const m = await page.evaluate(MEASURE);
      checks++;

      for (const t of m.targets) failures.push({ where, what: `target ${t.w}x${t.h}px is under 44px — ${t.el}` });
      for (const h of m.hit) failures.push({ where, what: `its own centre does not hit it: ${h.el} is covered by ${h.covered_by}` });
      for (const sp of m.spacing) failures.push({ where, what: `two targets touch with no gap between them — ${sp.a} / ${sp.b}` });
      for (const t of m.tiny) failures.push({ where, what: `text at ${t.px}px is under 11px — ${t.el}` });
      for (const l of m.landmarks) failures.push({ where, what: l });
      for (const g of m.ghostStops) failures.push({ where, what: `an invisible element is still a Tab stop — ${g.el}` });
      for (const e of m.edges) {
        failures.push({ where, what: `an edge at ${e.edge}:1 is below the rail floor (3.4) and its element's fill separates by only ${e.sep}:1 — ${e.el}` });
      }
      for (const e of m.exempt) exemptions.push({ where, ...e });
      for (const e of m.exemptSpacing) {
        exemptions.push({ where, el: `${e.a} / ${e.b}`, w: '-', h: '-', why: e.why });
      }

      // ---- anything permanently buried under the sticky tray --------------
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(120);
      for (const b of await page.evaluate(BURIED)) {
        failures.push({ where, what: `still under the sticky bar after scrolling to the very end — "${b}"` });
      }
      await page.evaluate(() => window.scrollTo(0, 0));

      // ---- keyboard focus, driven by a REAL Tab, measured in PIXELS --------
      // ":focus-visible never matches a scripted .focus()" (PALETTES.md §7), so
      // the harness presses a real key. And the indicator is measured by
      // screenshotting the control before and after focus rather than by reading
      // `outline`: this app draws some of its rings as an SVG stroke on a CHILD
      // element, which an outline-only check reports as "no focus ring" — a
      // confident wrong answer about a ring that is plainly there.
      // Five representative tab stops per view. For each one: press Tab that
      // many times from a clean start, photograph the control focused, blur it,
      // photograph it again, and compare. Any pixel difference means SOMETHING
      // was drawn; none means there is no indicator at all.
      for (let n = 1; n <= 5; n++) {
        await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
        for (let k = 0; k < n; k++) await page.keyboard.press('Tab');
        const who = await page.evaluate(() => {
          const a = document.activeElement;
          if (!a || a === document.body) return null;
          const r = a.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) return null;
          return a.tagName.toLowerCase()
            + (typeof a.className === 'string' && a.className ? `.${a.className.trim().split(/\s+/)[0]}` : '');
        });
        if (!who) continue;
        // Compare the WHOLE VIEWPORT rather than a clipped box. Two coordinate
        // systems meet here — getBoundingClientRect is viewport-relative while
        // Playwright's screenshot clip is page-relative — and getting that wrong
        // photographs a region the control is not in, which reads as "no focus
        // ring" on rings that are plainly there. The viewport needs no mapping,
        // and it also catches an indicator drawn somewhere other than the
        // control's own box (this app strokes a child <path> for the wheel).
        const focused = await page.screenshot();
        await page.evaluate(() => document.activeElement?.blur());
        await page.waitForTimeout(80);
        const blurred = await page.screenshot();
        if (focused.length === blurred.length && focused.equals(blurred)) {
          failures.push({ where, what: `nothing changes on screen when a real Tab focuses ${who}` });
        }
      }
      await context.close();
    }
  }

  /* ---------------- COLOUR ---------------- */
  // The edge contract above is palette-dependent, so it runs again across every
  // family x mode x contrast, on the views that carry the most chrome.
  const PALETTE_SCENARIOS = [
    { path: '/feelings', label: 'Feelings home' },
    { path: '/io', label: 'Body check-in', },
    { path: '/feelings/outside-in', label: 'Outside-in grid' },
    { path: '/settings', label: 'Settings', logging: true },
    { path: '/feelings', label: 'wheel view', open: STATES.find((s) => s.name === 'wheel view').open },
  ];
  for (const f of FAMILY_LIST) {
    for (const mode of MODES) {
      for (const contrast of CONTRASTS) {
        const label = resolvePaletteName({ theme: mode, palette: f.id, contrast }, mode === 'dark');
        for (const sc of PALETTE_SCENARIOS) {
          const where = `${label} · ${sc.label}`;
          let handle;
          try {
            handle = await openPage({ viewport: { width: 480, height: 900 } },
              { theme: mode, palette: f.id, contrast, loggingEnabled: true }, sc.path, sc.open);
          } catch (e) {
            failures.push({ where, what: `state unreachable: ${e.message}` });
            continue;
          }
          const { context, page } = handle;
          checks++;
          const m = await page.evaluate(MEASURE);
          for (const e of m.edges) {
            failures.push({ where, what: `an edge at ${e.edge}:1 is below the rail floor (3.4) and its element's fill separates by only ${e.sep}:1 — ${e.el}` });
          }

          // Wheel labels: the halo is what the glyph actually sits on, so the
          // pair that must clear the text floor is --ink on --surface.
          if (sc.label === 'wheel view') {
            const r = await page.evaluate(() => {
              const svg = document.querySelector('svg.wheel');
              if (!svg) return null;
              const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
              const L = ([r2, g, b]) => 0.2126 * lin(r2) + 0.7152 * lin(g) + 0.0722 * lin(b);
              const cr2 = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
              const probe = document.createElement('span');
              document.body.appendChild(probe);
              const val = (t) => { probe.style.color = ''; probe.style.color = `var(${t})`;
                return (getComputedStyle(probe).color.match(/[\d.]+/g) || []).slice(0, 3).map(Number); };
              const labels = [...svg.querySelectorAll('text.wheel-label')];
              const fill = labels.length ? (getComputedStyle(labels[0]).fill.match(/[\d.]+/g) || []).slice(0, 3).map(Number) : null;
              const stroke = labels.length ? (getComputedStyle(labels[0]).stroke.match(/[\d.]+/g) || []).slice(0, 3).map(Number) : null;
              const width = labels.length ? parseFloat(getComputedStyle(labels[0]).strokeWidth) : 0;
              probe.remove();
              if (!labels.length || !fill || !stroke) return { labels: labels.length };
              return { labels: labels.length, ratio: Math.round(cr2(fill, stroke) * 100) / 100, width,
                ink: val('--ink'), surface: val('--surface') };
            });
            if (!r || !r.labels) failures.push({ where, what: 'the wheel rendered no labels' });
            else if (r.ratio < 4.6) failures.push({ where, what: `a wheel label reads ${r.ratio}:1 against its own halo (floor 4.6)` });
            else if (!(r.width >= 3)) failures.push({ where, what: `the wheel label halo is only ${r.width}px wide — too thin to be the glyph's background` });
          }
          await context.close();
        }
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}

/* ---------------- Report ---------------- */
// Exemptions are PRINTED, never silent (Doctrine §4).
if (exemptions.length) {
  const uniq = new Map();
  for (const e of exemptions) if (!uniq.has(e.el)) uniq.set(e.el, e);
  console.log(`\n  Target-size exemptions applied (${uniq.size} distinct element(s)), each named:`);
  for (const e of uniq.values()) console.log(`    · ${e.el} — ${e.w}x${e.h}px — ${e.why}`);
}

console.log('');
if (failures.length) {
  const uniq = new Map();
  for (const f of failures) {
    const k = f.what;
    if (!uniq.has(k)) uniq.set(k, { ...f, count: 0, wheres: new Set() });
    uniq.get(k).count++;
    uniq.get(k).wheres.add(f.where);
  }
  console.error(`  Findings (${uniq.size} distinct, ${failures.length} occurrence(s)):`);
  for (const f of uniq.values()) {
    console.error(`    ✗ ${f.what}`);
    console.error(`        in ${[...f.wheres].slice(0, 3).join(' | ')}${f.wheres.size > 3 ? ` (+${f.wheres.size - 3} more)` : ''}`);
  }
  console.error(`\nFAIL — ${uniq.size} distinct issue(s) across ${checks} checks.`);
  process.exit(1);
}
console.log(`${QUICK ? '[QUICK MODE — partial matrix, NOT a gate run] ' : ''}`
  + `PASS — target size, hit area, spacing, tiny text, landmarks, keyboard focus,`
  + ` hairline separation and wheel legibility clean across ${checks} checks.`);
