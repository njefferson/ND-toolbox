# ACCESSIBILITY.md — ND Toolbox

The append-only accessibility register for this repo (Doctrine §4, §12). Accessibility
is a **hard gate** here, not polish: the audience includes people who need
low-stimulation layout, reduced motion, high contrast, text scaling, and full
keyboard / screen-reader support.

**Rules for this file (Doctrine §4):**
- Append only. Rows are never silently deleted or rewritten; a fixed finding keeps
  its original release number and gains a "fixed in" note.
- Every new or changed visual encoding STATES its non-hue channel before it ships.
- Contrast is **computed, never eyeballed**. New foreground/background pairs are
  added to the gate in the SAME commit that introduces them.
- Separate what was VERIFIED from what still NEEDS NOAH'S HANDS (Doctrine §5).

---

## One source of colour

`src/styles/tokens.mjs` is the **only** place a palette value is written. Before
0.5.0 the same values lived in six places — `theme.css`, this gate's hand-typed
mirror, the role spec, the `theme-color` meta tag, the PWA manifest and the icon
generator — and three had already drifted. `src/styles/theme.css` and
`palettes/nd-toolbox.json` are now **generated** (`npm run tokens`), and
`npm run tokens:check` fails the build if either has fallen behind.

## The contrast gate (computed)

`scripts/check-contrast.mjs` imports the tokens directly (no mirror) and checks
every meaning-bearing foreground/background pair against the **family floors**
from the hub's [PALETTES.md](https://github.com/njefferson/noahjefferson/blob/main/PALETTES.md)
§2 — **text 4.6:1** (AA + headroom, because a value specced *at* 4.5 drifts under
it), **rail 3.4:1** (1.4.11 is 3.0; a 1px edge renders ~0.15 below its arithmetic),
non-text 3.0:1. It **exits non-zero on any failure**, blocking both the build and
CI (`.github/workflows/a11y.yml`, every push and PR).

Run it directly: `npm run a11y:contrast`

It covers **16 palettes** — four families (Instrument, Paper, Calm monochrome,
Soft) × light/dark × normal/high-contrast — across 21 pairs each (**336 checks**):
body/muted/link text on the page, card, hover and checked fills; the inverse
button label (`--bg` on `--accent`); the focus ring; and **the rail** (`--line`)
against every fill it edges. Three **drift guards** fail the build rather than
warn: a colour token nothing checks, an ungated-with-a-reason entry for a token
that no longer exists, and a palette declaring a different token set from its
siblings. A malformed or missing token is **named**, not thrown as a stack trace.

## The palette-spec verifier (computed)

`scripts/verify-palette-spec.mjs` (`npm run a11y:palette`) proves that
`palettes/nd-toolbox.json` — the role spec the hub's `palette-check.mjs` grades —
describes what **Chromium actually resolves**, not what the CSS appears to say. It
boots the built app in all 16 palettes across **32 settings routes** (including
`data-theme="auto"` under both system colour schemes, the default and previously
untested path), paints each token onto a probe and reads the value back
**numerically** (never string-comparing colours), and cross-checks the page colour
as a **real screenshot pixel**. A palette the spec declares but the app cannot
reach, or a theme the app can reach that the spec never declares, fails.

## The runtime audit (computed)

`scripts/audit-a11y.mjs` (`npm run a11y:audit`) proves the rendered DOM, which the
contrast gate can't see: roles, accessible names, labels, live regions, heading
order, duplicate ids, reflow. It serves the built app, drives the pre-installed
headless Chromium (via `playwright-core`, which carries no browser of its own),
injects **axe-core**, and runs the WCAG 2.1 A/AA rule set on **every key route in
every palette, resting AND expanded** — 10 routes + 7 expanded states × 16
palettes = **272 checks** at a **320px viewport** (WCAG 1.4.10 reflow width). The
expanded states matter: most of this app's controls only exist once something is
open, typed into or ticked, and a resting-state-only sweep reports a clean bill of
health it has not earned. A state that can no longer be reached **fails** rather
than being silently skipped. It **fails the build/CI on any serious or critical
violation**; moderate/minor items print as advisories. Runs as the `audit` job in
`.github/workflows/a11y.yml` on every push and PR.

Alongside axe, each check runs **custom assertions axe can't judge** — the app's
own accessibility promises: focus lands on the new view's `[data-focus]` heading
after navigation (the drill-down is the core interaction), an `aria-live` status
region is present to announce it, and the layout never overflows horizontally at
320px. These fail the gate the same as a serious axe violation.

## The non-axe UI audit (computed)

`scripts/audit-ui.mjs` (`npm run a11y:ui`) measures what axe says nothing about,
on the rendered page, across resting views and expanded states in five layout
scenarios (320px, 320px at 140% text, simple mode, low-stimulation, 768px) and —
for the colour-dependent parts — all 16 palettes:

- **Target size ≥44px**, with the WCAG 2.2 SC 2.5.8 inline-in-a-sentence
  exemption **applied and NAMED**, never silent.
- **Effective hit area** — hit-testing the centre of each target returns the
  target, not something on top of it.
- **Target spacing** — tremor overshoots (Doctrine §4), so neighbours need clear
  air. Deliberately abutting segmented controls are exempt **and named**.
- **Anything permanently buried** under the sticky tray after scrolling to the
  very end.
- **Sub-11px text**, **landmarks**, and `<html lang>`.
- **Keyboard focus driven by a real Tab** (`:focus-visible` never matches a
  scripted `.focus()`), measured as a **screenshot difference** so it does not
  care *how* the ring is drawn — this app strokes a child `<path>` for the wheel.
- **Every visible edge earns its keep**: a border below the 3.4:1 rail floor is
  only allowed if the element's own fill already separates it from its backdrop
  by ≥1.5:1. Checked without asking which token drew it — in high contrast the
  rail and the hairline are the same colour, so identifying a token by its
  resolved value cannot tell them apart.

Together the four gates run with `npm run a11y`.

### Non-hue encodings (meaning must survive grayscale — Doctrine §4)
The six `--core-*` hues are **decorative**. Meaning is always carried by a second
channel, so a grayscale render loses nothing:
- Core feelings — carried by **label + glyph** (and, in monochrome, hues collapse
  to a single grey by design; shape + label carry all).
- Cluster proportions (outside-in) — carried by an **explicit count** ("3 of 5")
  alongside the bar, and by the bar's **length**, never its hue.
- Card identity — carried by the **word/label and its position**, with the core
  hue only a decorative left border.
- Active/selected controls — carried by **`aria-pressed` / `:checked` state, a
  border-width change, and text weight**, not hue alone. The checked fill is now
  its own token (`--surface-3`), distinct from hover (`--surface-2`), so the two
  states no longer look identical — but the `:checked` state remains the carrier.
- Palette choice — the picker labels every family by **name plus a plain
  description**. A row of swatches would be colour as the sole carrier, which is
  the exact thing Doctrine §4 forbids.

**Measured CVD note (recorded so nobody rediscovers it):** under deuteranopia the
`--core-sad` and `--core-scared` hues separate by only **ΔE 2.4** (protan 5.1;
tritan's tightest pair is peaceful–sad at 11.5). That is far below the ΔE 10
demerit line. It is not a failure — hue never carries meaning here — but those two
must **never** be told apart by colour. They are distinguished by label and by
distinct glyphs (▽ Sad, ◇ Scared), and in the Calm monochrome family all six
collapse to one grey by design.

---

## Register

Format: `[release] — area — finding — status`. Append new rows at the top.

- **[0.5.0] — Targets — the 0.2.0 row below claimed "targets ≥44px (`--tap`)",
  VERIFIED by code review. It was not true, and measurement is how that surfaced.
  — FIXED in 0.5.0.** A real measurement of every interactive element found the
  masthead Home button at **32×32**, breadcrumbs at **32px** tall, the List/Wheel
  toggle at **36px**, nearby-word chips at **39px**, the body check-in's twenty
  segmented buttons at **40px**, and the skip link at **40px** — none of which
  meet the 44px the register said they met. All now take `var(--tap)`. The old row
  keeps its release number and its wrong claim, per the append-only rule; this is
  the correction. *The lesson is the status word: "VERIFIED (code review)" on a
  number is a guess wearing a gate's clothes.*
- **[0.5.0] — Keyboard focus, outside-in — at 140% text the first Tab landed on a
  checkbox whose focus ring was drawn ENTIRELY behind the sticky tray: present,
  correct, and invisible. — FIXED in 0.5.0** with `scroll-padding-bottom` on the
  scrollport. `scroll-margin` on the elements was tried first and does nothing
  here: it only changes where the browser scrolls to once it has decided to
  scroll, and the browser had decided the control was already visible — it was,
  just underneath the tray. Found by the new pixel-diff focus check; verified
  fixed at 140% text and in low-stimulation layout.
- **[0.5.0] — The rail — `--line` is the 1px border on every card, chip, input,
  segmented button, radio and checkbox, and with page→card fill separation of only
  ~1.13:1 it was the only thing telling a control from the page. It shipped at
  **1.16–1.56:1** against a 3:1 requirement (WCAG 1.4.11), through two prior
  accessibility audits. — FIXED in 0.5.0.** Root cause: `--line` was **not in the
  contrast gate's pair set at all**. It is now, at the 3.4:1 family floor, and the
  new pairs were made to fail on the old values before being trusted.
- **[0.5.0] — Fill separation — page→card separation was 1.00–1.15:1 across all
  themes, so a card did not read as a plane by its fill and depended entirely on
  its border. — FIXED in 0.5.0** by adopting the four verified palette families;
  it is now **≥1.50:1** in all eight normal-contrast palettes. (The eight
  high-contrast palettes are 1.00:1 by design — white cards on a white page,
  separated by a pure-black rail at 15–21:1.)
- **[0.5.0] — Radial wheel labels — supersedes the 0.2.0 row below, which recorded
  them as "VERIFIED (design), NOT auto-gated" because a text-stroke halo "makes
  the automated ratio misleading". Measured, the labels were `#23262B` on the core
  hues at **2.64:1 at worst** (5 of 6 wedges below 4.5), with a hardcoded ink that
  did not theme and a translucent halo that resolved to no computable background.
  — FIXED in 0.5.0.** The halo is now **opaque and taken from `--surface`, with
  the ink from `--ink`**: `paint-order: stroke` paints it under the fill, so the
  pair is `--ink` on `--surface`, which the contrast gate already covers in every
  palette. Now auto-gated (`audit-ui.mjs` also asserts the halo is ≥3px wide, so a
  halo too thin to be a background fails). *A pair that is hard to compute is a
  reason to change the design until it is computable, not a reason to exempt it.*
- **[0.5.0] — Accent as link text — `#3E6E97` measured exactly **4.50:1** on the
  hover/selected surface. The old gate's 4.5 threshold called that a pass. — FIXED
  in 0.5.0**; the family floor is 4.6 precisely so a value specced *at* the line
  cannot drift under it.
- **[0.5.0] — Settings, Import backup — the `.sr-only` file input (given an
  `aria-label` in 0.2.0) was still a **Tab stop with nothing on screen**: a
  keyboard user landed on a control that appears not to exist, one stop before the
  visible "Import backup" button that does the same thing. — FIXED in 0.5.0** with
  `tabindex="-1"`. The visible button is the control.
- **[0.5.0] — Tremor spacing — the body check-in's "Start over" (throws away a
  check-in) sat flush against "What might my body need?" with no gap, so an
  overshoot landed on the destructive one. — FIXED in 0.5.0** with real space
  between them (Doctrine §4: a destructive control never sits next to a routine
  one). The List/Wheel segmented control also abuts, deliberately; that is
  **exempt and named** in the gate's output, not silently ignored.
- **[0.5.0] — Sticky tray — the tray's top edge is the only thing separating it
  from content scrolling underneath, which makes that edge load-bearing. It wore
  the decorative hairline and took the page's own fill (1:1 separation). — FIXED
  in 0.5.0**: raised fill plus a `--line` edge.
- **[0.5.0] — Settings groups — each `fieldset.set-group` had no fill of its own,
  so it sat directly on the page and its faint border was the only cue the group
  existed. — FIXED in 0.5.0** by giving it the card fill, so the fill carries the
  separation and the hairline is genuinely decoration.
- **[0.5.0] — Core cards — a `<button>` sizes to its content even as a grid child,
  so the six core cards rendered 103–152px wide inside uniform 160px cells: ragged,
  and the visible card smaller than the space reserved for it. — FIXED in 0.5.0**
  (`width: 100%`). Cosmetic rather than a target failure — the cards clear 44px in
  both directions either way.
- **[0.5.0] — Text scaling — the radial wheel had a fixed `max-width: 400px`, so
  it ignored the reader's text-size preference while the list view honoured it.
  — FIXED in 0.5.0** (`25rem`).
- **[0.5.0] — Browser chrome — the `theme-color` meta and the PWA manifest both
  shipped `#2E3440`, a colour that appears in **no theme in this app**, so the
  status bar was wrong in every mode. — FIXED in 0.5.0**: set from the resolved
  palette at boot and updated when the system flips light/dark.
- **[0.5.0] — Calm monochrome — was on the light/dark axis, so choosing it also
  meant choosing light; there was no dark monochrome. — FIXED in 0.5.0** by
  splitting mode from palette family. Existing settings migrate automatically
  (`theme: 'mono'` → `theme: 'auto'`, `palette: 'mono'`), including settings
  restored from an older backup.
- **[0.5.0] — Non-axe UI audit — target size (with the inline exemption named),
  effective hit area, spacing, buried-under-sticky-bar, sub-11px text, landmarks,
  keyboard focus by real Tab, and the edge contract — clean across 155 checks
  spanning 5 layout scenarios and 16 palettes. — VERIFIED (computed).**
- **[0.5.0] — Runtime audit — axe-core across 10 routes + 7 expanded states × 16
  palettes (272 checks) finds no serious/critical WCAG 2.1 A/AA violations.
  — VERIFIED (computed).**
- **[0.5.0] — Contrast gate — all 336 computed pairs clear the family floors
  across all 16 palettes. — VERIFIED (computed).** Tightest text margin is
  **4.73:1** (mono-dark, primary text on the checked fill); tightest rail is
  **3.56:1**. Independently re-graded by the hub's own `palette-check.mjs`, which
  reports all 16 palettes clearing every hard floor.
- **[0.5.0] — Screen readers — VoiceOver on iPad: IN PROGRESS (Noah, 2026-07-30),
  element by element against the staging build. NVDA: NOT TESTABLE — it is
  Windows-only and Noah has an iPad only. Recorded as UNTESTED rather than
  substituting VoiceOver on another platform and calling it covered (Doctrine §5:
  a gate that always passes reads as coverage).** No runner can verify either.

- **[0.2.0] — Custom checks — focus lands on the view heading after navigation, an
  aria-live region is present, and no route overflows horizontally at 320px, across
  all 40 route×theme checks. — VERIFIED (computed).** Added to the runtime audit as
  hard-failing assertions beyond axe.
- **[0.2.0] — Runtime audit — axe-core sweep of 10 routes × 4 themes (40 checks)
  finds no serious/critical WCAG 2.1 A/AA violations. — VERIFIED (computed).**
  This is now automated (`npm run a11y:audit`) and gated in CI.
- **[0.2.0] — Settings, Import backup — the hidden file input (`.sr-only`, still
  in the tab order) had no accessible name; axe flagged it critical in all four
  themes. — FIXED in 0.2.0** by adding `aria-label="Import a backup file"`. Caught
  by the new runtime audit on its first run — exactly the class of defect the
  static contrast gate cannot see.
- **[0.2.0] — Contrast gate — All 66 computed pairs meet WCAG AA across all six
  themes. — VERIFIED (computed).** Tightest margin is the light-theme accent used
  as link text and as the button fill: `#3E6E97` ↔ `#F5F1E8` = **4.80:1** (AA is
  4.5). It passes, but has little headroom — any future darkening of the light
  background or lightening of the accent must re-run the gate. Dark, mono, and all
  high-contrast variants have generous margins (7:1–21:1).
- **[0.2.0] — Radial wheel labels — segment labels are `#23262B` text with a
  white text-stroke halo (`paint-order: stroke`) over decorative core-hue
  segments. — VERIFIED (design), NOT auto-gated.** The halo makes the automated
  ratio misleading (it is not a flat fg/bg pair), so this is intentionally excluded
  from the computed gate and recorded here instead. The wheel is an *optional*
  view; the List view is the default and is fully gated.
- **[0.2.0] — Keyboard & focus — Tab reaches every control; real `<button>` /
  `<dialog>`-free semantic markup; `:focus-visible` ring (3px `--focus`, never
  removed); headings take focus on navigation so screen readers land on new
  content; targets ≥44px (`--tap`), ≥52px in Simple mode. — VERIFIED (code
  review), NEEDS NOAH'S HANDS for VoiceOver feel on a real iPad.**
- **[0.2.0] — Motion & zoom — reduced motion honored via system
  `prefers-reduced-motion` AND an in-app toggle; page zoom never locked (no
  `user-scalable=no` / `maximum-scale`); OS font scaling respected via
  `--text-scale` + `text-size-adjust`. — VERIFIED (code review).**

---

## Known gaps / roadmap

- **Custom checks beyond axe.** axe catches most machine-detectable issues but not
  everything (e.g. whether an `aria-live` announcement is the *right* wording, or
  whether focus lands sensibly after a drill). Targeted assertions on the live
  regions and focus moves would be a good complement to the axe sweep.
- **Screen-reader passes need real hardware.** VoiceOver (iPad/iPhone) and NVDA
  cannot be verified from the runner (Doctrine §5) — these stay on Noah's device.
