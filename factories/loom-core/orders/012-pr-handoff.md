# ord_000012 PR hand-off: motion and prototype parity

## What it is
The `/ui/` floor now polls the local API (5 s, `?pollMs=` 250 to 60000) and animates only real differences between successive polls. Full, Calm and Off settings (default Full; the system reduce-motion preference forces Calm; Off is always none), stored in `localStorage` key `loom.motion.v1`. Each detected move is written to an `aria-live` list as "detected at HH:MM:SS". Only transform and opacity animate; no cycle under 333 ms; polling and animation stop on a hidden tab; the simulated feed is not built and stays off. Parity checked by data, a committed DOM signature, computed styles, per-platform screenshots, and `docs/releases/ord_000012-deviations.md`. No change to `spec/`, `policy/`, `.github/`, `.claude/settings.json`, the API, or any dependency.

Files: `runtime/web/{src/motion.ts,src/diff.ts,src/main.ts,src/ui.ts,index.html,app.css}`, `runtime/test/{motion.test.ts,web.motion.e2e.test.ts,parity.e2e.test.ts,browser.ts,shots.shots.ts,__signatures__/floor.json,__shots__/darwin-arm64/*}`, `runtime/{package.json,vitest.shots.config.ts,README.md}`, `.gitignore` (adds `runtime/test/out/`), the ledger, the deviations doc. One existing test edited: the accessibility check in `web.e2e.test.ts` now waits for the entrance animation to finish (axe read opacity 0 as low contrast).

## Cost note (ESTIMATE, not measured) against ceiling 9
About 4.5 units spent: plan reading 0.5, S1 and S2 1.5, S3 1.5, docs and fixes 1.0. Ledger actuals set to 4.5, `estimated: true`, state `in-progress`. Inspection (about 1.5) and PR (0.5) still to spend: projected 6.5, under the ceiling.

## Needs a human
- Decide whether to commit the darwin-arm64 screenshot baselines (`runtime/test/__shots__/`) and the DOM signature, or keep baselines local only.
- Review the deviations list, especially what is not built: KPI strip, "Context quality", box-shadow pulses, cost-ring animation, counters, slot fill, gate flash (no event or no allowed property). Gate wording "fully animated" is met only for the listed gates; the rest needs your call or a follow-up order.
- Interpretation to confirm: under reduce-motion (forced Calm) a real move gets a 333 ms scripted fade, nothing runs at rest.
- The 011a accessibility test edit above.

## Not proven
- Chromium only (cached headless shell 156.0.8078.4); Firefox, Safari and real phones were not run. Frame rate and the 60 fps hypothesis were not measured.
- Screenshots are a same-platform regression check, not a comparison to the prototype (different designs, side-by-side capture in `runtime/test/out/` is for a human). They were recorded and re-compared on one macOS arm64 machine; Linux and CI run none of them.
- The hidden tab is simulated by overriding `document.hidden` and dispatching `visibilitychange`; a real background tab was not exercised.
- Moves are tested by rewriting the floor response through Playwright routing, not by editing files under a live server.
- Order of events after a long hidden period is a single diff on return; no replay.
- The "no flash over 3 per second" check reads animation periods, it does not sample pixels.
