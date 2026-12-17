import { depthK, deepResponse, DEEP_K, NORMAL_K, DEEP_DIRECTIVE, sinceTopNote } from "../core/deep-directive.ts";

let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? "ok  " : "FAIL"}  ${msg}`); if (!cond) failed++; };

ok(depthK("deep", undefined) === DEEP_K, `deep default k = ${DEEP_K}`);
ok(depthK(undefined, undefined) === DEEP_K, `unset depth is DEEP, k = ${DEEP_K}`);
ok(depthK("normal", undefined) === NORMAL_K, `explicit 'normal' = ${NORMAL_K}`);
ok(depthK("deep", 5) === 5, "explicit k overrides deep");
ok(depthK(undefined, 12) === 12, "explicit k overrides the default");
ok(DEEP_K > NORMAL_K, "deep pulls wider than normal");

const r = deepResponse([{ id: 1 }, { id: 2 }]);
ok(r.depth === "deep", "deepResponse tags depth");
ok(typeof r.keep_going === "string" && r.keep_going.length > 0, "deepResponse carries keep_going");
ok(Array.isArray(r.results) && r.results.length === 2 && r.results[0].id === 1, "results pass through");

const noteAt = (count, until) => sinceTopNote(new Date("2026-11-07"), "2026-09-01T00:00:00Z", count, until);
ok([0, 3].every((n) => noteAt(n, "2026-10-27T00:00:00.000Z").includes("left out every turn from 2026-10-27")), "a search with an end date says where it stopped");
ok([0, 3].every((n) => !noteAt(n).includes("left out")), "a search with no end date does not");
ok(!/nothing has changed/.test(noteAt(0) + noteAt(0, "2026-10-27T00:00:00.000Z")), "finding no later turn never claims that nothing changed");

ok(/RETRIEVE FIRST, JUDGE LAST/.test(DEEP_DIRECTIVE), "directive states retrieve-then-judge");
ok(/every candidate/i.test(DEEP_DIRECTIVE), "directive asks for every candidate");
ok(/sort=|timeline/i.test(DEEP_DIRECTIVE), "directive says walk the timeline");
ok(/never answer after a single search/i.test(DEEP_DIRECTIVE), "directive says don't stop after one");
ok(/each new name.*you just read/i.test(DEEP_DIRECTIVE), "directive says search the names you read");
ok(/zoom a hit that lists several/i.test(DEEP_DIRECTIVE), "directive says zoom a hit that lists several things");
ok(/stop when a search adds nothing new/i.test(DEEP_DIRECTIVE), "directive says converge when nothing new");
ok(!/report .*working set as evidence|full working set as the evidence ids/i.test(DEEP_DIRECTIVE),
  "directive does NOT bake in the metric-gaming 'report working set' hack");

console.log(failed === 0 ? "\nALL GREEN" : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
