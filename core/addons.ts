import { cpSync, existsSync, mkdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { getConfig } from "./config.ts";
import { renameRetrying } from "./rename.mjs";

const MARK = "// Written by memhole hooks add";

const RUN = `function index() {
  let ok = true;
  try {
    if (process.platform === "win32") {
      const r = spawnSync('start "" /b memhole index', { shell: true, stdio: "ignore", windowsHide: true, timeout: 5000 });
      ok = !r.error && r.status === 0;
    } else {
      const c = spawn("memhole", ["index"], { detached: true, stdio: "ignore" });
      c.on("error", () => { ok = false; });
      c.unref();
    }
  } catch { ok = false; }
  return () => ok;
}`;

const SWEEP_STATE_HELPERS = `const envVal = (name, old) => process.env[name] || process.env[old] || "";
const homePath = (p) => (p === "~" || /^~[\\\\/]/.test(p) ? join(homedir(), p.slice(1)) : p);

function indexPath() {
  const explicit = envVal("MEMHOLE_DB", "MEMORY_DB");
  if (explicit) return explicit;
  const envHome = envVal("MEMHOLE_HOME", "MEMORY_SEARCH_HOME");
  const before = join(homedir(), ".memory-search");
  const home = envHome || (existsSync(before) ? before : join(homedir(), ".memhole"));
  const cfgPath = envVal("MEMHOLE_CONFIG", "MEMORY_SEARCH_CONFIG") || join(home, "config.json");
  try {
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
    if (cfg && typeof cfg === "object" && !Array.isArray(cfg) && typeof cfg.dbPath === "string" && cfg.dbPath) {
      return homePath(cfg.dbPath);
    }
  } catch {}
  return join(home, "memory.db");
}

function readTrim(p) {
  try { return readFileSync(p, "utf8").trim(); } catch { return ""; }
}

function lastLine(p) {
  let fd;
  try {
    fd = openSync(p, "r");
    const size = fstatSync(fd).size;
    if (!size) return "";
    const n = Math.min(size, 512);
    const buf = Buffer.alloc(n);
    readSync(fd, buf, 0, n, size - n);
    return buf.toString("utf8").trim().split(/\\r?\\n/).at(-1) || "";
  } catch { return ""; } finally {
    if (fd !== undefined) try { closeSync(fd); } catch {}
  }
}`;

const AGY_HOOK = `${MARK} antigravity; memhole hooks remove antigravity deletes this folder.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";

${RUN}

${SWEEP_STATE_HELPERS}

// agy redraws statusLine on state transitions (working -> idle), not on an idle timer. Waiting briefly lets fast
// sweeps write .sweep-done before Stop returns, staying well under hooks.json's 10s Stop timeout.
async function waitBrief(db, prevReq, startedAt, launched) {
  const raw = (process.env.MEMHOLE_STOP_WAIT_MS ?? "").trim();
  const parsed = raw ? Number(raw) : 8000;
  const maxMs = Number.isFinite(parsed) ? Math.min(Math.max(0, parsed), 10000) : 8000;
  if (!(maxMs > 0) || !existsSync(db) || !launched()) return;
  const deadline = startedAt + maxMs;
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  let seenNew = false;
  while (Date.now() < deadline && launched()) {
    const req = lastLine(db + ".sweep-request");
    if (req && req !== prevReq) seenNew = true;
    if (seenNew) {
      const done = readTrim(db + ".sweep-done");
      const failed = readTrim(db + ".sweep-failed").split(/\\s+/)[0] || "";
      if (done === req || failed === req) return;
    } else if (Date.now() - startedAt >= 1200) {
      return;
    }
    const left = deadline - Date.now();
    if (left <= 0) return;
    await delay(Math.min(150, left));
  }
}

// What a memhole command printed, or "" when its first line is not its own name, as an older memhole's search is.
function said(command, input, timeout) {
  const r = spawnSync("memhole " + command, { shell: true, input, encoding: "utf8", windowsHide: true, timeout });
  const [head, ...rest] = r.status === 0 ? String(r.stdout).trim().split(/\\r?\\n/) : [];
  return head === "memhole " + command ? rest.join("\\n").trim() : "";
}
const note = (text) => ({ injectSteps: [{ systemMessage: { systemMessage: text } }] });
const hash = (text) => createHash("sha256").update(text).digest("hex");
// agy gives every hook and tool server of the plugin this folder, and only the hooks the chat's id. memory_forget
// reads here which chat has a turn running, and seals a chat here (core/agy-forget.ts).
const data = process.env.PLUGIN_DATA || "";
const chatOf = (hook) => String(process.env.ANTIGRAVITY_CONVERSATION_ID || hook.conversationId || "");
const isId = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
function turn(chat, open) {
  if (!data || !isId(chat)) return;
  mkdirSync(join(data, "turns"), { recursive: true });
  writeFileSync(join(data, "turns", chat), JSON.stringify({ open, at: new Date().toISOString() }));
}
const sealed = (chat) => !!data && isId(chat) && existsSync(join(data, "sealed", chat));
// agy writes a CHECKPOINT step to the chat's log when it compacts the chat. This reads only what the log gained since
// the last look, kept in the data folder, which sits at <agy home>/plugin_data/<plugin> beside brain/.
function compactedSince(chat) {
  if (!data || !isId(chat)) return false;
  const log = join(dirname(dirname(data)), "brain", chat, ".system_generated", "logs", "transcript_full.jsonl");
  const mark = join(data, "compact", chat);
  let from = 0, size = 0;
  try { from = Number(readFileSync(mark, "utf8")) || 0; } catch {}
  try { size = statSync(log).size; } catch { return false; }
  if (size < from) from = 0;
  let found = false;
  if (size > from) {
    const fd = openSync(log, "r");
    try {
      const buf = Buffer.alloc(size - from);
      readSync(fd, buf, 0, buf.length, from);
      found = /"type":\\s*"CHECKPOINT"/.test(buf.toString("utf8"));
    } finally { closeSync(fd); }
  }
  mkdirSync(join(data, "compact"), { recursive: true });
  writeFileSync(mark, String(size));
  return found;
}

let input = "";
try { input = readFileSync(0, "utf8"); } catch {}
let out = {};
try {
  if (process.argv[2] === "start") {
    const text = said("recap", input, 15000);
    if (text) out = note("memhole, from earlier chats in this folder:\\n" + text);
  } else if (process.argv[2] === "turn") {
    const hook = JSON.parse(input || "{}");
    const chat = chatOf(hook);
    // A forgotten chat ends every turn before the model is called, as Claude Code's seal refuses every prompt.
    if (sealed(chat)) {
      out = { injectSteps: [{ errorMessage: { userMessage: "This chat is forgotten and sealed. Start a new agy chat to keep working." } }], terminationBehavior: "terminate" };
      process.stdout.write(JSON.stringify(out));
      process.exit(0);
    }
    turn(chat, true);
    // agy calls this before every model call of a turn and keeps what it adds, so a prompt's handles are added once.
    const prompt = String(hook.lastUserInput ?? "");
    if (prompt.includes("@mem:")) {
      const dir = join(tmpdir(), "memhole-agy");
      const mark = join(dir, hash(String(hook.conversationId ?? "")));
      let last = "";
      try { last = readFileSync(mark, "utf8"); } catch {}
      if (last !== hash(prompt)) {
        mkdirSync(dir, { recursive: true });
        writeFileSync(mark, hash(prompt));
        const text = said("handles", input, 80000);
        if (text) out = note(text);
      }
    }
    // After a compaction, the searches it dropped come back once, as Claude Code's compaction hook adds them.
    if (compactedSince(chat)) {
      const text = said("compacted", JSON.stringify({ conversationId: chat }), 15000);
      if (text) out = { injectSteps: [...(out.injectSteps ?? []), ...note(text).injectSteps] };
    }
  } else if (process.argv[2] === "stop") {
    try { turn(chatOf(JSON.parse(input || "{}")), false); } catch {}
    const db = indexPath();
    const prevReq = lastLine(db + ".sweep-request");
    const startedAt = Date.now();
    const launched = index();
    await waitBrief(db, prevReq, startedAt, launched);
  }
} catch {}
process.stdout.write(JSON.stringify(out));
`;

const AGY_STATUSLINE = `${MARK} antigravity; memhole hooks remove antigravity deletes this folder.
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

process.stdout.on("error", () => {});

${SWEEP_STATE_HELPERS}

function workerAlive(p) {
  const pid = Number(readTrim(p).match(/^(?:pid\\s+)?(\\d+)/)?.[1] ?? 0);
  if (!Number.isSafeInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); } catch (e) { if (e?.code !== "EPERM") return false; }
  try { return Date.now() - statSync(p).mtimeMs < 5 * 60 * 1000; } catch { return false; }
}

const tokMs = (tok) => Number(String(tok || "").split(":")[0]) || 0;
function hhmm(ms) {
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

async function readWidth() {
  let w = parseInt(process.env.COLUMNS || "", 10) || 0;
  if (!process.stdin.isTTY) {
    const raw = await new Promise((resolve) => {
      let buf = "", done = false;
      const finish = () => { if (done) return; done = true; clearTimeout(t); process.stdin.destroy(); resolve(buf); };
      const t = setTimeout(finish, 50);
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (c) => { buf += c; if (buf.length > 65536) finish(); });
      process.stdin.on("end", finish);
      process.stdin.on("error", finish);
      process.stdin.resume();
    });
    try {
      const n = Number(JSON.parse(raw)?.terminal_width);
      if (Number.isFinite(n) && n > 0) w = Math.floor(n);
    } catch {}
  }
  return Math.min(w, 500);
}

try {
  const db = indexPath();
  const req = lastLine(db + ".sweep-request");
  const done = readTrim(db + ".sweep-done");
  const failed = readTrim(db + ".sweep-failed").split(/\\s+/)[0] || "";
  let line = "";
  if (req || done) {
    let doneAt = tokMs(done);
    try { doneAt = statSync(db + ".sweep-done").mtimeMs; } catch {}
    if (req && req === done) {
      line = "\\x1b[38;5;114mmem \\u2713 " + hhmm(doneAt) + "\\x1b[0m";
    } else if (failed && (req ? failed === req : tokMs(failed) > tokMs(done))) {
      line = "\\x1b[38;5;203mmem: index failed\\x1b[0m";
    } else if (req && (workerAlive(db + ".sweep-worker") || ((Date.now() - tokMs(req)) >= 0 && Date.now() - tokMs(req) < 120_000))) {
      line = "\\x1b[38;5;221mmem: indexing\\x1b[0m";
    } else if (done) {
      line = "\\x1b[38;5;245mmem \\u2713 " + hhmm(doneAt) + "\\x1b[0m";
    }
  }
  if (line) {
    const w = await readWidth();
    const vis = line.replace(/\\x1b\\[[0-9;]*m/g, "").length;
    process.stdout.write((w > vis ? " ".repeat(w - vis) : "") + line + "\\n");
  }
} catch {}
`;

const USE_FIRST_TEXT = [
  "Before you answer a question or start a task, call the memory_search tool on its topic and read the hits. Skip this only for a greeting or a one-word reply.",
  "Memory holds every past session, so the answer may already be there. Search the web or the code after memory, never before.",
].join("\n");
export const AGY_PANE_TEXT = "When the person asks what they keep repeating, or for their saved skills and rules, offer [memhole repeats](sidecar://memhole/pane/), which lists the drafts with Save and No, and what is in use.";

const MARK_MD = "<!-- Written by memhole hooks add antigravity; memhole hooks remove antigravity deletes it. -->";

const SKILLS = new URL("../skills/", import.meta.url);

type Addon = { dir: () => string; main: string; files: Record<string, string>; skills?: true };

export const ADDONS: Record<"pi" | "opencode" | "antigravity", Addon> = {
  pi: {
    dir: () => join(getConfig().piHome, "extensions"),
    main: "memhole.js",
    files: { "memhole.js": `${MARK} pi; memhole hooks remove pi deletes it.
// After each reply, memhole indexes this chat and syncs. agent_settled fires once pi has stopped for good,
// after its retries and follow-ups (docs/extensions.md, "agent_start / agent_end / agent_before_settle / agent_settled").
import { spawn, spawnSync } from "node:child_process";

${RUN}

export default function (pi) {
  pi.on("agent_settled", () => index());
}
` },
  },
  opencode: {
    dir: () => join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "opencode", "plugins"),
    main: "memhole.js",
    files: { "memhole.js": `${MARK} opencode; memhole hooks remove opencode deletes it.
// After each reply, memhole indexes this chat and syncs. session.idle fires when a session's run ends
// (packages/opencode/src/session/status.ts).
import { spawn, spawnSync } from "node:child_process";

${RUN}

export const MemholePlugin = async () => ({
  event: async ({ event }) => {
    if (event.type === "session.idle") index();
  },
});
` },
  },
  antigravity: {
    dir: () => join(dirname(getConfig().antigravityHome), "config", "plugins", "memhole"),
    main: "hook.mjs",
    skills: true,
    files: {
      "plugin.json": JSON.stringify({ name: "memhole", displayName: "memhole", version: "1.0.0",
        description: "Search your coding-agent chats with memhole, see the last chat as one starts, and index after every reply." }, null, 2) + "\n",
      "mcp_config.json": JSON.stringify({ mcpServers: { memhole: { command: "memhole", args: ["mcp"], env: { MEMHOLE_SAVE_FOR: "antigravity" } } } }, null, 2) + "\n",
      "hooks.json": JSON.stringify({ memhole: {
        SessionStart: [{ type: "command", command: "node ./hook.mjs start", timeout: 20 }],
        PreInvocation: [{ type: "command", command: "node ./hook.mjs turn", timeout: 90 }],
        Stop: [{ type: "command", command: "node ./hook.mjs stop", timeout: 15 }],
      } }, null, 2) + "\n",
      "hook.mjs": AGY_HOOK,
      "statusline.mjs": AGY_STATUSLINE,
      "sidecars/pane/sidecar.json": JSON.stringify({ command: "memhole", args: ["pane"], env: { MEMHOLE_SAVE_FOR: "antigravity" },
        restart_policy: "always", display_name: "memhole repeats", has_web_ui: true,
        description: "What you keep asking across chats, as drafts to save as a skill or a rule, and the skills and rules in use.",
        ui_config: { display_name: "memhole repeats", views: [{ path: "/", entrypoint: "SIDECAR_UI_ENTRYPOINT_AUX_PANE", title: "memhole repeats" }] } }, null, 2) + "\n",
      "rules/AGENTS.md": `${MARK_MD}

${USE_FIRST_TEXT}

${AGY_PANE_TEXT}
`,
    },
  },
};

export type AddonAgent = keyof typeof ADDONS;
export const isAddonAgent = (a: string): a is AddonAgent => Object.hasOwn(ADDONS, a);
export const addonPath = (agent: AddonAgent) => join(ADDONS[agent].dir(), ADDONS[agent].main);

export function addonState(agent: AddonAgent): "on" | "off" | "other" {
  const file = addonPath(agent);
  if (!existsSync(file)) return "off";
  return readFileSync(file, "utf8").startsWith(MARK) ? "on" : "other";
}

export type AgyStatusLineResult = "wired" | "updated" | "custom" | "invalid-json" | "unwritable" | "removed" | "none";

const normPath = (p: string) => {
  const s = p.replace(/\\/g, "/");
  return process.platform === "win32" ? s.toLowerCase() : s;
};

export function agyStatusLineCommand(file = join(ADDONS.antigravity.dir(), "statusline.mjs")): string {
  return process.platform === "win32"
    ? `node "${file.replace(/"/g, "")}"`
    : `node '${file.replace(/'/g, "'\\''")}'`;
}

function ownsAgyStatusLine(entry: unknown, file: string): boolean {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  const cmd = (entry as { command?: unknown }).command;
  if (typeof cmd !== "string") return false;
  const m = cmd.trim().match(/^node\s+(.+)$/i);
  if (!m) return false;
  let target = m[1].trim();
  if ((target.startsWith('"') && target.endsWith('"')) || (target.startsWith("'") && target.endsWith("'"))) {
    target = target.slice(1, -1).replace(/'\\''/g, "'");
  }
  return normPath(target) === normPath(file);
}

function writeSettingsAtomic(path: string, data: Record<string, unknown>): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
    renameRetrying(tmp, path);
  } catch (e) {
    try { rmSync(tmp, { force: true }); } catch {}
    throw e;
  }
}

let lastAgyStatus: AgyStatusLineResult = "none";
export const lastAgyStatusLineResult = (): AgyStatusLineResult => lastAgyStatus;

function wireAgyStatusLine(): AgyStatusLineResult {
  const settingsPath = join(getConfig().antigravityHome, "settings.json");
  const file = join(ADDONS.antigravity.dir(), "statusline.mjs");
  const command = agyStatusLineCommand(file);
  let settings: Record<string, unknown> = {};
  if (existsSync(settingsPath)) {
    try {
      const parsed = JSON.parse(readFileSync(settingsPath, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "invalid-json";
      settings = parsed as Record<string, unknown>;
    } catch {
      return "invalid-json";
    }
  }
  const existing = settings.statusLine;
  if (existing === undefined) {
    settings.statusLine = { type: "command", command, enabled: true, stack_with_default: true };
    try { writeSettingsAtomic(settingsPath, settings); return "wired"; } catch { return "unwritable"; }
  }
  if (ownsAgyStatusLine(existing, file)) {
    settings.statusLine = { ...(existing as Record<string, unknown>), type: "command", command };
    try { writeSettingsAtomic(settingsPath, settings); return "updated"; } catch { return "unwritable"; }
  }
  return "custom";
}

function unwireAgyStatusLine(): AgyStatusLineResult {
  const settingsPath = join(getConfig().antigravityHome, "settings.json");
  if (!existsSync(settingsPath)) return "none";
  const file = join(ADDONS.antigravity.dir(), "statusline.mjs");
  let settings: Record<string, unknown>;
  try {
    const parsed = JSON.parse(readFileSync(settingsPath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "invalid-json";
    settings = parsed as Record<string, unknown>;
  } catch {
    return "invalid-json";
  }
  if (settings.statusLine === undefined) return "none";
  if (!ownsAgyStatusLine(settings.statusLine, file)) return "custom";
  delete settings.statusLine;
  try { writeSettingsAtomic(settingsPath, settings); return "removed"; } catch { return "unwritable"; }
}

export function addAddon(agent: AddonAgent): string {
  const file = addonPath(agent);
  if (addonState(agent) === "other") throw new Error(`${file} is a file memhole did not write; move it, then run memhole hooks add ${agent} again`);
  mkdirSync(ADDONS[agent].dir(), { recursive: true });
  for (const [name, text] of Object.entries(ADDONS[agent].files)) {
    mkdirSync(dirname(join(ADDONS[agent].dir(), name)), { recursive: true });
    writeFileSync(join(ADDONS[agent].dir(), name), text);
  }
  if (ADDONS[agent].skills && existsSync(SKILLS)) cpSync(SKILLS, join(ADDONS[agent].dir(), "skills"), { recursive: true, force: true });
  if (agent === "antigravity") lastAgyStatus = wireAgyStatusLine();
  return file;
}

export function removeAddon(agent: AddonAgent): boolean {
  const state = addonState(agent);
  if (state === "other") throw new Error(`${addonPath(agent)} is a file memhole did not write, so it stays`);
  if (state === "off") {
    if (agent === "antigravity") {
      lastAgyStatus = unwireAgyStatusLine();
      return lastAgyStatus === "removed";
    }
    return false;
  }
  for (const name of Object.keys(ADDONS[agent].files)) rmSync(join(ADDONS[agent].dir(), name), { force: true });
  for (const name of Object.keys(ADDONS[agent].files)) {
    for (let dir = dirname(name); dir !== "."; dir = dirname(dir)) { try { rmdirSync(join(ADDONS[agent].dir(), dir)); } catch { break; } }
  }
  if (ADDONS[agent].skills) rmSync(join(ADDONS[agent].dir(), "skills"), { recursive: true, force: true });
  if (agent === "antigravity") {
    try { rmdirSync(ADDONS[agent].dir()); } catch {}
    lastAgyStatus = unwireAgyStatusLine();
  }
  return true;
}
