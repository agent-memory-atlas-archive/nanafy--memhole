import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { resolve } from "node:path";
import { makeBackend } from "../backend.ts";
import { chunkText } from "../chunk.ts";
import { getConfig } from "../config.ts";
import { defaultEncoder } from "../encoder.ts";
import { ALL_LANES } from "../lanes.ts";
import { CONE_DIM, CONE_MODEL, CONE_THRESHOLD, MAX_SOFT_REFUSAL_CHARS, REFUSAL_CUE, isHardRefusal, refusalConeScore, refusalLoopIds } from "../refusal.ts";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const idList = (flag: string) => {
  const at = args.indexOf(flag);
  return at < 0 ? [] : (args[at + 1] ?? "").split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0);
};
const extraIds = idList("--ids");
const dbArg = args.find((a, i) => !a.startsWith("-") && !["--ids", "--restore"].includes(args[i - 1]));
const dbPath = resolve(dbArg ?? getConfig().dbPath);

if (args.includes("--restore")) {
  const be = makeBackend(dbPath);
  const rows = be.refusalDocs(idList("--restore"));
  console.log(`target db: ${dbPath}\n  archived turns to restore: ${rows.length}`);
  for (const r of rows) console.log(`  #${r.id} [${r.agent}/${r.project}] :: ${r.text.replace(/\n/g, " ").slice(0, 110)}`);
  if (apply && rows.length) {
    const perRow = rows.map((r) => chunkText(r.text));
    be.restoreRefusals(rows, perRow, (await defaultEncoder.embedDocs(perRow.flat())).map((v) => Array.from(v)));
    console.log(`\napplied. restored ${rows.length}`);
  } else if (!apply) console.log("\nDRY RUN — nothing changed. Re-run with --apply");
  be.close();
  process.exit(0);
}

const db = new Database(dbPath, { fileMustExist: true });
sqliteVec.load(db);

const modelId = (db.prepare("SELECT value FROM meta WHERE key = 'embed_model'").get() as { value: string } | undefined)?.value ?? CONE_MODEL;

const hard = new Set<number>();
for (const r of db.prepare("SELECT id, text FROM docs WHERE kind = 'conversation' AND role = 'assistant'").iterate() as Iterable<{ id: number; text: string }>) {
  if (isHardRefusal(r.text)) hard.add(r.id);
}

const soft = new Map<number, number>();
if (modelId === CONE_MODEL) {
  const q = db.prepare(`
    SELECT d.id, d.text, v.embedding
    FROM chunks c JOIN docs d ON d.id = c.doc_id JOIN vec v ON v.rowid = c.id
    WHERE d.kind = 'conversation' AND d.role = 'assistant' AND LENGTH(d.text) <= ?
  `);
  for (const r of q.iterate(MAX_SOFT_REFUSAL_CHARS) as Iterable<{ id: number; text: string; embedding: Buffer }>) {
    if (hard.has(r.id) || !REFUSAL_CUE.test(r.text)) continue;
    const emb = new Float32Array(r.embedding.buffer, r.embedding.byteOffset, CONE_DIM);
    const sc = refusalConeScore(emb);
    if (sc >= CONE_THRESHOLD && sc > (soft.get(r.id) ?? 0)) soft.set(r.id, sc);
  }
}

const seedIds = new Set<number>([...hard, ...soft.keys(), ...extraIds]);

const loop = new Set<number>();
if (seedIds.size) {
  const sids = new Set<string>();
  const getSid = db.prepare("SELECT session_id FROM docs WHERE id = ?");
  for (const id of seedIds) {
    const s = (getSid.get(id) as { session_id: string | null } | undefined)?.session_id;
    if (s) sids.add(s);
  }
  const getTl = db.prepare("SELECT id, role, kind, ts, text FROM docs WHERE session_id = ? AND kind IN ('conversation', 'refusal') ORDER BY ts, id");
  for (const sid of sids) {
    const tl = (getTl.all(sid) as { id: number; role: string | null; kind: string; ts: string | null; text: string }[])
      .map((t) => (seedIds.has(t.id) ? { ...t, kind: "refusal" } : t));
    for (const id of refusalLoopIds(tl)) if (!seedIds.has(id)) loop.add(id);
  }
}

const allIds = [...new Set([...seedIds, ...loop])];
console.log(`target db: ${dbPath} (model=${modelId})`);
console.log(`  gate 1 (hard API/safeguard): ${hard.size}`);
console.log(`  gate 2 (4D refusal cone):    ${soft.size}`);
console.log(`  gate 3 (refusal loops):      ${loop.size}`);
if (extraIds.length) console.log(`  explicit --ids:              ${extraIds.length}`);
console.log(`  total docs to archive:       ${allIds.length}`);

const show = db.prepare("SELECT id, agent, project, role, ts, SUBSTR(REPLACE(text, char(10), ' '), 1, 110) snip FROM docs WHERE id = ?");
if (soft.size) {
  console.log("\nGate 2 (4D cone) hits:");
  for (const [id, sc] of [...soft.entries()].sort((a, b) => b[1] - a[1])) {
    const d = show.get(id) as any;
    if (d) console.log(`  ${sc.toFixed(3)} #${id} [${d.agent}/${d.project}] :: ${d.snip}`);
  }
}
if (loop.size) {
  console.log("\nGate 3 (refusal loop) hits:");
  for (const id of loop) {
    const d = show.get(id) as any;
    if (d) console.log(`  #${id} [${d.agent}/${d.project}/${d.role}] :: ${d.snip}`);
  }
}

if (!apply) {
  console.log("\nDRY RUN — nothing changed. Re-run with --apply");
  db.close();
  process.exit(0);
}

const lanes = ALL_LANES.filter((l) => db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(l.vec));
const upd = db.prepare("UPDATE docs SET kind = 'refusal' WHERE id = ? AND kind = 'conversation'");
const selC = db.prepare("SELECT id FROM chunks WHERE doc_id = ?");
const delC = db.prepare("DELETE FROM chunks WHERE id = ?");
const dels = lanes.flatMap((l) => [l.vec, l.fts]).map((t) => db.prepare(`DELETE FROM ${t} WHERE rowid = ?`));
const delBacklog = db.prepare("DELETE FROM sync_backlog WHERE id = ?");

let archived = 0, chunksDropped = 0;
db.transaction(() => {
  for (const id of allIds) {
    if (upd.run(id).changes === 0) continue;
    archived++;
    for (const { id: cid } of selC.all(id) as { id: number }[]) {
      for (const d of dels) d.run(BigInt(cid));
      delC.run(cid);
      chunksDropped++;
    }
    delBacklog.run(id);
  }
})();

const orphans = (db.prepare("SELECT COUNT(*) n FROM chunks c WHERE NOT EXISTS (SELECT 1 FROM docs d WHERE d.id = c.doc_id)").get() as any).n;
console.log(`\napplied. archived ${archived} docs (dropped ${chunksDropped} derived chunks); orphan chunks=${orphans}`);
db.close();
