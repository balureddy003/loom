# UX patterns: the order as contract and receipt

Status: draft v0.1, 2026-11-29. Companion to [ux.md](ux.md) (sections 3.3, 3.7, 3.9) and to [positioning.md](positioning.md) (sections 5 to 7). Applies to the write path in ord_000007a and to the proposed ord_000014. Numbers in examples are illustrative.

## 0. What changes

[ux.md](ux.md) was written when the first screen was the control tower and the factory floor. Positioning v2 moves the first screen to one object: the order as a contract with a price, ceiling, acceptance test, warranty and a receipt. The floor stays, one click below the order.

Three consequences for the interface:

- The order card, not the stage ribbon, is what a buyer and a maker both open first.
- Evidence sits beside the claim, not in a tab at the bottom.
- Warranty and return are on the card, not in settings and not in fine print.

The patterns below are the smallest set that makes that object legible. They extend, not replace, the principles in [ux.md](ux.md) section 1.

## 1. Five rules

1. **Claim and ruling never collapse.** Completion, verification and acceptance are three states with three different owners. OrgX's Agent Work Receipt makes the same split: the receipt records the claim, acceptance records the ruling. A UI that shows one green check for all three is lying about who decided.
2. **Every piece of evidence carries a provenance class.** Executed by this system, observed through a gateway, or reported by an agent: the three classes in the IETF AER-1 draft. Verification must not upgrade a report into an observation, and neither may the interface.
3. **Money appears next to acceptance, never alone.** Cost per accepted outcome is the unit finance already buys (Mayden, FinOps). A token counter without an accepted count is activity, not economics. BCG's finding is that outcome pricing stalls because outcomes are not measured or attributed; the screen should attribute.
4. **Refusal is a designed state.** A refused write says what happened, that nothing was written, and the next allowed action. The write API already returns those three things; the UI must render them, not a toast that says "error".
5. **Files are the truth, the UI is a lens.** Every screen shows the file path and a copy button; every action has a CLI equivalent ([ux.md](ux.md) 1.5). The contract is portable, so the UI must never be the only place it exists.

## 2. Patterns

### P01 Order card (hero)

**Use:** the first screen after opening a factory, and the whole of the order page.

**Anatomy**, top to bottom:

1. **Identity** — order id, outcome in one sentence, state chip, owner.
2. **Contract strip** — price, ceiling, due date, warranty: four numbers, each with a source chip.
3. **Acceptance** — the gates as rows, each with a three-state chip (not run, passed, failed) and an evidence link.
4. **Receipt** — what was imported, from where, with which provenance class, and a hash of the original.
5. **Money** — spent against ceiling, accepted value, and cost per accepted outcome, with the estimate marker.
6. **Next action** — exactly one primary button, chosen by the state machine; everything else is secondary.

**States:** quoted, ready, in production, delivered, accepted, returned, settled. The card shows the state, the next action, and the warranty clock; it never shows a kanban column as the primary metaphor.

**Copy:** "Price 9 XXX · ceiling 9 XXX · spent 5.5 (estimated)" reads as a sentence, not a dashboard.

### P02 Quote form (the contract is written before work)

**Use:** creating an order, whether from the UI, the CLI or a template.

**Rules:** price, ceiling and at least one gate are required. The form refuses "0 gates" and says why. A suggested ceiling is allowed, but it shows its basis ("median of your last 5 orders, 7.2"); it never appears as an unmarked default. The right side is a live preview of the P01 card, so the user sees the contract, not a form.

**Failure to avoid:** "create and run" as one button. Work starts after the contract is visible, not as a side effect of saving it.

### P03 Claim vs ruling strip

**Use:** every order, in the header of P01 and in the drawer.

Three chips, always in this order and never merged:

| Chip | Means | Owner |
|---|---|---|
| Completed | the maker says the work is done | maker |
| Verified | the gates ran and produced evidence | verifier, human or CI |
| Accepted | a named person ruled on the evidence | buyer or owner |

If nobody has ruled, the third chip reads "unruled" and the primary action is "rule on it". A green check across all three is an anti-pattern; it hides the decision.

### P04 Acceptance ruling

**Use:** the inspection step.

**Anatomy:** the gates and their evidence on the left; three actions on the right: **Accept**, **Hold**, **Return**. Accept is disabled until every gate passes, unless the person overrides with a reason and their name, which is recorded. Each action shows a diff of what will be written (state, ledger line, audit entry). Return requires a reason code and opens P08.

**Copy:** "Accepting records your name, the evidence you saw, and starts the warranty clock."

### P05 Receipt import

**Use:** attaching evidence from whatever produced the work.

**Anatomy:** a drop zone that accepts a JSON file or a URL; a parse result; a provenance class the user must choose or confirm (executed, observed, reported); a summary of what the receipt proves and does not prove; the SHA-256 of the original bytes.

**Rules:** never import silently. A receipt that fails schema validation shows the failing path and writes nothing. A reported receipt cannot be promoted to observed; the chip is read-only. If the receipt contains cost lines, they become cost events with source "receipt", and the coverage indicator in P12 updates.

### P06 Ceiling gauge

**Use:** everywhere a cost appears.

**Anatomy:** one bar, the number to its right ("5.5 of 9"), and a breakpoint marker at 80 percent. Four states: within, near (80 percent or more), over, unknown (no cost events). Over is not just red; it is an andon: the order stops and the primary action becomes "decide: raise ceiling, cut scope or return".

**Rule:** hover or focus on the bar shows the events that make up the number, each with its source. An estimate is drawn with a hatched segment, never as a solid bar.

### P07 Warranty clock

**Use:** the order card, the ledger row, the returns queue.

**Anatomy:** days remaining, remedy (rework, refund, credit), warrantor, and a "Claim" action. States: none, running, expiring soon (7 days or fewer), expired, claimed, resolved. The clock starts at acceptance, not at creation, and it is a clock, not a badge.

**Copy:** "Warranty: 23 days left · remedy rework · warranted by Studio B." If there is no warrantor, the card says "no warranty" and the buyer sees it before paying.

### P08 Return and root cause

**Use:** the return flow, opened from P04 or P07.

**Anatomy:** reason code (context gap, spec gap, model miss, harness gap, other), the evidence, the cost of rework against the original price, and a proposed context write-back with a diff. Approve or reject the write-back as a separate action; the return can be settled without it.

**Rule:** the write-back is audited like any other write and shows the pack version it changes. A return that teaches nothing is allowed; a return that edits context silently is not.

### P09 Ledger rows

**Use:** the orders list.

**Anatomy:** one row per order: id, outcome, acceptance chip, cost against ceiling as a mini bar, warranty countdown, next action. Default sort is "needs a ruling", then "ceiling risk", then "warranty expiring". A kanban board may exist as a second view, but it cannot be the default, because columns hide money and time.

### P10 Refusal and error states

**Use:** every failed write.

Every refusal shows three things: what happened, that nothing was written, and what to do next. The API already returns a stable code and message; map them, do not invent new prose:

| Code | Screen copy |
|---|---|
| 401 bad-token | "This page's session token is missing or expired. Open the address printed in the terminal again." |
| 403 origin or host | "This request did not come from the page's own origin. Open the UI at the printed address." |
| 409 exists | "That file already exists. Nothing was written. Pick another id." |
| 409 bad-transition | "ord_000001 is draft; it cannot move to accepted. Allowed: ready, stopped. Nothing was written." |
| 413 body-too-large | "The body is over 32 KiB. Move the log to a file and send a reference." |
| 429 rate-limited | "At most 30 writes a minute. Retry in N seconds." (read Retry-After) |
| 503 locked | "Another write holds the lock. Nothing was written. Retry." |

**Rule:** a refusal never clears the form and never pretends to succeed. The "nothing was written" sentence is part of the API contract, so the UI can promise it.

### P11 Session and write mode

**Use:** the shell around every screen.

**Anatomy:** one quiet banner: "Write mode · local session · this machine only". The token lives in the URL fragment, is read once into memory, and is never displayed again; "sign out" means restarting the server. Do not use the word "login", do not show a user avatar, and do not claim authentication of people.

### P12 Estimates against actuals

**Use:** every money number.

**Anatomy:** a source chip on each number (receipt, invoice, estimate) and a coverage line at the top of economics: "3 of 10 orders have a receipt; the rest are estimates". Estimates are hatched, labelled, and never summed with actuals without a visible "mixed" marker.

**Why:** today every `actuals⟧ in the ledger is `estimated: true⟧. A UI that renders those as facts would launder estimates into accounting.

## 3. Screen map

| Screen | Patterns | Order |
|---|---|---|
| Order page | P01, P03, P04, P06, P07, P12 | 014 |
| New order / quote | P02, P01 preview | 014 |
| Receipt import | P05, P12 | 014 |
| Orders list | P09, P03 | 014 |
| Returns | P08, P07 | 014 |
| Economics | P06, P12 | 007b |
| Write-mode shell | P10, P11 | 007a (done) |

## 4. Copy deck

- "A price, a ceiling, a test and a promise. That is the order."
- "Spent 5.5 of 9 · 3 of 4 costs are estimates."
- "Accepted by Balu on 2026-11-29 · warranty 30 days · remedy rework."
- "This receipt was reported by the agent, not observed by this machine."
- "Nothing was written. Allowed from draft: ready, stopped."
- "Your factory is files. This page is a lens."

## 5. Anti-patterns, and the evidence against them

| Anti-pattern | Why it fails |
|---|---|
| One green check for done, verified and accepted | Collapses the ruling into the claim (OrgX separates them; the assurance paper calls the independence gap the core risk). |
| A token-spend leaderboard | Measures activity; finance buys cost per accepted outcome. |
| "AI confidence 87 percent" | Uncalibrated, unattributable, and it invites acceptance without evidence. |
| Auto-accept when tests pass | Tests are the builder's own evidence; the assurance paper shows why that is not independent. |
| Warranty in a settings page or ToS | The warranty is part of the price; if it is not on the card, the buyer cannot compare. |
| Red bar for an overrun without stopping | [gates.yaml](../factories/loom-core/policy/gates.yaml) treats a ceiling breach as stop-the-line, so the UI must offer the decision, not just the color. |
| Silently summing estimates and invoices | Launders estimates into accounting; the repo marks every current actual as estimated for a reason. |
| A kanban as the default orders view | Columns hide cost and warranty, the two numbers this product exists to show. |

## 6. Implementation map

| Pattern | Today | Gap |
|---|---|---|
| P01 | `renderDrawer⟧ in [runtime/web/src/ui.ts](../runtime/web/src/ui.ts) shows a drawer, not a page | contract strip, warranty clock, next action |
| P02 | `POST /orders⟧ requires title, outcome, gates, price, ceiling | no live preview, no ceiling basis |
| P03 | one state chip (draft, quoted, and so on) | no completed/verified/accepted split |
| P04 | state moves through `POST /state⟧ | no ruling form, no override reason |
| P05 | none | receipt schema import, provenance class, hash |
| P06 | `renderCost⟧ shows a cost panel | no ceiling bar, no andon state |
| P07 | warranty exists in the schema, nothing renders it | clock, warrantor, claim action |
| P08 | `return-order.schema.json⟧ exists | no screen, no write-back diff |
| P09 | floor and needs panels | no ledger rows with money and warranty |
| P10 | API returns code, message, "Nothing was written" | UI shows generic errors |
| P11 | token read from the fragment | no session banner, no "local only" copy |
| P12 | `estimated: true⟧ in the ledger | no source chips, no coverage line |

## 7. Open questions

1. Is the order page a route (`/ui/orders/<id>⟧) or a full-screen drawer? A route is shareable and printable; a drawer is faster to build. The buyer will want to print or attach the card, which argues for a route.
2. Does "hold" need its own state, or is it a note on "delivered"? A hold that does not change state will be forgotten; a hold that does adds a fourth chip to P03.
3. Who may accept? The schema has `buyerSignoff⟧; the UI needs a named person, which means the local runtime needs a notion of identity before it can honour P04. Until then, the name is a free-text field recorded in the audit entry.
4. Should the warranty clock run in calendar days or business days? Calendar is simpler and matches the schema's `days⟧; business days match service contracts. Pick one before ord_000014.
