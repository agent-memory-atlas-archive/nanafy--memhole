import { appendFileSync, chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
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
const { ADDONS, addAddon, addonPath, addonState, agyStatusLineCommand, lastAgyStatusLineResult, removeAddon, syncAddons } = await import("../core/addons.ts");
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

const { useFirstText } = await import("../core/use-first.mjs");
const optionalReminder = useFirstText({ whenAvailable: true });

const handlers = new Map<string, (event: any, ctx?: any) => any>();
(await import(pathToFileURL(piFile).href)).default({ on: (name: string, fn: (e: any, c?: any) => any) => handlers.set(name, fn) });
ok([...handlers.keys()].sort().join() === "agent_settled,before_agent_start", `the pi add-on listens to before_agent_start and agent_settled (${[...handlers.keys()].join()})`);
const piBefore = handlers.get("before_agent_start")!;
const piOpts = { sections: {} as Record<string, string> };
const piSectionRes = piBefore({ systemPrompt: "base", systemPromptOptions: piOpts });
ok(piSectionRes === undefined && piOpts.sections.memhole === optionalReminder, "pi sets systemPromptOptions.sections.memhole without returning forceSystemPrompt");
const piForcedOpts = { sections: {}, forceSystemPrompt: "sibling prompt" };
const piForcedRes = piBefore({ systemPrompt: "base", systemPromptOptions: piForcedOpts });
piBefore({ systemPrompt: "base", systemPromptOptions: piForcedOpts });
ok(piForcedRes === undefined && piForcedOpts.forceSystemPrompt === `sibling prompt\n\n${optionalReminder}`, "pi appends once to an existing sibling forceSystemPrompt");
const piLegacyRes = piBefore({ systemPrompt: "legacy base" });
ok(piLegacyRes?.systemPrompt === `legacy base\n\n${optionalReminder}` && piBefore({ systemPrompt: piLegacyRes.systemPrompt }) === undefined, "pi falls back to returning systemPrompt on older pi and stays idempotent");
await handlers.get("agent_settled")!({ aborted: false }, {});
const piRan = await ran();
ok(piRan.join() === "index", `after a pi reply it runs memhole index (${piRan.join() || "nothing ran"})`);

const oc = (await import(pathToFileURL(ocFile).href)).default;
ok(oc?.id === "memhole" && typeof oc?.server === "function" && typeof oc?.setup === "function", `the opencode add-on exports dual V1+V2 default { id, server, setup }`);
const hooks = await oc.server({});
const v1Out = { system: ["existing"] };
await hooks["experimental.chat.system.transform"]({}, v1Out);
await hooks["experimental.chat.system.transform"]({}, v1Out);
await hooks["experimental.chat.system.transform"]({}, {});
ok(v1Out.system.length === 2 && v1Out.system[1] === optionalReminder, "opencode V1 server() appends the shared reminder once and ignores missing output.system");
await hooks.event({ event: { type: "message.updated", properties: {} } });
const early = await ran();
ok(early.length === 0, `another opencode V1 event runs nothing (${early.join() || "nothing ran"})`);
await hooks.event({ event: { type: "session.idle", properties: { sessionID: "s1" } } });
const ocRan = await ran();
ok(ocRan.join() === "index", `after an opencode V1 reply it runs memhole index (${ocRan.join() || "nothing ran"})`);
const v2Hooks = new Map<string, (event: any) => any>();
await oc.setup({ session: { hook: async (name: string, fn: (event: any) => any) => { v2Hooks.set(name, fn); } } });
await oc.setup({});
ok([...v2Hooks.keys()].sort().join() === "context,experimental.idle", `opencode V2 setup() registers context and experimental.idle (${[...v2Hooks.keys()].join()})`);
const v2Event = { system: [{ type: "text", text: "existing" }] };
await v2Hooks.get("context")!(v2Event);
await v2Hooks.get("context")!(v2Event);
await v2Hooks.get("context")!({});
ok(v2Event.system.length === 2 && v2Event.system[1]?.type === "text" && v2Event.system[1]?.text === optionalReminder, "opencode V2 context hook appends one SystemPart and ignores missing event.system");
await v2Hooks.get("experimental.idle")!({ sessionID: "s1", background: [] });
const ocV2Ran = await ran();
ok(ocV2Ran.join() === "index", `after an opencode V2 idle event it runs memhole index (${ocV2Ran.join() || "nothing ran"})`);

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
ok(readFileSync(join(agyDir, "rules", "AGENTS.md"), "utf8").includes(useFirstText()), "it carries the shared memory reminder as an always-on rule");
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
const unchangedMtime = statSync(agySettings).mtimeMs;
addAddon("antigravity");
const unchanged = readAgySettings();
ok(lastAgyStatusLineResult() === "unchanged" && statSync(agySettings).mtimeMs === unchangedMtime && unchanged.statusLine?.enabled === false && unchanged.statusLine?.padding === 1,
  "re-adding does zero writes and preserves user tweaks when memhole statusLine already matches");
writeFileSync(agySettings, JSON.stringify({ ...wiredSettings, statusLine: { ...wiredSettings.statusLine, type: "legacy", command: `node "${slScript}"` } }, null, 2) + "\n");
addAddon("antigravity");
const upgraded = readAgySettings();
ok(lastAgyStatusLineResult() === "updated" && upgraded.statusLine?.type === "command" && upgraded.statusLine?.command === agyStatusLineCommand() && upgraded.statusLine?.enabled === false && upgraded.statusLine?.padding === 1,
  "re-adding repairs outdated memhole statusLine while preserving user tweaks");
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

writeFileSync(agySettings, JSON.stringify({ theme: "dark" }, null, 2) + "\n");
addAddon("pi"); addAddon("opencode"); addAddon("antigravity");
const foreignFile = join(agyDir, "custom-note.txt");
writeFileSync(foreignFile, "keep me\n");
writeFileSync(piFile, "// Written by memhole hooks add pi\n// stale\n");
writeFileSync(ocFile, "// Written by memhole hooks add opencode\n// stale\n");
writeFileSync(join(agyDir, "rules", "AGENTS.md"), "<!-- stale -->\n");
writeFileSync(agySettings, JSON.stringify({ theme: "dark", statusLine: { type: "legacy", command: `node "${slScript}"`, enabled: true } }, null, 2) + "\n");
const synced1 = syncAddons();
ok(synced1.updated.map((r) => r.agent).sort().join() === "antigravity,opencode,pi" && synced1.failed.length === 0
  && readFileSync(piFile, "utf8") === ADDONS.pi.files["memhole.js"]
  && readFileSync(ocFile, "utf8") === ADDONS.opencode.files["memhole.js"]
  && readFileSync(join(agyDir, "rules", "AGENTS.md"), "utf8") === ADDONS.antigravity.files["rules/AGENTS.md"]
  && readAgySettings().statusLine?.command === agyStatusLineCommand() && readAgySettings().statusLine?.type === "command"
  && readFileSync(foreignFile, "utf8") === "keep me\n",
  "syncAddons updates stale pi/opencode/antigravity files, repairs outdated agy statusLine, and keeps foreign files untouched");

const managedPaths = [piFile, ocFile, agySettings, ...Object.keys(ADDONS.antigravity.files).map((f) => join(agyDir, f)), join(agyDir, "skills", "checkpoint", "SKILL.md")];
const beforeMtimes = managedPaths.map((p) => statSync(p).mtimeMs);
await new Promise((r) => setTimeout(r, 25));
const synced2 = syncAddons();
const afterMtimes = managedPaths.map((p) => statSync(p).mtimeMs);
ok(synced2.updated.length === 0 && synced2.current.map((r) => r.agent).sort().join() === "antigravity,opencode,pi"
  && beforeMtimes.every((t, i) => t === afterMtimes[i]),
  "repeat syncAddons reports current and performs zero writes (mtimeMs unchanged on all files + settings.json)");

writeFileSync(agySettings, JSON.stringify({ theme: "dark" }, null, 2) + "\n");
const syncedNoBar = syncAddons();
ok(syncedNoBar.failed.length === 0 && readAgySettings().statusLine === undefined, "syncAddons does not resurrect a user-deleted agy statusLine");

const agentsPath = join(agyDir, "rules", "AGENTS.md");
rmSync(agentsPath); mkdirSync(agentsPath);
const syncedFail = syncAddons();
const rulesTmp = readdirSync(join(agyDir, "rules")).filter((f) => f.endsWith(".tmp"));
ok(syncedFail.failed.length === 1 && syncedFail.failed[0].agent === "antigravity" && rulesTmp.length === 0 && existsSync(join(agyDir, "hook.mjs")),
  "mid-sync failure reports failed agent, cleans up temp files, and leaves sibling files intact");
rmdirSync(agentsPath);
const syncedRecover = syncAddons();
ok(syncedRecover.failed.length === 0 && syncedRecover.updated.some((r) => r.agent === "antigravity") && readFileSync(agentsPath, "utf8") === ADDONS.antigravity.files["rules/AGENTS.md"],
  "rerun after fixing failure converges cleanly");

rmSync(piFile); mkdirSync(piFile);
writeFileSync(ocFile, "// Written by memhole hooks add opencode\n// stale again\n");
const syncedOneBad = syncAddons();
ok(syncedOneBad.failed.length === 1 && syncedOneBad.failed[0].agent === "pi" && syncedOneBad.updated.some((r) => r.agent === "opencode") && readFileSync(ocFile, "utf8") === ADDONS.opencode.files["memhole.js"],
  "broken main file fails only that agent and still syncs remaining agents");
rmdirSync(piFile); addAddon("pi");

rmSync(slScript); rmSync(agySettings); mkdirSync(agySettings);
const syncedBarFail = syncAddons();
ok(syncedBarFail.failed.some((r) => r.agent === "antigravity") && !existsSync(slScript),
  "failed first status-line upgrade (unwritable settings) reports failure and defers statusline.mjs");
rmdirSync(agySettings);
writeFileSync(agySettings, "{ not valid json");
const syncedBarInvalid = syncAddons();
ok(syncedBarInvalid.failed.length === 0 && !existsSync(slScript),
  "first status-line upgrade with invalid settings.json defers statusline.mjs");
writeFileSync(agySettings, JSON.stringify({ theme: "dark" }, null, 2) + "\n");
rmSync(agentsPath); mkdirSync(agentsPath);
const syncedBarMidFail = syncAddons();
ok(syncedBarMidFail.failed.some((r) => r.agent === "antigravity") && !existsSync(slScript),
  "first status-line upgrade failing on a sibling file defers statusline.mjs");
rmdirSync(agentsPath);
const syncedBarRetry = syncAddons();
ok(syncedBarRetry.failed.length === 0 && syncedBarRetry.updated.some((r) => r.agent === "antigravity") && existsSync(slScript) && readAgySettings().statusLine?.command === agyStatusLineCommand(),
  "retry after all first-upgrade blockers clear installs statusline.mjs and wires statusLine");

const realPi = join(work, "dotfiles-pi.js");
writeFileSync(realPi, "// Written by memhole hooks add pi\n// stale dotfile\n");
rmSync(piFile);
let canSymlink = true;
try { symlinkSync(realPi, piFile, "file"); } catch { canSymlink = false; }
if (canSymlink) {
  const syncedLink = syncAddons();
  ok(syncedLink.failed.length === 0 && lstatSync(piFile).isSymbolicLink() && readFileSync(realPi, "utf8") === ADDONS.pi.files["memhole.js"],
    "syncAddons updates symlinked target in place and preserves the symlink");
  rmSync(realPi);
  let linkErr = "";
  try { addAddon("pi"); } catch (e) { linkErr = (e as Error).message; }
  ok(/broken symlink/.test(linkErr) && lstatSync(piFile).isSymbolicLink(),
    "addAddon refuses to overwrite a dangling symlink");
  rmSync(piFile);
  rmSync(agentsPath);
  symlinkSync(join(work, "missing-agents.md"), agentsPath, "file");
  const syncedDangling = syncAddons();
  ok(syncedDangling.failed.some((r) => r.agent === "antigravity" && /broken symlink/.test(r.error)) && lstatSync(agentsPath).isSymbolicLink(),
    "syncAddons fails cleanly on a dangling symlink without destroying the symlink");
  rmSync(agentsPath);
  syncAddons();
}
addAddon("pi");

if (process.platform !== "win32") {
  writeFileSync(agySettings, JSON.stringify({ theme: "dark", statusLine: { type: "legacy", command: `node "${slScript}"`, enabled: true } }, null, 2) + "\n");
  chmodSync(agySettings, 0o600);
  syncAddons();
  ok((statSync(agySettings).mode & 0o777) === 0o600, "atomic settings update preserves 0600 permissions on POSIX");
}

rmSync(foreignFile);
removeAddon("antigravity"); removeAddon("opencode");
writeFileSync(piFile, "// user-owned extension\n");
const syncedSkip = syncAddons();
ok(syncedSkip.skipped.find((r) => r.agent === "pi")?.reason === "other"
  && syncedSkip.skipped.find((r) => r.agent === "opencode")?.reason === "off"
  && syncedSkip.skipped.find((r) => r.agent === "antigravity")?.reason === "off"
  && readFileSync(piFile, "utf8") === "// user-owned extension\n",
  "syncAddons skips off and foreign add-ons without touching them");
rmSync(piFile);
ok(addAddon("pi") === piFile && addAddon("opencode") === ocFile, "re-add restores pi and opencode before cleanup check");
ok(removeAddon("pi") && removeAddon("opencode") && !existsSync(piFile) && !existsSync(ocFile) && removeAddon("pi") === false, "remove deletes both, and a second remove says it was not there");

const { HANDLE } = await import("../core/mem-handles.ts");
ok(readFileSync(new URL("../hooks/mod.ts", import.meta.url), "utf8").includes("const HANDLE = " + String(HANDLE)), "the mod reads the same @mem handles as memhole handles");
rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
console.log(failed ? `\n${failed} FAILED` : "\nALL GREEN");
process.exit(failed ? 1 : 0);
