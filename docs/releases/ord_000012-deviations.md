# ord_000012: deviations from the approved prototype

Target: [control-tower.html](../prototype/control-tower.html). The page is [runtime/web/](../../runtime/web/), served at `/ui/`. The prototype is a hand-written design with its data embedded; the page is a reader of the local API that follows the same layout language and the motion rules in [motion.md](../experience/motion.md). This list is every difference found, with the reason. It is checked by `runtime/test/parity.e2e.test.ts`: any section heading present on only one side, and any order whose title differs from the prototype's data, must be named here.

How parity was checked: (1) data: stations, limits, work centers and worker kinds equal the prototype's data block, and shared order titles match; (2) a committed DOM signature (`runtime/test/__signatures__/floor.json`); (3) screenshots at 1180 and 390 pixels with animations disabled, recorded per platform (`npm run test:shots -w runtime`) and a capture of the prototype for side-by-side review (not machine-compared, since the designs differ); (4) this list.

## Structure and content

| Area | Prototype | This page | Reason |
|---|---|---|---|
| Section "Needs you" | First section, above the floor | Section "Needs a human", after the bins | Kept the 011a wording and order, which the 011a tests and accessibility check cover; moving it is a separate order |
| Section "The factory floor" | One section with a Now/Replay/Sample/What-if toggle | Sections "Views" (read-only list) and "Stations" | 011a shows each mode as the API reports it and has no toggles, so nothing is invented |
| Section "Orders by station" | Board of cards per station | Not present; orders sit inside each station card and bin | The floor already lists them; a second view would repeat data |
| Section "Context quality" | Lists context packs with scores | Not present | The page reads `/context-packs` nowhere yet; out of scope for 012 |
| Section "Views" | Not present | Present | 011a: shows which modes the API reports |
| Section "Stations" | Part of "The factory floor" | Own section | Same reason as "Views" |
| Section "Bins" | Inbox and Accepted trays inline with the stations | Own section below the stations | 011a layout; keeps the station row to real stations |
| Section "Needs a human" | See "Needs you" | Present | Same section, 011a wording |
| KPI strip | Four counted KPIs, numbers count up | Not present | Not built in 011a; counting would need a new data view. Listed in the not-done motion below |
| Suggested next action, footer, "Digital twin" banner | Present | Not present | Prototype copy written by hand, not from the API |
| Fonts | Three Google Fonts | System fonts | The CSP forbids external URLs; the prototype's external fetch is the part of it that must not be copied |
| Colours | Indigo and coral palette | Green and amber palette from 011a | 011a tokens; a palette change is a design decision for a human |
| Provenance chips | None | A source chip beside every value | Required by 011a: every value says where it came from |
| Order detail | Slide-in aside with scrim | Native `<dialog>`, slides in from the right (opacity and transform) | `<dialog>` gives focus trapping and Escape for free and passed the 011a accessibility check |
| Order id display | `#1` style short ids | Full id such as `ord_000001` | The API's id is the truth; shortening is presentation only |
| Order ord_000003 | Titled "Ship the local control tower prototype" | Titled "Control tower 003a: local read-only API and reader" | The order was retitled after the prototype was made; the page shows the file |
| Orders ord_000010 and later | Not in the prototype's data | Shown when the fixture holds them (ord_000011 in the test fixture) | The prototype's snapshot is older; the page shows what the API holds |
| Order states and stations | Hand-annotated per order (for example "in-progress" at Release) | Derived by the API from the ledger, labelled `derived` | The prototype annotated by hand; the page must not |

## Motion

| Area | Prototype | This page | Reason |
|---|---|---|---|
| Source of motion | Scripted replay and a simulated feed | Only a difference between two successive API polls | Motion only from real diffs |
| Simulated feed | Present, switched on by a button | Not built; default is off and pinned by a test | Maintainer decision 2026-11-28: skip it, invent no orders |
| Replay | Present | Not built | Needs the event log, which does not exist |
| Motion control | Buttons "Full motion", "Calm", "Off" | A `<select>` with Full, Calm, Off | Native control, no inline handler, keyboard accessible |
| Default level | Full | Full, but a system reduce-motion preference forces Calm | Maintainer decision; Off always means none |
| Reduced motion | Disables loops only | Disables every CSS animation and transition; a real move gets a 333 ms fade, no travel | The order requires no running animation under reduced motion; the fade is a scripted one-shot and is finished at rest |
| Persistence | None | `localStorage` key `loom.motion.v1`, no cookie, no network | Maintainer decision |
| Belt | Always drawn between stations; flows while a pallet moves | One thin belt above the stations, still unless a real move runs in Full | Presence motion must not imply throughput |
| Pallet glide | Pallets travel between cells | The order card slides from its old place to its new one over 700 ms (Full) or 333 ms (Calm) | Same meaning, built by measuring positions; transform only |
| Belt and loops under Calm | Lamp and belt loops stop | Same | Matches motion.md |
| Lamp | Breathes (ok), faster (warn), blinks (stop) | Same periods, on a dot beside the station name; idle is still | Same. Fastest cycle is 0.8 s, about 1.25 flashes a second |
| Entrance | Staggered rise, 38 ms steps | Same, scripted, first render only, and skipped under reduced motion | Presence only |
| Hover and press | Lift and press on pallets and cards | Lift and press on order buttons | Transform only; no border or shadow transitions |
| Waiting pulse | `box-shadow` pulse | Not built | `box-shadow` is not transform or opacity |
| Cell flash on gate run | Box-shadow flash | Not built | Same reason; no gate-run event exists in the API |
| Cost ring and bar fills | Animated | Not animated | Width and conic-gradient changes are not transform or opacity, and no cost-recorded event exists |
| KPI count-up, slot fill and release | Animated | Not built | No KPI strip or slots in 011a; counts change in text on the next poll |
| Hidden tab | Not handled | Polling stops, all animations cancelled, one poll on return | motion.md and the order |
| Captions | Free-text caption under the floor | A polite `aria-live` list; each line says "detected at HH:MM:SS" (client clock) | The API is a snapshot, so it can only claim when a change was noticed, never when it happened |
| Poll interval | None | 5 s by default, `?pollMs=` between 250 and 60000 | Maintainer decision; a parameter, not a promise |

## Not compared by machine

The screenshot baselines are byte comparisons recorded on one platform and browser build (recorded in `runtime/test/__shots__/<platform>-<arch>/platform.json`). CI does not run them. The prototype and this page are different designs, so only a person can judge their visual closeness; the prototype capture is written to `runtime/test/out/` for that.
