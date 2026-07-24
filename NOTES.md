# NOTES.md — ND Toolbox (source of truth)

Read this first, every session (Doctrine §12). This is the repo's running memory:
thesis, settled decisions, project facts, and the roadmap. `CLAUDE.md` holds
repo-specific behavior and points at the Doctrine; this file holds *state*.

## Thesis
A calm, **local-first PWA suite** of neurodivergent "internal-state" tools. Help
a person name what's going on inside — quickly, quietly, on their own device.
Live at **nd-toolbox.pages.dev**. Primary device: **iPad Safari**.

**What it is NOT** (sensitive domain — Doctrine §9, `CLAUDE.md`): not diagnostic,
clinical, or medical; not a mood tracker. Identifying the state is the point;
logging is optional and OFF by default. Emotional data never leaves the device —
no account, no server, no analytics, no third-party runtime.

## Modules (shipped)
- **Feelings** (`/feelings`) — Willcox-lineage feelings wheel. Inside-out
  drill-down, unified landing/node view, typeahead search, and the outside-in
  multi-select ("pick the words that fit → trace inward"), plus optional wheel
  view. Taxonomy is **data, not code** — single source is
  `scripts/build-dataset.mjs`, built to `src/modules/feelings/data/wheel.json`.
- **Interoception** (`/io`) — body check-in. Scan a set of body signals, mark
  where each is, see what the body might be asking for. Same shell, same ethos.

## Architecture (settled)
- **Vanilla JS + Vite**, PWA via `vite-plugin-pwa` (build-time Workbox precache;
  no third-party runtime). `npm run dev|build|preview`.
- **Shell seam** (`src/shell`) owns persistent chrome (masthead, About,
  Settings), the hash router, the settings service, and the immutable backup
  format. Modules `register()` into a `ModuleRegistry` and render into one shared
  content root — a second module slots in with zero changes to the first (proven
  by Interoception).
- **Module contract:** `{ id, title, tagline, basePath, mark/icon, mount(ctx),
  serialize?(), deserialize?() }`. Store is namespaced per module; the backup
  envelope holds per-module slices.
- **Storage:** settings in localStorage (shell-global); module logs in IndexedDB
  via `idb-keyval`. On-device only.
- **Backup envelope** (`nd-toolbox-backup`, schemaVersion 1): immutable,
  timestamped filename, never overwritten; **import = seed a fresh start, not
  merge**. App updates never touch user data.

## Accessibility (hard gate — Doctrine §4)
Two computed gates, both in `.github/workflows/a11y.yml` (every push + PR), both
runnable together with `npm run a11y`:
- **Static contrast** — `scripts/check-contrast.mjs` (`npm run a11y:contrast`),
  also run first inside `npm run build`. 66 fg/bg pairs across 6 themes; exits
  non-zero on any failure; drift guard for new theme tokens. Tightest margin:
  light-theme accent at 4.80:1.
- **Runtime DOM audit** — `scripts/audit-a11y.mjs` (`npm run a11y:audit`).
  axe-core (WCAG 2.1 A/AA) over the built app on 10 routes × 4 themes = 40 checks,
  headless Chromium via `playwright-core` (dev-only; not shipped). Fails on any
  serious/critical violation. Also runs custom assertions axe can't judge —
  focus-lands-on-heading after navigation, aria-live region present, no
  horizontal overflow at 320px (WCAG 1.4.10 reflow).
- Findings, non-hue encodings, and the "needs Noah's hands" items live in
  `ACCESSIBILITY.md` (the append-only register).

## Branches & releases (Doctrine §7)
- `staging` and `main` only. Product changes land on `staging` for Noah's
  on-device pass, then merge to `main` on his explicit "promote". `main` deploys
  to production; `staging` to a preview URL. Docs-only + tooling changes may skip
  the staging gate.
- Numbering `version.capability.iteration`; changelog top entry moves with it (the
  SW cache is auto-revisioned by Workbox — no manual stamp). Current app version:
  **0.3.0**.
- Note: the web-task harness keeps designating a `claude/*` branch. Per Doctrine
  §11 the standing policy is staging/main; when a session is pinned to a `claude/*`
  branch by its task config, treat what lands there as a **staging candidate
  awaiting Noah's on-device pass** — it is never production until Noah promotes it.

## Project facts / decisions log
- **2026-07 — Licensing:** relicensed MIT → PolyForm Noncommercial 1.0.0. MIT
  copies already released stay MIT for those copies.
- **2026-07 — Suite shape:** shell + registry landed; Interoception added as the
  second module (v0.2.0), validating the seam.
- **2026-07 — Contrast gate + registers:** added the computed contrast CI gate,
  `ACCESSIBILITY.md`, and this `NOTES.md`. Tooling/docs — skips the staging gate.
- **2026-07 — Runtime a11y audit:** added the axe-core runtime audit + CI job and
  `playwright-core`/`axe-core` dev deps. It caught one real defect on first run —
  the unlabeled Import-backup file input in Settings — fixed the same commit
  (`aria-label`). The lone source change is invisible to sighted users and fully
  machine-verified; the rest is tooling/docs.
- **2026-07 — v0.3.0 shipped (CAPABILITY), Tier-1 findability:** promoted to
  production. (1) Typo-tolerant search — bounded Levenshtein fallback tier in
  `loader.js` `search()` (fires only when exact/prefix/substring miss; 3+ chars,
  cap 1–2, closest-first). (2) Alias coverage — every ring-2 word + 15 leaves had
  none; added a curated label-keyed `ALIASES` map merged at flatten time in
  `build-dataset.mjs`; **dataset bumped to v2**; all 126 nodes now have aliases.
  (3) Session recent-words — in-memory `recent` array in feelings `index.js`,
  surfaced as chips on the feelings home, never persisted (cleared on reload).
  Verified end-to-end in headless Chromium incl. a gibberish control and a
  reload-clears-recents control. Idea menu lives in the plan file from that session.
- **2026-07 — v0.4.0 shipped (CAPABILITY), Tier-2 depth + bridge:** promoted to
  production. Bundled: (1) **Body→Feelings bridge** (Tier 3) — optional path button
  after a check-in → `/feelings`, shown only once a signal is marked, makes NO
  body→emotion claim (interoception `index.js` `summarize()`). (2) **Leaf guidance**
  — all 84 landing words now carry a "points to · one option" panel via a
  label-keyed `LEAF_GUIDANCE` map merged at flatten time in `build-dataset.mjs`,
  with a build-time coverage guard (every leaf must have it, no dangling keys);
  **dataset → v3**. (3) **Body recognition lines** — `feels` on each need-state in
  `signals.json` (→ v2), rendered under each need. (4) Copy: dropped "take it or
  leave it" (read as dismissive) → "There if it helps." (5) **Outside-in fix** — the
  cluster summary category is now a button opening the core's page (was dead plain
  text). Voice for all guidance: non-clinical, non-moralizing, optional; special
  care on Ashamed/Hopeless/Numb/Empty. Verified in headless Chromium.

## Roadmap / open loops
Idea menu (from the "increasingly useful" session) — Tiers 1 & 2 shipped, plus the
Tier-3 Body→Feelings bridge. Remaining:
- **Tier 3 — "Help me say it":** turn a named feeling into a plain, editable
  sentence you could show or read aloud. Most distinctive; needs Noah's taste.
- **Tier 4 — lower the barrier:** calm skippable first-run; on-device read-aloud
  (needs device verification); quiet non-nagging export-health note.
- **Screen-reader passes:** VoiceOver (iPad/iPhone) + NVDA — needs Noah's hardware.
  The computed gates (contrast + axe + custom focus/live-region/reflow) are all
  automated; this is the main remaining a11y item the runner can't cover.
- **Repo metadata** (Doctrine §10, manual): description / website / topics /
  social-preview are GitHub-UI steps the session token cannot set. When touched,
  list exact values and have Noah confirm each.
