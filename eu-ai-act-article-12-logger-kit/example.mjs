// example.mjs — one full run of a (mock) high-risk system, logged the
// Article 12 way: start, input, output, a human override, stop — every
// step chained and sealed as it happens.
// Run:  node example.mjs    then read article12-log.jsonl
import { createArticle12Log } from "./psi-article12-log.mjs";

const log = createArticle12Log({ systemId: "demo-screening-system", systemVersion: "2.3.1" });

await log.started({ mode: "production", reference_database: "internal-candidates-v14" });
await log.input({ applicant: "A-9917", documents: ["cv", "id-check"] });
await log.output({ score: 0.42, recommendation: "review" });
await log.humanOverride("operator-7", { action: "escalated to manual review" });
await log.stopped({ reason: "run complete" });

console.log("run logged to article12-log.jsonl — every entry carries its APEX PSI receipt id");
