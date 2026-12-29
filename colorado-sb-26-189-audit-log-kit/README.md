# Colorado SB 26-189 — Audit Log Starter Kit

**From 1 January 2027, high-risk AI decisions in Colorado need records. This kit makes them — automatically, tamper-evident, and sealed where anyone can check them.**

Colorado SB 26-189 (the revised Colorado AI Act) takes effect **1 January 2027**. Developers and deployers of high-risk AI systems — lending, insurance, employment, housing, healthcare — must be able to show what their systems did: notices at the point of interaction, the categories of data behind a decision, and a plain-language explanation of the principal reasons within 30 days of an adverse determination.

None of that is possible from records you reconstruct after the fact. It is only possible from a log written **at the moment of the decision**. That is all this kit does:

- **Append-only, hash-chained log** — every entry links to the hash of the one before it. Edit or delete an entry and every later hash breaks. (One JSONL file; no database, no dependencies.)
- **Every entry sealed into the APEX PSI public ledger** — a receipt id anyone can verify, free, forever, with no account. Your log stops being "trust us" and becomes "check it yourself".
- **Decision-time fields for adverse determinations** — decision, principal reasons, and data categories recorded when the decision is made, so the 30-day explanation is a lookup, not an investigation.
- **Consumers are referenced by hash**, never by raw identifier, in the sealed record.

## Run it

```bash
node example.mjs
curl -X POST localhost:3000/decide
cat audit-log.jsonl
```

## Use it

```js
import { createAuditLog, adverseDetermination } from "./psi-audit-log.mjs";

const audit = createAuditLog({ file: "audit-log.jsonl" });
await audit.log(adverseDetermination({
  consumerRef: applicantId,
  decision: "denied",
  principalReasons: ["…"],
  dataCategories: ["income", "existing debts"],
}));
```

Free allowance: 20 seals/minute, 100/day, no key. `APEX_API_KEY` raises the ceiling for production volume.

## What this kit is — and is not

It is working record-keeping machinery: automatic logs, tamper-evident chaining, independently verifiable receipts. It is **not legal advice**, and using it does not by itself make any system compliant with SB 26-189 or any other law — duties differ by role (developer vs deployer) and by system, and the statute's text governs. What the kit removes is the most common failure: having no trustworthy record when the duty to explain arrives.

A receipt proves a record existed at a time and has not changed since. It never proves the decision recorded in it was right. Proof of record, not proof of truth.

## Licence

MIT
