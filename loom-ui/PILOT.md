# Customer onboarding handoff pilot

## Shared local pilot

Start the server from the repository root:

```sh
LOOM_LOCAL_PILOT=1 npm --prefix loom-ui run dev -- --hostname 127.0.0.1 --port 3177
```

Open [Shared pilot](http://127.0.0.1:3177/work/pilot). Choose Customer onboarding or Software continuity. Continuity requires the coordinator to approve a recovery baseline before each assignment, including after a rejected revision. The facilitator creates the pilot and gives each participant their own invitation and the pilot ID. Each joins in a separate browser profile on the same machine. Use distinct aliases and fictional packets. Keep one local server process. The service stores records and signing keys in the ignored `loom-ui/.loom-pilot/` directory by default. Set `LOOM_PILOT_DIR` for a separate local data directory. Invitations expire after seven days. Disconnect clears the tab’s saved code.

1. The coordinator assigns the operator. The operator submits v1 with a packet, amount, and source.
2. The reviewer returns the missing training criterion. The coordinator records the independent ledger entry for revision 1 and handles any ceiling amendment.
3. The operator submits v2. The coordinator records revision 2 using the separate ledger record. The reviewer inspects both revisions and accepts. A mismatch in amount or reference blocks acceptance.
4. Download the signed receipt. It identifies the reviewer, order, criteria, accepted revision, packet fingerprint, and matched ledger entries. The file contains an Ed25519 signature and a public key. Open [Verify a receipt](http://127.0.0.1:3177/work/verify-receipt) in a browser without a pilot invitation. Use the signer SHA-256 fingerprint obtained separately from the coordinator. Select the final packet to check that it matches the signed revision. Files are checked locally.

Invitation codes authorize scoped participants on this local server. The facilitator supplies the names. Managed identity, revocation, hosted deployment, and external accounting connections are outside this pilot. The ledger matcher compares two separately entered records. A real exercise should use independently approved evidence and observe where first-time participants need help.

## Publish a template with customer sign-off

1. Open a pilot as its coordinator and expand **Publish a Factory Template**. Start with Customer onboarding, name the configuration station, set the criteria and cost ceiling, and select **Require customer sign-off before final review**.
2. Publish v1. Open the pilot creation screen in another browser or disconnect after saving the publishing coordinator's invitation. Choose the published revision and enter four distinct participant aliases, including the customer.
3. Submit a packet. The customer can sign off or return it with a note to the named configuration station. A revised submission requires a fresh sign-off. Final acceptance also needs the reviewer and matched ledger entries.
4. To publish v2, return as the original publishing coordinator. Choose the published template and select **Publish a new revision of this template**. Start a new pilot with v2. The v1 pilot retains its criteria, ceiling at intake, and required sign-off route.

The editor uses a fixed set of supported stages and gates. It accepts declarative text, criteria, ceiling and sign-off settings. It does not execute template-supplied code. The signed receipt records the pinned template revision and customer decisions.

## First-run and quality gates

Start at [Review a sample handoff](http://127.0.0.1:3177/review-example). It opens at an actionable review. A rejection shows the note the operator receives. The next revision leads to an example receipt with both attempts in the cost.

Suggested pilot acceptance checks, to measure with people new to Loom:

- At least four of five reviewers return the failed criterion and accept the corrected packet without facilitation. Record the first point of hesitation and the exact action they expected instead.
- Each participant can explain which revision was accepted, who accepted it, and which entries contributed to the full cost. Record the time to that explanation.
- A separate observer uses the supplied fingerprint to verify the accepted packet, and Loom refuses a different packet and an untrusted signer.
- The coordinator can describe why continuity rework is waiting and name the approved baseline for each attempt.
- A real-world pilot uses an independently maintained ledger and a facilitator who can substantiate participant identities. Use the test results to assess live adoption separately from simulation.

## Offline rehearsal

Use the Customer onboarding template at `/work/templates`. This browser-local rehearsal uses demo roles and fictional data. Two people can take turns on one browser or transfer an unsigned order file between browsers. The optional shared local pilot above provides role-scoped access and automatic refresh.

## Scenario

A customer workspace is ready for its first training session when access matches the approved role matrix and training covers signing in and inviting a teammate.

Save these two fictional packets as UTF-8 text files:

| File | Contents |
|---|---|
| `handoff-v1.txt` | Approved access: coordinator can invite; trainee is read-only. Verified both roles. Training: sign in and open the dashboard. |
| `handoff-v2.txt` | Approved access: coordinator can invite; trainee is read-only. Verified both roles. Training: sign in, open the dashboard, then have the coordinator invite a teammate from Settings. |

1. Assign the order to the internal operator. Submit v1 and describe what was checked.
2. Hand control to the reviewer. Ask them to locate and open the exact packet, check the access criterion, and return the training criterion with a reason.
3. Try assigning another internal attempt. At the default nine-unit ceiling, two five-unit attempts require an explained ceiling amendment. Record the amendment, reassign, and submit v2.
4. The reviewer opens v2, checks both criteria, and accepts. Reload the order and ask them to explain the receipt using the evidence on screen.

## Rehearse in separate browsers

After a submission or review decision, download the latest handoff file and open **Work → Import handoff** in the other browser. Send the file back after returning the work, and again after accepting it. Keep one active copy at a time. The exported JSON declares `"authentication": "unsigned"`. Loom replays the history, checks packet fingerprints, and refuses older or conflicting copies in that browser. These checks cannot authenticate the author or detect edits whose fingerprints were recomputed. Use the shared pilot and independently verify its signed acceptance receipt for a proof of acceptance.

During submission, enter the incurred demo cost and a supporting source, such as “sample time log”. Try 4.5 units on the first attempt and 5 on the second. With the nine-unit ceiling, a second five-unit reservation should be blocked until the coordinator amends it. Compare the recorded total of 9.5 with the original two estimates of 5 each.

## Record what happened

Record where each participant paused, asked for help, or acted on the wrong revision. Ask the reviewer to identify the failed criterion, the accepted packet, the decision owner, and the total across both attempts. The test passes when they can do this unaided and locate earlier evidence after reload.

For a real pilot, use an approved handoff packet and attributable identities. Capture how labor and any vendor or agent charges were reconciled. Keep the participant findings distinct from the outcomes of this scripted rehearsal.
