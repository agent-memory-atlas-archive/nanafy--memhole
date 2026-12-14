import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

let failed = 0;
const ok = (cond: boolean, msg: string) => { console.log(`${cond ? "ok  " : "FAIL"}  ${msg}`); if (!cond) failed++; };

const work = mkdtempSync(join(tmpdir(), "ms-addons-"));
process.env.MEMHOLE_HOME = join(work, "home");
process.env.PI_CODING_AGENT_DIR = join(work, "pi");
process.env.XDG_CONFIG_HOME = join(work, "xdg");
process.env.MEMHOLE_ANTIGRAVITY_HOME = join(work, "gemini", "antigravity-cli");
const { addAddon, addonPath, addonState, agyStatusLineCommand, lastAgyStatusLineResult, removeAddon } = await import("../core/addons.ts");
const { parseArgs } = await import("../core/cli.ts");

const piFile = join(work, "pi", "extensions", "memhole.js");
const ocFile = join(work, "xdg", "opencode", "plugins", "memhole.js");
ok(addonPath("pi") === piFile && addonPath("opencode") === ocFile, `each add-on goes in its agent's own folder (${addonPath("pi")}, ${addonPath("opencode")})`);
ok(addonState("pi") === "off" && addonState("opencode") === "off", "both start off");

const cli = (s: string) => { try { return JSON.stringify(parseArgs(s.split(" "))); } catch (e) { return `throws: ${(e as Error).message}`; } };
ok(cli("hooks") === JSON.stringify({ cmd: "hooks", verb: "list", agent: "", json: false }), `"hooks" alone lists (${cli("hooks")})`);
ok(cli("hooks add opencode --json") === JSON.stringify({ cmd: "hooks", verb: "add", agent: "opencode", json: true }), `"hooks add opencode" adds (${cli("hooks add opencode --json")})`);
ok(/throws: hooks add takes pi, opencode or antigravity/.test(cli("hooks add claude")), `an agent with no add-on is refused by name (${cli("hooks add claude")})`);
ok(cli("recap") === JSON.stringify({ cmd: "recap" }) && JSON.parse(cli("recap notes")).cmd === "search", `"recap" alone recaps and "recap notes" searches`);
ok(cli("handles") === JSON.stringify({ cmd: "handles" }) && JSON.parse(cli("handles of mem")).cmd === "search", `"handles" alone resolves handles and "handles of mem" searches`);
ok(cli("compacted") === JSON.stringify({ cmd: "compacted" }) && JSON.parse(cli("compacted chats")).cmd === "search", `"compacted" alone lists dropped searches and "compacted chats" searches`);
ok(cli("index") === JSON.stringify({ cmd: "index" }) && JSON.parse(cli("index file")).cmd === "search", `"index" alone indexes and "index file" searches`);

mkdirSync(join(work, "pi", "extensions"), { recursive: true });
writeFileSync(piFile, "export default function () {}\n");
let refused = "";
try { addAddon("pi"); } catch (e) { refused = (e as Error).message; }
ok(/did not write/.test(refused) && readFileSync(piFile, "utf8") === "export default function () {}\n", `add leaves the person's own file (${refused})`);
try { removeAddon("pi"); refused = ""; } catch (e) { refused = (e as Error).message; }
ok(/did not write/.test(refused) && existsSync(piFile), "remove leaves it too");
rmSync(piFile);

ok(addAddon("pi") === piFile && addAddon("opencode") === ocFile && addonState("pi") === "on" && addonState("opencode") === "on", "add writes both, and a second add replaces its own copy");

const bin = join(work, "bin"), runs = join(work, "runs");
mkdirSync(bin); mkdirSync(runs);
const stub = (head: string) => {
  if (process.platform === "win32") writeFileSync(join(bin, "memhole.cmd"), `@echo off\r\nmkdir "${runs}\\%1-%RANDOM%"\r\n${head ? `echo ${head} %1\r\n` : ""}echo stub output\r\n`);
  else { writeFileSync(join(bin, "memhole"), `#!/bin/sh\nmkdir "${runs}/$1-$$"\n${head ? `echo ${head} $1\n` : ""}echo stub output\n`); chmodSync(join(bin, "memhole"), 0o755); }
};
stub("memhole");
process.env.PATH = bin + delimiter + process.env.PATH;
const ran = async () => {
  for (let i = 0; i < 50; i++) {
    const { readdirSync } = await import("node:fs");
    const seen = readdirSync(runs);
    if (seen.length) { for (const f of seen) rmdirSync(join(runs, f)); return seen.map((f) => f.replace(/-\d+$/, "")); }
    await new Promise((r) => setTimeout(r, 100));
  }
  return [];
};

const handlers = new Map<string, (event: unknown, ctx: unknown) => unknown>();
(await import(pathToFileURL(piFile).href)).default({ on: (name: string, fn: (e: unknown, c: unknown) => unknown) => handlers.set(name, fn) });
ok([...handlers.keys()].join() === "agent_settled", `the pi add-on listens to agent_settled only (${[...handlers.keys()].join()})`);
await handlers.get("agent_settled")!({ aborted: false }, {});
const piRan = await ran();
ok(piRan.join() === "index", `after a pi reply it runs memhole index (${piRan.join() || "nothing ran"})`);

const oc = await import(pathToFileURL(ocFile).href);
ok(Object.keys(oc).join() === "MemholePlugin", `the opencode add-on exports one plugin (${Object.keys(oc).join()})`);
const hooks = await oc.MemholePlugin({});
await hooks.event({ event: { type: "message.updated", properties: {} } });
const early = await ran();
ok(early.length === 0, `another opencode event runs nothing (${early.join() || "nothing ran"})`);
await hooks.event({ event: { type: "session.idle", properties: { sessionID: "s1" } } });
const ocRan = await ran();
ok(ocRan.join() === "index", `after an opencode reply it runs memhole index (${ocRan.join() || "nothing ran"})`);

const agyDir = join(work, "gemini", "config", "plugins", "memhole");
ok(addAddon("antigravity") === join(agyDir, "hook.mjs") && addonState("antigravity") === "on", `the agy plugin goes in agy's plugins folder (${addonPath("antigravity")})`);
const agyHooks = JSON.parse(readFileSync(join(agyDir, "hooks.json"), "utf8")).memhole;
const agyMcp = JSON.parse(readFileSync(join(agyDir, "mcp_config.json"), "utf8")).mcpServers.memhole;
ok(["checkpoint", "private", "repeats", "save", "setup"].every((s) => existsSync(join(agyDir, "skills", s, "SKILL.md"))), "it carries memhole's five skills");
ok(agyHooks.SessionStart[0].command === "node ./hook.mjs start" && agyHooks.Stop[0].command === "node ./hook.mjs stop" && agyMcp.command === "memhole" && agyMcp.args.join() === "mcp" && agyMcp.env?.MEMHOLE_SAVE_FOR === "antigravity"
  && JSON.parse(readFileSync(join(agyDir, "plugin.json"), "utf8")).name === "memhole", "it runs the hook as a chat starts and stops, and memhole mcp as its tool server");
const { spawnSync } = await import("node:child_process");
const hookEnv = { ...process.env, MEMHOLE_DB: join(work, "absent.db") };
const hook = (event: string, prompt = "") => spawnSync(process.execPath, ["hook.mjs", event], { cwd: agyDir, input: JSON.stringify({ cwd: "C:/work", conversationId: `c-${process.pid}`, lastUserInput: prompt }), encoding: "utf8", env: hookEnv }).stdout;
const stopOut = hook("stop");
const stopRan = await ran();
ok(stopOut === "{}" && stopRan.join() === "index", `when agy stops it runs memhole index and answers {} (${stopRan.join() || "nothing ran"}, ${stopOut})`);
const startOut = JSON.parse(hook("start"));
const startRan = await ran();
ok(startRan.join() === "recap" && /^memhole, from earlier chats in this folder:\nstub output$/.test(startOut.injectSteps?.[0]?.systemMessage?.systemMessage ?? ""),
  `as a chat starts it passes memhole recap on as a system message (${JSON.stringify(startOut)})`);
const plain = hook("turn", "what did we decide");
ok(plain === "{}" && (await ran()).length === 0, `a prompt with no handle runs nothing (${plain})`);
const turnOut = JSON.parse(hook("turn", 'see @mem:42 and @mem:"the plan"'));
const turnRan = await ran();
ok(turnRan.join() === "handles" && turnOut.injectSteps?.[0]?.systemMessage?.systemMessage === "stub output", `a prompt's handles are passed on as a system message (${turnRan.join()}, ${JSON.stringify(turnOut)})`);
const again = hook("turn", 'see @mem:42 and @mem:"the plan"');
ok(again === "{}" && (await ran()).length === 0, `the next model call of the same prompt adds nothing (${again})`);
ok(readFileSync(join(agyDir, "rules", "AGENTS.md"), "utf8").includes("call the memory_search tool on its topic"), "it carries the memory reminder as an always-on rule");
stub("");
const oldTurn = hook("turn", "now @mem:43");
await ran();
ok(oldTurn === "{}", `an older memhole that searches for "handles" adds nothing (${oldTurn})`);
const oldOut = hook("start");
await ran();
ok(oldOut === "{}", `an older memhole that searches for "recap" injects nothing (${oldOut})`);
const agyData = join(work, "plugin-data"), agyId = "11111111-2222-4333-8444-555555555555";
const agyHook = (event: string) => spawnSync(process.execPath, ["hook.mjs", event], { cwd: agyDir, input: "{}", encoding: "utf8", env: { ...hookEnv, PLUGIN_DATA: agyData, ANTIGRAVITY_CONVERSATION_ID: agyId } }).stdout;
const mark = () => JSON.parse(readFileSync(join(agyData, "turns", agyId), "utf8")).open;
agyHook("turn");
ok(mark() === true, "before a model call the hook marks the chat's turn as running");
agyHook("stop"); await ran();
ok(mark() === false, "when agy stops the hook marks it as done");
stub("memhole");
const agyHome = join(work, "agy-home"), cData = join(agyHome, "plugin_data", "memhole"), cId = "22222222-3333-4444-8555-666666666666";
const cLog = join(agyHome, "brain", cId, ".system_generated", "logs", "transcript_full.jsonl");
mkdirSync(dirname(cLog), { recursive: true });
writeFileSync(cLog, JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "hi" }) + "\n");
const cHook = () => JSON.parse(spawnSync(process.execPath, ["hook.mjs", "turn"], { cwd: agyDir, input: "{}", encoding: "utf8", env: { ...process.env, PLUGIN_DATA: cData, ANTIGRAVITY_CONVERSATION_ID: cId } }).stdout);
const cNone = cHook();
ok(!cNone.injectSteps && (await ran()).length === 0, `a chat with no compaction runs nothing (${JSON.stringify(cNone)})`);
appendFileSync(cLog, JSON.stringify({ step_index: 1, source: "SYSTEM", type: "CHECKPOINT", content: "# Resuming from a compaction" }) + "\n");
const cOut = cHook();
const cRan = await ran();
ok(cRan.join() === "compacted" && cOut.injectSteps?.[0]?.systemMessage?.systemMessage === "stub output", `after a compaction the dropped searches are passed on as a system message (${cRan.join()}, ${JSON.stringify(cOut)})`);
appendFileSync(cLog, JSON.stringify({ step_index: 2, type: "PLANNER_RESPONSE", content: "ok" }) + "\n");
const cAgain = cHook();
ok(!cAgain.injectSteps && (await ran()).length === 0, `later model calls add nothing for the same compaction (${JSON.stringify(cAgain)})`);
mkdirSync(join(agyData, "sealed"), { recursive: true }); writeFileSync(join(agyData, "sealed", agyId), "x");
const sealedOut = JSON.parse(agyHook("turn"));
ok(sealedOut.terminationBehavior === "terminate" && /forgotten and sealed/.test(sealedOut.injectSteps?.[0]?.errorMessage?.userMessage ?? ""), "a sealed chat ends the turn before the model is called");
ok(removeAddon("antigravity") && !existsSync(agyDir), "remove deletes the agy plugin folder");

const agySettings = join(work, "gemini", "antigravity-cli", "settings.json");
const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "").trim();
const readAgySettings = () => JSON.parse(readFileSync(agySettings, "utf8"));
mkdirSync(dirname(agySettings), { recursive: true });
writeFileSync(agySettings, JSON.stringify({ theme: "dark" }, null, 2) + "\n");
addAddon("antigravity");
const wiredSettings = readAgySettings();
ok(lastAgyStatusLineResult() === "wired" && wiredSettings.theme === "dark" && wiredSettings.statusLine?.stack_with_default === true
  && wiredSettings.statusLine?.command === agyStatusLineCommand(), "add wires agy statusLine with stack_with_default and keeps other keys");

const slScript = join(agyDir, "statusline.mjs"), slDb = join(work, "sl-db", "memory.db");
mkdirSync(dirname(slDb), { recursive: true });
const runSl = (envExtra: Record<string, string>) => spawnSync(process.execPath, [slScript], { encoding: "utf8", env: { ...process.env, ...envExtra } });
const slEmpty = runSl({ MEMHOLE_DB: slDb });
ok(slEmpty.status === 0 && slEmpty.stdout === "", `statusline prints nothing before first sweep (${JSON.stringify(slEmpty.stdout)})`);
const t0 = Date.now() - 10_000, t1 = Date.now() - 5_000, t2 = Date.now(), tok0 = `${t0}:old`, tok1 = `${t1}:fail`, tok2 = `${t2}:ok`;
writeFileSync(slDb + ".sweep-request", `${tok0}\n${tok1}\n`);
writeFileSync(slDb + ".sweep-done", tok0);
ok(stripAnsi(runSl({ MEMHOLE_DB: slDb }).stdout) === "mem: pending", "a queued request has no live worker yet");
writeFileSync(slDb + ".sweep-failed", `${tok1} 1`);
ok(stripAnsi(runSl({ MEMHOLE_DB: slDb }).stdout) === "mem: index failed", "failed sweep shows mem: index failed");
appendFileSync(slDb + ".sweep-request", `${tok2}\n`);
writeFileSync(slDb + ".sweep-done", tok2);
ok(/^mem ✓ \d\d:\d\d$/.test(stripAnsi(runSl({ MEMHOLE_DB: slDb }).stdout)), "caught-up sweep clears old failure and shows mem ✓ HH:MM");
const slRight = spawnSync(process.execPath, [slScript], { encoding: "utf8", input: JSON.stringify({ terminal_width: 80 }), env: { ...process.env, MEMHOLE_DB: slDb, COLUMNS: "" } });
const rightPlain = slRight.stdout.replace(/\x1b\[[0-9;]*m/g, "").replace(/\r?\n$/, "");
ok(slRight.status === 0 && rightPlain.length === 80 && / +mem ✓ \d\d:\d\d$/.test(rightPlain), `statusline right-aligns to terminal_width (${rightPlain.length})`);
const cfgHome = join(work, "cfg-home");
mkdirSync(cfgHome, { recursive: true });
writeFileSync(join(cfgHome, "config.json"), JSON.stringify({ dbPath: slDb }));
ok(/^mem ✓ \d\d:\d\d$/.test(stripAnsi(runSl({ MEMHOLE_HOME: cfgHome, MEMHOLE_DB: "", MEMORY_DB: "", MEMHOLE_CONFIG: "", MEMORY_SEARCH_CONFIG: "" }).stdout)), "statusline honors config.json dbPath");

wiredSettings.statusLine.enabled = false; wiredSettings.statusLine.padding = 1;
writeFileSync(agySettings, JSON.stringify(wiredSettings, null, 2) + "\n");
addAddon("antigravity");
const upgraded = readAgySettings();
ok(lastAgyStatusLineResult() === "updated" && upgraded.statusLine?.enabled === false && upgraded.statusLine?.padding === 1, "re-adding preserves user tweaks on memhole statusLine");
ok(removeAddon("antigravity") && lastAgyStatusLineResult() === "removed" && readAgySettings().theme === "dark" && readAgySettings().statusLine === undefined, "remove unwires memhole statusLine and keeps other keys");
addAddon("antigravity"); rmSync(agyDir, { recursive: true, force: true });
ok(removeAddon("antigravity") === true && lastAgyStatusLineResult() === "removed" && readAgySettings().statusLine === undefined, "remove cleans up orphaned statusLine when plugin folder is already gone");

const customBar = { type: "command", command: "node C:/Users/me/.claude/agy-statusline.mjs", enabled: true };
writeFileSync(agySettings, JSON.stringify({ statusLine: customBar }, null, 2) + "\n");
addAddon("antigravity");
ok(lastAgyStatusLineResult() === "custom" && JSON.stringify(readAgySettings().statusLine) === JSON.stringify(customBar), "add leaves custom statusLine untouched");
removeAddon("antigravity");
ok(lastAgyStatusLineResult() === "custom" && JSON.stringify(readAgySettings().statusLine) === JSON.stringify(customBar), "remove leaves custom statusLine untouched");
writeFileSync(agySettings, JSON.stringify({ statusLine: false }) + "\n");
addAddon("antigravity");
ok(lastAgyStatusLineResult() === "custom" && readAgySettings().statusLine === false, "add leaves explicit statusLine: false untouched");
removeAddon("antigravity");
writeFileSync(agySettings, "{ not valid json");
addAddon("antigravity");
ok(lastAgyStatusLineResult() === "invalid-json" && readFileSync(agySettings, "utf8") === "{ not valid json", "add leaves invalid settings.json untouched");
removeAddon("antigravity");

const spacedFile = join(work, "dir with spaces", "statusline.mjs");
mkdirSync(dirname(spacedFile), { recursive: true });
addAddon("antigravity"); writeFileSync(spacedFile, readFileSync(slScript, "utf8"));
const spacedCmd = agyStatusLineCommand(spacedFile);
const direct = spawnSync(process.execPath, spacedCmd.split(" ").slice(1), { encoding: "utf8", env: { ...process.env, MEMHOLE_DB: slDb } });
ok(direct.status === 0 && stripAnsi(direct.stdout) === stripAnsi(runSl({ MEMHOLE_DB: slDb }).stdout), "Agy can launch the tick without shell quoting");
const shellRun = process.platform === "win32"
  ? spawnSync("cmd.exe", ["/c", spacedCmd], { encoding: "utf8", windowsVerbatimArguments: true, env: { ...process.env, MEMHOLE_DB: slDb } })
  : spawnSync("sh", ["-c", spacedCmd], { encoding: "utf8", env: { ...process.env, MEMHOLE_DB: slDb } });
ok(shellRun.status === 0 && /^mem ✓ \d\d:\d\d$/.test(stripAnsi(shellRun.stdout)), `shell command with spaces works under ${process.platform} (${shellRun.status})`);

const waitDb = join(work, "wait-db", "memory.db"), fastStubBin = join(work, "fast-bin"), fastScript = join(fastStubBin, "fast-memhole.mjs");
mkdirSync(dirname(waitDb), { recursive: true }); mkdirSync(fastStubBin, { recursive: true });
const prevTok = `${Date.now() - 5000}:prev`;
writeFileSync(waitDb, ""); writeFileSync(waitDb + ".sweep-request", `${prevTok}\n`); writeFileSync(waitDb + ".sweep-done", prevTok);
writeFileSync(fastScript, `import { appendFileSync, writeFileSync } from "node:fs";\nconst db = process.env.MEMHOLE_DB, tok = Date.now() + ":fast";\nappendFileSync(db + ".sweep-request", tok + "\\n");\nsetTimeout(() => writeFileSync(db + ".sweep-done", tok), 250);\n`);
if (process.platform === "win32") writeFileSync(join(fastStubBin, "memhole.cmd"), `@"${process.execPath}" "${fastScript}" %*\r\n`);
else writeFileSync(join(fastStubBin, "memhole"), `#!/bin/sh\nexec "${process.execPath}" "${fastScript}" "$@"\n`, { mode: 0o755 });
const runWaitStop = (ms: string) => {
  const t = Date.now();
  const r = spawnSync(process.execPath, ["hook.mjs", "stop"], { cwd: agyDir, input: "{}", encoding: "utf8", env: { ...process.env, PATH: `${fastStubBin}${delimiter}${process.env.PATH ?? ""}`, MEMHOLE_DB: waitDb, MEMHOLE_STOP_WAIT_MS: ms } });
  return { r, ms: Date.now() - t, sl: stripAnsi(runSl({ MEMHOLE_DB: waitDb }).stdout) };
};
const fast = runWaitStop("3000");
ok(fast.r.status === 0 && fast.r.stdout === "{}" && fast.ms >= 200 && fast.ms < 2500 && /^mem ✓ \d\d:\d\d$/.test(fast.sl), `stop hook waits for fast sweep (${fast.ms}ms, ${fast.sl})`);
writeFileSync(fastScript, `import { appendFileSync } from "node:fs";\nappendFileSync(process.env.MEMHOLE_DB + ".sweep-request", Date.now() + ":slow\\n");\n`);
writeFileSync(waitDb + ".sweep-worker", String(process.pid));
const slow = runWaitStop("500");
ok(slow.r.status === 0 && slow.r.stdout === "{}" && slow.ms >= 400 && slow.ms < 2500 && slow.sl === "mem: indexing", `stop hook exits at cap on slow sweep (${slow.ms}ms, ${slow.sl})`);
removeAddon("antigravity");

ok(removeAddon("pi") && removeAddon("opencode") && !existsSync(piFile) && !existsSync(ocFile) && removeAddon("pi") === false, "remove deletes both, and a second remove says it was not there");

const { HANDLE } = await import("../core/mem-handles.ts");
ok(readFileSync(new URL("../hooks/mod.ts", import.meta.url), "utf8").includes("const HANDLE = " + String(HANDLE)), "the mod reads the same @mem handles as memhole handles");
rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
console.log(failed ? `\n${failed} FAILED` : "\nALL GREEN");
process.exit(failed ? 1 : 0);
