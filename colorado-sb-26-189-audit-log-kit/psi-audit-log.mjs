// psi-audit-log.mjs — an append-only, tamper-evident audit log for AI
// decision systems, with every entry sealed into the APEX PSI public
// ledger. Zero dependencies, Node >= 18.
//
// Each entry is hash-chained to the previous one (edit or delete any entry
// and every later hash breaks) and sealed: the ledger returns a receipt id
// that anyone can check, free, forever, with no account. The log records
// what your system did and when. It never judges whether a decision was
// right — that part stays yours.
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

export function createAuditLog({ file = "audit-log.jsonl", context = "sb-26-189-audit-log", apiKey = process.env.APEX_API_KEY || "" } = {}) {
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
        model_id: "sb-26-189-audit-log-kit/1.0",
        context,
        predicate: "audit-log-entry",
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`notarize failed: HTTP ${res.status}`);
    return res.json();
  }

  // Log one event. Never throws into the host application: a failed seal
  // is recorded on the entry itself, and the local chain still advances.
  async function log(event) {
    seq += 1;
    const entry = { seq, ts: new Date().toISOString(), prev, event };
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

  return { log };
}

// A ready-made event shape for an adverse determination: the record a
// deployer needs in order to produce the notice and the plain-language
// explanation afterwards — principal reasons and the categories of data
// that drove the decision, kept with the decision itself.
export function adverseDetermination({ consumerRef, decision, principalReasons, dataCategories }) {
  return {
    type: "adverse_determination",
    consumer_ref_sha256: consumerRef ? sha256hex(String(consumerRef)) : null,
    decision,
    principal_reasons: principalReasons,
    data_categories: dataCategories,
  };
}

export function consumerInteraction({ consumerRef, systemId, summary }) {
  return {
    type: "consumer_interaction",
    consumer_ref_sha256: consumerRef ? sha256hex(String(consumerRef)) : null,
    system_id: systemId,
    summary,
  };
}
