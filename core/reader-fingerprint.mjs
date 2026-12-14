import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, posix } from "node:path";

export const READER_DIR = "core/readers";

export function installedVersionAt(root) {
  try { return String(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version ?? "dev"); } catch { return "dev"; }
}

const CODE_EXT = /\.[cm]?[jt]s$/i;
const REGEX_KEYWORDS = new Set([
  "return", "case", "throw", "delete", "void", "typeof", "yield", "await",
  "in", "instanceof", "of", "new", "else", "do", "export", "default",
]);
const CONTROL_KEYWORDS = new Set(["if", "while", "for", "with"]);
const isWord = (c) => /[\w$]/.test(c);
const isOp = (c) => /[-+*/%<>=!&|^~?.]/.test(c);
const isIdentStart = (c) => /[A-Za-z_$#]/.test(c) || c.charCodeAt(0) >= 128;
const isIdentPart = (c) => /[A-Za-z0-9_$]/.test(c) || c.charCodeAt(0) >= 128;

export function stripJsComments(src) {
  let out = "", i = 0;
  const n = src.length;
  let lineEmpty = true, needNl = false, pendingSpace = false, justSkipped = false;
  let regexAllowed = true, prevDot = false, prevIdent = "", prevPrevIdent = "";
  const parenStack = [], templateBraces = [];

  const reset = (re, dot = false) => { regexAllowed = re; prevDot = dot; prevPrevIdent = ""; prevIdent = ""; };
  const emit = (chunk) => {
    if (!chunk) return;
    const tail = out.slice(-1), head = chunk[0];
    if (needNl) { out += "\n"; needNl = false; }
    else if (pendingSpace && !lineEmpty) {
      const tight = tail === "(" || tail === "[" || out.endsWith("${") || head === ")" || head === "]" || head === "}";
      if (!tight) out += " ";
    } else if (justSkipped && !lineEmpty) {
      if ((isWord(tail) && isWord(head)) || (isOp(tail) && isOp(head))) out += " ";
    }
    out += chunk;
    lineEmpty = false; pendingSpace = false; justSkipped = false;
  };

  const scanTemplate = (start) => {
    let j = start + 1;
    while (j < n) {
      const c = src[j];
      if (c === "\\") { j += 2; continue; }
      if (c === "`") { emit(src.slice(start, j + 1)); reset(false); return j + 1; }
      if (c === "$" && src[j + 1] === "{") { emit(src.slice(start, j + 2)); templateBraces.push(0); reset(true); return j + 2; }
      j++;
    }
    emit(src.slice(start));
    return n;
  };

  if (src.startsWith("#!")) {
    const end = src.indexOf("\n");
    i = end === -1 ? n : end;
    emit(src.slice(0, i));
  }

  while (i < n) {
    const ch = src[i];
    if (ch === "\n") {
      if (!lineEmpty) { needNl = true; lineEmpty = true; }
      pendingSpace = false; justSkipped = false; i++; continue;
    }
    if (ch === " " || ch === "\t" || ch === "\f" || ch === "\v" || ch === "\uFEFF") {
      if (!lineEmpty) pendingSpace = true;
      i++; continue;
    }
    if (ch === "/") {
      const next = src[i + 1];
      if (next === "/") { i += 2; while (i < n && src[i] !== "\n") i++; justSkipped = true; continue; }
      if (next === "*") { i += 2; while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++; i = Math.min(i + 2, n); justSkipped = true; continue; }
      if (regexAllowed) {
        const start = i++;
        let inClass = false;
        while (i < n && src[i] !== "\n") {
          if (src[i] === "\\") { i += 2; continue; }
          if (src[i] === "[") inClass = true;
          else if (src[i] === "]") inClass = false;
          else if (src[i] === "/" && !inClass) { i++; break; }
          i++;
        }
        while (i < n && /[a-zA-Z]/.test(src[i])) i++;
        emit(src.slice(start, i)); reset(false); continue;
      }
      const op = next === "=" ? "/=" : "/";
      emit(op); i += op.length; reset(true); continue;
    }
    if (ch === "'" || ch === '"') {
      const start = i++;
      while (i < n && src[i] !== "\n") {
        if (src[i] === "\\") { i += 2; continue; }
        if (src[i] === ch) { i++; break; }
        i++;
      }
      emit(src.slice(start, i)); reset(false); continue;
    }
    if (ch === "`") { i = scanTemplate(i); continue; }
    if (ch === "{") {
      if (templateBraces.length) templateBraces[templateBraces.length - 1]++;
      emit("{"); i++; reset(true); continue;
    }
    if (ch === "}") {
      if (templateBraces.length) {
        if (templateBraces[templateBraces.length - 1] === 0) { templateBraces.pop(); i = scanTemplate(i); continue; }
        templateBraces[templateBraces.length - 1]--;
      }
      emit("}"); i++; reset(true); continue;
    }
    if (ch === "(") {
      parenStack.push(!prevDot && (CONTROL_KEYWORDS.has(prevIdent) || (prevPrevIdent === "for" && prevIdent === "await")));
      emit("("); i++; reset(true); continue;
    }
    if (ch === ")") { emit(")"); i++; reset(parenStack.pop() ?? false); continue; }
    if (ch === "]") { emit("]"); i++; reset(false); continue; }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const start = i++;
      while (i < n) {
        const c = src[i];
        if ((c === "e" || c === "E") && (src[i + 1] === "+" || src[i + 1] === "-")) { i += 2; continue; }
        if (/[0-9a-zA-Z_.]/.test(c)) { i++; continue; }
        break;
      }
      emit(src.slice(start, i)); reset(false); continue;
    }
    if (isIdentStart(ch)) {
      const start = i++;
      while (i < n && isIdentPart(src[i])) i++;
      const word = src.slice(start, i);
      emit(word);
      regexAllowed = !prevDot && REGEX_KEYWORDS.has(word);
      prevPrevIdent = prevDot ? "" : prevIdent;
      prevIdent = prevDot ? "" : word;
      prevDot = false;
      continue;
    }
    if ((ch === "+" && src[i + 1] === "+") || (ch === "-" && src[i + 1] === "-")) {
      emit(src.slice(i, i + 2)); i += 2; reset(false); continue;
    }
    if (ch === "!" && src[i + 1] !== "=") {
      emit("!"); i++; reset(regexAllowed); continue;
    }
    if (ch === "?" && src[i + 1] === "." && !/[0-9]/.test(src[i + 2] ?? "")) {
      emit("?."); i += 2; reset(false, true); continue;
    }
    if (ch === ".") {
      if (src[i + 1] === "." && src[i + 2] === ".") { emit("..."); i += 3; reset(true); }
      else { emit("."); i++; reset(false, true); }
      continue;
    }
    emit(ch); i++; reset(true);
  }
  return out;
}

const read = (root, rel) => {
  const text = readFileSync(join(root, rel), "utf8").replace(/\r\n/g, "\n");
  return CODE_EXT.test(rel) ? stripJsComments(text) : text;
};

const REACHES = [
  /^\s*import\s+(?!type\b)[^;]*?\bfrom\s+(["'])(\.{1,2}\/[^"']+)\1/gm,
  /^\s*export\s+(?!type\b)[^;]*?\bfrom\s+(["'])(\.{1,2}\/[^"']+)\1/gm,
  /^\s*import\s+(["'])(\.{1,2}\/[^"']+)\1/gm,
  /\bimport\(\s*(["'])(\.{1,2}\/[^"']+)\1\s*\)/g,
  /\bnew\s+URL\(\s*(["'])(\.{1,2}\/[^"']+)\1\s*,\s*import\.meta\.url\s*\)/g,
];

export function inputsOf(root, module) {
  const seen = new Set(), todo = [module];
  while (todo.length) {
    const rel = todo.pop();
    if (seen.has(rel)) continue;
    if (!existsSync(join(root, rel))) throw new Error(`${module} reaches ${rel}, which does not exist`);
    seen.add(rel);
    const text = read(root, rel);
    for (const re of REACHES) {
      for (const m of text.matchAll(re)) {
        const to = posix.join(posix.dirname(rel), m[2]);
        todo.push(m[2].endsWith("/") ? posix.join(to, "README.md") : to);
      }
    }
  }
  return [...seen].sort();
}

export function readerModules(root) {
  const out = {};
  for (const name of readdirSync(join(root, READER_DIR)).filter((n) => n.endsWith(".ts")).sort()) {
    const rel = `${READER_DIR}/${name}`;
    for (const m of read(root, rel).matchAll(/^export const \w+: Reader = \{\s*id: "([\w-]+)"/gm)) out[m[1]] = rel;
  }
  return out;
}

export function fingerprintOf(root, module) {
  const inputs = inputsOf(root, module);
  let joined = inputs.map((rel) => `${rel}\0${read(root, rel)}\0`).join("");
  if (inputs.includes("core/pdf.ts")) {
    let unpdf = "none";
    try { unpdf = String(JSON.parse(readFileSync(join(root, "node_modules", "unpdf", "package.json"), "utf8")).version); } catch {  }
    joined += `unpdf ${unpdf}`;
  }
  return `r${createHash("sha256").update(joined).digest("hex").slice(0, 16)}`;
}

/** @param {(id: string, e: Error) => void} [skipped] */
export function fingerprintsAt(root, skipped = () => {}) {
  if (!existsSync(join(root, READER_DIR))) return {};
  const out = {};
  for (const [id, module] of Object.entries(readerModules(root))) {
    try { out[id] = fingerprintOf(root, module); } catch (e) { skipped(id, e); }
  }
  return out;
}
