# Motion: fully animated, and still true

The interface is fully animated. Work moves across the factory floor, lamps breathe, numbers count, panels slide, and orders glide between stations. This note sets the motion language so the animation stays meaningful, accessible and honest. The prototype ([control-tower.html](../prototype/control-tower.html)) implements it.

## The rule

**Motion carries meaning.** Everything that moves belongs to one of four sources, and the screen always shows which one:

| Source | What moves | Labelled as |
|---|---|---|
| Real events | An order moves between stations when its state really changes. A gate flashes when it really runs. Cost ticks when cost is really recorded | Nothing. This is the truth |
| Recorded history | Replay of an order from its recorded events | "Replay of real estimates" |
| Simulation | A feed of made-up orders flowing through the real station limits, to show how the factory behaves | "Simulated live feed, not your data", with a badge |
| Presence | Entrances, hover lift, lamp breathing, panel slides. These imply no data | Not labelled. They never suggest throughput |

Real orders are dimmed while a simulation runs, so the two never look alike. What-if results will be simulation and will carry their inputs and uncertainty.

## What animates

| Element | Trigger | Motion |
|---|---|---|
| Page load | First render | Staggered rise of panels and cells, KPI numbers count up, cost rings fill |
| Pallet (order) | State change | Glides to the next station along the belt, belt shows flow while it travels |
| Gate | Gate runs | The quality station flashes while checks run |
| Andon lamp | State | Slow breathing when healthy, faster when waiting or near ceiling, blinking on a stop |
| Waiting for you | Real wait | Gentle pulse on the order and the lamp |
| Cost ring | Cost recorded | Fills smoothly, changes color at 80% and over 100% of ceiling |
| Station slots | WIP changes | Slots fill and release |
| Order detail | Select | Slides in from the right, with content following |
| Counters | Value changes | Tween to the new value |
| Cards and pallets | Hover and press | Lift and press feedback |

## Controls

- **Motion setting:** Full, Calm or Off, in the header. The default follows the system "reduce motion" preference: Calm when set, otherwise Full. The choice is remembered.
- **Calm** keeps short fades and slides and removes continuous loops (lamp breathing, belt flow, pulses).
- **Off** removes all animation. Everything is still readable and every state still has a text equivalent.
- Animation pauses when the tab is hidden.

## Performance and accessibility

- Animate transforms and opacity only, and avoid animating layout, so it stays smooth. A target of 60 frames per second on a mid-range laptop is a hypothesis to measure.
- Durations stay short: 150 to 250 ms for feedback, 500 to 900 ms for movement across the floor. Easing starts fast and settles.
- No animation carries information that is not also in text. The caption below the floor describes each event in words and is announced politely to screen readers.
- Nothing flashes more than three times a second.
- On a phone the line runs top to bottom, and motion follows the same rules.

## How it works in the real product

1. The interface polls or subscribes to the API. When a response differs from the last one, the difference is an event: an order changed station, cost changed, a gate ran.
2. Each event becomes an animation. If the tab was hidden, events replay quickly on return, and the screen never shows a state that is not true.
3. Until the event log exists, the diff is the only source of motion, and replay uses recorded history where it exists.
4. The simulated feed is a demo and a design tool, switched on by the person looking at it, never by default.

## Testing

- Tests run with animations disabled for stable screenshots.
- A separate check confirms the Off and reduced-motion settings stop all motion.
- A test confirms the simulated feed always shows its badge and dims real orders.
- Frame rate is measured on the floor during a replay.

## Risks

- **Motion that lies.** An animated belt can suggest throughput that is not happening. The four sources and the labels are the defense.
- **Distraction.** Constant motion tires people. Calm mode and quiet defaults for presence animations help.
- **Cost.** A fully animated interface is more work than a static one. The order 003 plan was estimated before this requirement.
