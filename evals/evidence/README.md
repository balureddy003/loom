# Evidence for manual evals

One folder per manual case, named by the case ID. The case moves from `baseline` to `pass` only when this folder contains something a reviewer can check.

```
evals/evidence/
  EX-01/
    time-log.md
    screen-recording.mp4
  EX-02/
    receipt.pdf
    buyer-message.md
  RT-03/
    run-record.json
    prompts/
```

A single `EX-01.md` file also counts. The runner checks for either a non-empty folder or `<case-id>.md`; it does not judge the evidence.

Do not put secrets, customer data or private keys here. Link to the private artefact and describe where it lives instead.
