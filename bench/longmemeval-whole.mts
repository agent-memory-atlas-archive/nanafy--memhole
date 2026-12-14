import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { SqliteBackend } from "../core/backend.ts";
import { searchTool } from "../core/tools.ts";
import { leanReply } from "../core/lean-reply.ts";
import { parseHits } from "../core/compact-list.mjs";
import { handedIds } from "../core/trail.ts";

const file = process.argv[2] ?? "_bench/longmemeval.db";
const gold = JSON.parse(readFileSync(file.replace(/\.db$/, "") + "-gold.json", "utf8")) as
  Record<string, { question: string; gold: number[] }>;
const db = new Database(file, { readonly: true });
sqliteVec.load(db);
const be = new SqliteBackend(db);
const owner = db.prepare("SELECT project FROM docs WHERE id = ?").pluck();
let answerable = 0, covered = 0;
let labelled = 0, complete = 0, found = 0, total = 0, count = 0;
for (const [project, item] of Object.entries(gold)) {
  for (const id of item.gold) assert.equal(owner.get(id), project, "labels belong to another index");
  const reply = await searchTool(be, { query: item.question, project, depth: "whole" });
  assert("whole" in reply, project);
  const wire = leanReply(reply);
  const sent = new Set<number>();
  for (const h of parseHits(wire)) {
    assert.equal(owner.get(h.id), project);
    assert.equal(be.getDoc(h.id)?.text, h.text);
    sent.add(h.id);
  }
  assert.deepEqual(sent, new Set(handedIds("memory_search", reply)));
  assert.equal(sent.size, reply.results.length);
  const n = item.gold.filter(id => sent.has(id)).length;
  if (item.gold.length) {
    labelled++;
    if (n === item.gold.length) complete++;
    if (!project.endsWith("_abs")) {
      answerable++;
      if (n === item.gold.length) covered++;
    }
  }
  found += n;
  total += item.gold.length;
  if (process.argv.includes("--wire")) console.log(wire);
  if (++count % 50 === 0) console.error({ count, complete, labelled, found, total });
}
be.close();
assert(labelled > 0);
console.error("Final", { count, complete, labelled, found, total, covered, answerable });
