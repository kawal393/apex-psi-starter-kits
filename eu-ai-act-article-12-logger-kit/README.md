# EU AI Act Article 12 — Logger Starter Kit

**Article 12 requires high-risk AI systems to keep automatic, lifetime, traceable logs. This kit generates them — hash-chained, timestamped, and sealed where any auditor can check them.**

For high-risk AI systems, Article 12 of the EU AI Act requires record-keeping: logs **automatically generated** while the system operates, kept over its lifetime, at a level that lets you trace how a result came about — the period of each use, the reference data involved, the inputs behind an output, and the people who verified or overrode it. From **2 December 2027**, those duties bite across Annex III uses — credit scoring, hiring, biometrics, education, essential services — with deployers separately required to keep logs under their control for at least six months (Article 26(6)).

Most systems fail this the same way: logs were an afterthought, kept in a mutable database, written by the same team that would be blamed. This kit is the opposite shape:

- **Automatic** — five calls (`started / input / output / humanOverride / stopped`) cover a run; logging happens as events occur, not in a nightly batch.
- **Tamper-evident** — every entry hash-chains to the previous one; edit or delete an entry and every later hash breaks.
- **Independently verifiable** — every entry is sealed into the APEX PSI public ledger, returning a receipt id that an auditor, a regulator, or a court can check without your cooperation, your servers, or an account. Verification is free forever.
- **Data-minimal** — inputs, outputs and operators are referenced **by hash**. The log can be handed to an auditor without handing over the underlying personal data.

## Run it

```bash
node example.mjs
cat article12-log.jsonl
```

## Use it

```js
import { createArticle12Log } from "./psi-article12-log.mjs";

const log = createArticle12Log({ systemId: "credit-scoring-v3", systemVersion: "3.1.0" });
await log.started({ reference_database: "bureau-feed-2027-01" });
await log.input(applicationData);
await log.output(decision);
await log.stopped();
```

Free allowance: 20 seals/minute, 100/day, no key. `APEX_API_KEY` raises the ceiling for production volume.

## What this kit is — and is not

It is working record-keeping machinery in the shape Article 12 describes. It is **not legal advice**, and no logger by itself makes a system compliant: Article 12 sits inside a wider set of duties (risk management, data governance, human oversight, the deployer's own retention and access obligations), and the Regulation's text governs. What the kit removes is the structural failure — logs that are missing, mutable, or believable only because you say so.

A receipt proves a log entry existed at a time and has not changed since. It never proves the decision recorded in it was right. Proof of record, not proof of truth.

## Licence

MIT
