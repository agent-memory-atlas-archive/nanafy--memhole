import { hitIds } from "../scripts/codex-hook.mjs";
import { parseHits } from "../core/compact-list.mjs";
import { REPLY_MAX, fittedReply, leanReply } from "../core/lean-reply.ts";

let failed = 0;
const check = (name: string, ok: boolean) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) failed++; };

const hit = (id: number, file: string, extra: Record<string, unknown> = {}) => ({
  id, source: "transcript", agent: "claude", project: "-work-x", role: "user", ts: "2026-10-01T00:00:00Z",
  path: `C:/Users/u/.claude/projects/-work-x/${file}`, score: 0.03, identifiers: [] as string[], text: `turn ${id}`, ...extra,
});

const deep = { depth: "deep", keep_going: "advice", results: [hit(1, "a.jsonl"), hit(2, "b.jsonl", { identifiers: ["core/x.ts"] })] };
const out = JSON.parse(leanReply(deep));
check("shared fields are written once", out.same_for_every_hit.source === "transcript" && out.same_for_every_hit.project === "-work-x"
  && out.results.every((h: Record<string, unknown>) => !("source" in h) && !("agent" in h) && !("project" in h)));
check("folder plus path gives back each full path",
  out.results.map((h: { path: string }) => out.same_for_every_hit.folder + h.path).join() === deep.results.map((h) => h.path).join());
check("every hit's text is unchanged", out.results.map((h: { text: string }) => h.text).join() === "turn 1,turn 2");
check("an empty identifier list goes, a full one stays", !("identifiers" in out.results[0]) && out.results[1].identifiers[0] === "core/x.ts");
check("the advice and other fields stay", out.keep_going === "advice" && out.depth === "deep" && out.results[0].score === 0.03);
check("no indenting", !leanReply(deep).includes("\n"));

check("the hits come before the advice, with and without shared fields",
  [deep, { ...deep, results: [hit(1, "a.jsonl")] }].every((r) => leanReply(r).indexOf('"results"') < leanReply(r).indexOf("advice")));

const long = Array.from({ length: 30 }, (_, i) => hit(i, `${i}.jsonl`, { text: '"'.repeat(i % 2 ? 1200 : 40) }));
const big = { ...deep, results: long, since_top: { from: "", today: "", note: "", results: long.slice(0, 5) } };
const fitted = fittedReply(big), back = JSON.parse(fitted);
check("the sample is over the limit before the cut", leanReply({ ...big, results: [...long, ...long] }).length > REPLY_MAX);
const twice = fittedReply({ ...big, results: [...long, ...long] }), hits = JSON.parse(twice).results;
check("a long reply is cut under the limit and keeps every hit", twice.length <= REPLY_MAX && twice.length > REPLY_MAX - 500 && hits.length === 60);
check("only the long texts lose words", hits[0].text.length === 40 && hits[1].text.endsWith("…") && hits[1].text.length < 1200);
check("a long bare list is cut too", fittedReply([...long, ...long]).length <= REPLY_MAX && JSON.parse(fittedReply([...long, ...long])).length === 60);
check("a reply under the limit is untouched", fitted === leanReply(big) && back.results[1].text.length === 1200);

const mixed = JSON.parse(leanReply({ results: [hit(1, "a.jsonl"), hit(2, "b.jsonl", { source: "tool" })], not_found: 0 }));
check("a field that differs stays on each hit", mixed.results[0].source === "transcript" && mixed.results[1].source === "tool"
  && !("source" in mixed.same_for_every_hit));

const one = JSON.parse(leanReply({ results: [hit(1, "a.jsonl")] }));
check("a single hit keeps its own fields", one.results[0].path.startsWith("C:/") && !("same_for_every_hit" in one));

const bare = JSON.parse(leanReply([hit(1, "a.jsonl"), hit(2, "b.jsonl")]));
check("a bare list keeps its shape", Array.isArray(bare) && bare[0].source === "transcript" && bare[0].path.startsWith("C:/"));

const err = JSON.parse(leanReply({ error: "no project matches" }));
check("an error passes through", err.error === "no project matches");

const turns = [hit(1, "a", { chat: 1 }), hit(2, "a", { chat: 1 }), hit(3, "b", { chat: 2 })];
const wire = leanReply({ whole: true, results: turns });
check("Codex keeps whole ids from MCP content", hitIds({ content: [{ type: "text", text: wire }] }).join() === "1,2,3");
check("whole results group equal times only within a chat", JSON.parse(wire).conversations.length === 2);
check("compaction restores ids, dates, speakers and exact messages", JSON.stringify(parseHits(wire)) ===
  JSON.stringify(turns.map(({ id, role, text, ts }) => ({ id, role, text, ts }))));

if (failed) { console.error(`${failed} failed`); process.exit(1); }
