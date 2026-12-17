const SHARED_KEYS = ["source", "agent", "project", "machine"] as const;

type Hit = Record<string, unknown>;

function sharedFolder(paths: string[]): string {
  let prefix = paths[0];
  for (const p of paths) while (!p.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix.slice(0, Math.max(prefix.lastIndexOf("/"), prefix.lastIndexOf("\\")) + 1);
}

function hoist(hits: Hit[]): { same: Hit; hits: Hit[] } | null {
  if (hits.length < 2) return null;
  const same: Hit = {};
  for (const k of SHARED_KEYS) {
    const v = hits[0][k];
    if (v !== undefined && hits.every((h) => h[k] === v)) same[k] = v;
  }
  const paths = hits.map((h) => h.path);
  const folder = paths.every((p): p is string => typeof p === "string") ? sharedFolder(paths) : "";
  if (folder) same.folder = folder;
  if (Object.keys(same).length === 0) return null;
  return {
    same,
    hits: hits.map((h) => {
      const out: Hit = {};
      for (const [k, v] of Object.entries(h)) {
        if (k in same && k !== "path") continue;
        out[k] = k === "path" && folder ? (v as string).slice(folder.length) : v;
      }
      return out;
    }),
  };
}

function conversations(hits: Hit[]) {
  const groups = new Map<string, Hit & { turns: unknown[][] }>();
  for (const { id, role, text, ...meta } of hits) {
    const key = JSON.stringify([meta.chat, meta.ts]);
    const group = groups.get(key) ?? { ...meta, turns: [] as unknown[][] };
    group.turns.push([id, role, text]);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export const REPLY_MAX = 48_000;

function cutTexts(value: unknown, width: number): unknown {
  const cut = (hits: Hit[]) => hits.map((h) => (typeof h.text === "string" && h.text.length > width ? { ...h, text: `${h.text.slice(0, width)}…` } : h));
  if (Array.isArray(value)) return cut(value);
  const reply = value as { results?: Hit[]; since_top?: { results: Hit[] } };
  if (!reply || typeof reply !== "object" || !Array.isArray(reply.results)) return value;
  return { ...reply, results: cut(reply.results), ...(reply.since_top ? { since_top: { ...reply.since_top, results: cut(reply.since_top.results) } } : {}) };
}

export function fittedReply(value: unknown, max = REPLY_MAX): string {
  const whole = leanReply(value);
  if (whole.length <= max) return whole;
  let fits = 0, over = max;
  while (over - fits > 1) {
    const width = (fits + over) >> 1;
    if (leanReply(cutTexts(value, width)).length <= max) fits = width; else over = width;
  }
  return leanReply(cutTexts(value, fits));
}

export function leanReply(value: unknown): string {
  let shaped = value;
  if (value && typeof value === "object" && !Array.isArray(value) && Array.isArray((value as { results?: unknown }).results)) {
    const { results, ...rest } = value as { results: Hit[]; whole?: boolean };
    const rows = rest.whole ? conversations(results) : results;
    const h = hoist(rows);
    shaped = { same_for_every_hit: h?.same, [rest.whole ? "conversations" : "results"]: h?.hits ?? rows, ...rest };
  }
  return JSON.stringify(shaped, (key, v) => (key === "identifiers" && Array.isArray(v) && v.length === 0 ? undefined : v));
}
