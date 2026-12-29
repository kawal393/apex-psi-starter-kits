// psi-article12-log.mjs — automatic, tamper-evident record-keeping for
// high-risk AI systems, in the shape EU AI Act Article 12 asks for, with
// every entry sealed into the APEX PSI public ledger. Zero dependencies,
// Node >= 18.
//
// Article 12 wants logs that are generated automatically while the system
// operates, kept over its lifetime, and good enough to trace how a result
// came about. This logger produces exactly that shape: hash-chained
// entries (edit one and every later hash breaks), each sealed with a
// receipt id anyone can verify — free, forever, with no account.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const sha256hex = (s) => createHash("sha256").update(s, "utf8").digest("hex");

// RFC 8785 (JCS) canonicalization — the same form the APEX PSI verifier uses.
function jcs(value) {
  if (value === null || typeof value === "number" || typeof value === "boolean")
    return JSON.stringify(value);
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(jcs).join(",")}]`;
  if (typeof value === "object") {
    const keys = Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${keys.map((k) => `${JSON.stringify(k)}:${jcs(value[k])}`).join(",")}}`;
  }
  throw new Error("JCS: unsupported value");
}

const API_BASE = (process.env.APEX_API_BASE || "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1").replace(/\/$/, "");

export function createArticle12Log({
  file = "article12-log.jsonl",
  systemId,
  systemVersion = "1.0",
  context = "eu-ai-act-article-12",
  apiKey = process.env.APEX_API_KEY || "",
} = {}) {
  if (!systemId) throw new Error("createArticle12Log: systemId is required — a log that cannot name its system proves nothing");
  let seq = 0;
  let prev = "";
  if (existsSync(file)) {
    const lines = readFileSync(file, "utf8").trim().split("\n").filter(Boolean);
    if (lines.length) {
      const last = JSON.parse(lines[lines.length - 1]);
      seq = last.seq;
      prev = last.entry_hash;
    }
  }

  async function seal(canonical) {
    const res = await fetch(`${API_BASE}/notarize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        decision: canonical,
        model_id: "eu-article12-logger-kit/1.0",
        context,
        predicate: "article-12-log-entry",
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`notarize failed: HTTP ${res.status}`);
    return res.json();
  }

  // Record one event of the system's operation. Inputs and outputs are
  // referenced by hash, so the log can be shared with an auditor without
  // handing over the underlying data. Never throws into the host system:
  // a failed seal is recorded on the entry itself.
  async function record(event) {
    seq += 1;
    const entry = {
      seq,
      ts: new Date().toISOString(),
      prev,
      system_id: systemId,
      system_version: systemVersion,
      ...event,
    };
    const entry_hash = sha256hex(jcs(entry));
    let receipt_id = null;
    let seal_error = null;
    try {
      const receipt = await seal(jcs({ ...entry, entry_hash }));
      receipt_id = receipt.receipt_id;
    } catch (e) {
      seal_error = e.message;
    }
    const written = { ...entry, entry_hash, receipt_id, ...(seal_error ? { seal_error } : {}) };
    appendFileSync(file, JSON.stringify(written) + "\n");
    prev = entry_hash;
    return written;
  }

  const ref = (x) => (x == null ? null : sha256hex(typeof x === "string" ? x : jcs(x)));
  return {
    record,
    started: (detail = {}) => record({ event: "system_started", ...detail }),
    input: (inputData, detail = {}) => record({ event: "input_received", input_ref: ref(inputData), ...detail }),
    output: (outputData, detail = {}) => record({ event: "output_produced", output_ref: ref(outputData), ...detail }),
    humanOverride: (operatorRef, detail = {}) =>
      record({ event: "human_override", operator_ref: ref(operatorRef), ...detail }),
    stopped: (detail = {}) => record({ event: "system_stopped", ...detail }),
  };
}
