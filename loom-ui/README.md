# Loom UI prototype

Loom UI covers Outcome Orders, review and rework, a configurable local pilot, and receipt verification. [Review a sample handoff](http://localhost:3000/review-example) to try the review flow with fictional data.

```sh
npm ci
npm run dev
npm run typecheck
npm test
```

- `/workbench` shows the software-factory workflows over demo data. The view registry requires each view or extension panel to declare its evidence basis and description.
- `/work/templates` creates a browser-local order. Review decisions, evidence, and costs stay with the order in that browser. Download a handoff to transfer it.
- `/work/pilot` is an opt-in local shared pilot with role-scoped invitations, versioned templates, ledger matching, and signed receipts. See [the pilot guide](PILOT.md) for startup and scope.
- `/work/verify-receipt` checks pilot receipts in the browser using a separately supplied signer fingerprint and, optionally, the accepted packet. The pilot receipt is Ed25519 JSON. The runtime uses a separate in-toto and DSSE receipt format.

**Enforced** identifies a rule the current UI or local pilot applies. **Estimate** identifies a forecast or a reservation based on one. **Scripted** identifies sample data and demo inputs. A view can contain more than one basis, so the view description identifies the primary behavior and cost rows distinguish their own basis. These labels do not establish production identity, prove where a cost came from, or connect Workbench to the runtime.
