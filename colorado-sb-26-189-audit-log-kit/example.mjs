// example.mjs — a five-line integration. A mock decision endpoint that
// logs every interaction and every adverse determination as it happens.
// Run:  node example.mjs    then:  curl -X POST localhost:3000/decide
import { createServer } from "node:http";
import { adverseDetermination, consumerInteraction, createAuditLog } from "./psi-audit-log.mjs";

const audit = createAuditLog({ file: "audit-log.jsonl" });

createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/decide") {
    const consumer = "consumer-12345"; // in real life: the applicant's id
    await audit.log(consumerInteraction({ consumerRef: consumer, systemId: "demo-lending-model", summary: "application received" }));
    // A mock adverse decision, with the reasons recorded at decision time —
    // not reconstructed weeks later when a notice is due.
    const entry = await audit.log(
      adverseDetermination({
        consumerRef: consumer,
        decision: "denied",
        principalReasons: ["debt-to-income ratio above threshold", "insufficient verified income history"],
        dataCategories: ["income", "existing debts", "employment history"],
      }),
    );
    res.writeHead(200, { "Content-Type": "application/json", "Compliance-Receipt": entry.receipt_id || "" });
    res.end(JSON.stringify({ decision: "denied", audit_receipt: entry.receipt_id }));
    return;
  }
  res.writeHead(404);
  res.end();
}).listen(3000, () => console.log("demo on http://localhost:3000 — POST /decide"));
