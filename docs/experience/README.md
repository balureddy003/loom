# Experience briefs

Loom is designed experience first, at every level of persona. One brief per level comes before any schema, runtime or component choice for that level. See [the rule](../adopt-extend-differentiate.md#experience-comes-first-at-every-level).

All targets are hypotheses until tested with real people. The simulated reviews in [../reviews/](../reviews/synthesis.md) are inputs, not evidence.

| Level | Brief | Promise |
|---|---|---|
| Strategic | [01-strategic.md](01-strategic.md) | One screen shows whether AI spend is turning into outcomes |
| Operational | [02-operational.md](02-operational.md) | Run the week, see what is stuck, stop the line without hunting |
| Maker | [03-maker.md](03-maker.md) | First accepted outcome within 60 minutes of signup, with no new vocabulary |
| Buyer | [04-buyer.md](04-buyer.md) | Know what I get, by when, and what happens if it is wrong |
| Assurance | [05-assurance.md](05-assurance.md) | Evidence arrives without being asked for |

Design here covers the whole lifecycle, visual first: research, PRD, ARD, prototype, build, verification, release and operation. See [lifecycle.md](lifecycle.md).

## How a brief is used

1. **Write it** before designing the level's screens or choosing components.
2. **Prototype** each moment that matters. Start from [ux-wireframes.html](../ux-wireframes.html).
3. **Test** with 5 real people from the level. Record results as `ux-research` issues.
4. **Trace** every schema field, component and adopted dependency to a moment in a brief. If it traces to none, remove it.
5. **Gate** each milestone on the brief's success measures, not only on merged code.

## Template

Every brief has these sections: status and owner; who; promise; today (how they cope now); jobs to be done; moments that matter (trigger, designed experience, surface, feeling); what they never have to learn; vocabulary shown by default; success measures with hypothesis targets; customization (ring and what); what this requires of the product; risks and open questions; test tasks; inputs.

## Shared rules

- **Three nouns by default.** Order, context, cost. Everything else appears only when asked.
- **Empty states teach.** One primary action and one labelled example, never a blank screen.
- **No ceremony before value.** Onboarding is a checklist inside the product, not a tour.
- **Show cost before acceptance.** Every decision screen carries cost against ceiling.
- **Every view is theme-aware and keyboard-operable.** WCAG 2.2 AA, as in [ux.md](../ux.md).
- **Files are the truth.** Anything a persona customizes is a reviewable file in git.
