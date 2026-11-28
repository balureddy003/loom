# Plan for ord_000012: motion and prototype parity (011b)

Order: [012-control-tower-motion-and-parity.yaml](012-control-tower-motion-and-parity.yaml). Status: **plan for approval**. Split from ord_000011 on 2026-11-28 ("003b-ii"); price 11 and ceiling 9 are the 011 plan's placeholder estimates. This file is the `/plan-order` output; no code is written yet.

## Status checks (what exists today)

| Item | State |
|---|---|
| Static floor at `/ui/` | Shipped in 011a (PR #4): stations, bins, needs, cost bars, drawer, modes, CSP, 56 tests |
| Data loading | **One** fetch on load (`runtime/web/src/api.ts`, called from `main.ts`). No polling, no `visibilitychange` handling, no diffing |
| Motion | **None.** `runtime/web/app.css` has transitions only for hover/press affordances |
| Motion language | `docs/experience/motion.md` defines Real / Recorded / Simulation / Presence and the Full, Calm, Off settings |
| Parity target | `docs/prototype/control-tower.html` (self-contained, animated) |
| Parity tooling | **None.** Playwright and axe-core are already dependencies; there is no screenshot baseline, no DOM-signature test, no deviations list |
| CI | `runtime` job (PR #7) runs `npm run test:tower` on every PR |

## Acceptance checks as runnable commands

The order's six gates, each turned into something a person or CI can run. `test:e2e` below means `npm test -w runtime` (vitest, Playwright-driven), the same suite CI runs.

| # | Gate | Command / evidence |
|---|---|---|
| G1 | An order glides only when successive polls show a real station change; each animated change is announced in an `aria-live` region as *detected at*, never *happened at* | New `web.motion.e2e.test.ts`: hold the API response constant and assert zero moves; change the fixture's state between polls and assert exactly one move and one `aria-live` entry containing `detected at` and the poll time |
| G2 | Full, Calm and Off exist, default from the system reduced-motion preference and persist; Off and reduced motion leave no running animation or transition | `web.motion.e2e.test.ts` with `page.emulateMedia({ reducedMotion: 'reduce' })`, and three tests that assert `document.getAnimations().length === 0` and computed `transition-duration`/`animation-duration` of `0s` under Off and under reduce; reload and assert the stored choice wins |
| G3 | Only `transform` and `opacity` animate; animation pauses on a hidden tab; nothing flashes more than three times a second | Unit test over the CSS text: every `@keyframes` block and every `transition` declaration touches only `transform`/`opacity`; e2e asserts `document.hidden` state stops the poll loop and `getAnimations()` returns none while hidden; a unit test parses animation durations and rejects any cycle under 333 ms |
| G4 | Presence motion never implies throughput; belt flow runs only while a real move animates; any simulated feed is labelled, off by default, never mixed with real data | e2e: with no state change, the belt has no running animation; with a simulated feed enabled (feature flag off by default), every simulated card carries the badge text and real cards are dimmed; e2e asserts the flag's default |
| G5 | Parity with `docs/prototype/control-tower.html`, four ways: data parity, DOM-structure signature, screenshots at 1180 and 390 with animations disabled, and a written deviations list | `parity.e2e.test.ts` compares the page against the same API fixture the prototype is fed and against a committed DOM signature; `npm run test:shots` writes and compares screenshots at both widths; `docs/releases/ord_000012-deviations.md` lists every difference with a reason |
| G6 | Tests, typecheck and lint pass; README documents the motion settings | `npm run test:tower`; `runtime/README.md` section on Full/Calm/Off and the reduced-motion default |

## Route

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner | none | This file |
| build | builder | build-feature, up to 2 runs | Slices S1 to S3 below; failing check first |
| inspect | inspector (read-only) | build-feature critique | Runs G1 to G6, including the screenshots, and gives a verdict |
| release | maintainer | none | Reviews the deviations list, the motion defaults, merges |

## Slices

**S1 — the motion engine and the settings (about 2.5 units).** New `runtime/web/src/motion.ts`: a small registry of animations with names, so tests can enumerate them; `prefers-reduced-motion` detection; `Full | Calm | Off` stored under one `localStorage` key with a version; an `apply(level)` that sets `data-motion` on `<html>`; `visibilitychange` handling that stops the poll loop and cancels animations. `index.html` gains the control (a `<select>` in the header, no inline handler), `app.css` gains the `@keyframes` and the `[data-motion]` rules.

**S2 — real changes only (about 2.5 units).** `main.ts` gains a poll loop (default 5 s, paused while hidden): fetch, diff against the previous snapshot by order id and station, and only then move the card. The `aria-live` region says `detected at HH:MM:SS`, using the client's clock, because the API is a snapshot and cannot claim when a change *happened*. Presence motion (entrance, hover, lamp breathing) is CSS-only and never tied to a data value.

**S3 — parity (about 2 units).** `runtime/test/parity.e2e.test.ts` plus `npm run test:shots`: screenshots at 1180 and 390 with `animations: 'disabled'`, a DOM signature (element tag, classes and text per region, hashed), data parity against the same fixture, and the deviations document.

## Files touched

- `runtime/web/src/motion.ts` (new), `main.ts`, `ui.ts`, `index.html`, `app.css`
- `runtime/test/web.motion.e2e.test.ts`, `runtime/test/parity.e2e.test.ts`, `runtime/test/motion.test.ts` (new)
- `runtime/test/__signatures__/floor.json` (new, committed), `runtime/test/out/` (gitignored screenshots)
- `runtime/package.json` scripts, `runtime/README.md`
- `docs/releases/ord_000012-deviations.md` (new)

No new dependency. No change to `spec/`, `policy/`, `.github/` or the API.

## Cost estimate (ESTIMATE, not measured) vs ceiling 9

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.5 | This plan; motion.md and the prototype read |
| build run 1 (S1, S2) | 2.5 | Motion registry, settings persistence, poll loop and diffing, 6 to 8 tests |
| build run 2 (S3) | 2.0 | Parity harness, DOM signature, screenshots, deviations list |
| inspect | 1.5 | G1 to G6 including two widths of screenshots |
| cost note and PR | 0.5 | |
| Subtotal | 7.0 | |
| Rework contingency (one rejected inspection) | 1.5 | |
| Total expected | 8.5 | above the 7 estimate, below the 9 ceiling |

Pessimistic: two rejected inspections or a screenshot-baseline fight would hit 9 and stop the line. Check in at 6 units.

## Risks

- **Screenshot baselines are platform-specific.** Fonts and Chromium builds differ between macOS and the Linux CI image, so a byte comparison would fail every run. Plan: compare images only when the baseline was generated on the same platform (recorded in the baseline's sidecar file); in CI run the deterministic half (data parity, DOM signature, computed styles, deviations) and upload the screenshots as artifacts. This is a real weakening of gate G5's screenshot clause and is question 4 below.
- **Animation timing in headless Chromium is not the same as on a phone.** Tests assert *state* (`getAnimations()` empty, class present), never a duration, so they do not go flaky.
- **Polling is new surface.** It must stay inside the CSP (`connect-src 'self'`, same origin) and must be cancellable; a test will assert no request after the tab is hidden.
- **The prototype is the target but may itself be wrong** (it loads Google Fonts externally, which the CSP forbids). Deviations are recorded, not "fixed" by copying the prototype.

## Questions for the maintainer

1. **Default when the system says nothing:** motion.md says Full. Confirm, since the page currently ships no animation at all and a sudden default animation is a visible change.
2. **Persistence:** `localStorage` (my choice, no network, no cookie) or a `.loom/` file?
3. **Poll interval:** 5 seconds is a starting point; it is a parameter, not a promise. Between 2 and 10 is the useful range.
4. **Screenshots and the dependency question.** To pass gate G5 exactly as written, image comparison has to be platform-matched; the alternative is a new dependency (`@playwright/test` or `pixelmatch`) which the repo's rules say I must flag first. Choose: (a) platform-matched local baselines, CI keeps the deterministic half; (b) add the dependency and compare in CI.
5. **Simulated feed:** gate G4 allows it labelled and off by default. Doing it means inventing orders (clearly marked). Skip it in 012 and keep the flag off, or build the demo? Skip is cheaper by about 1 unit.

## Ledger

`ord_000012`: `draft` → `ready` when this plan is approved. `actuals` stay `null` and `estimated: true`. `status` in the order file stays `quoted`. If the plan changes materially, the estimate moves and the ledger note is updated in the same PR.