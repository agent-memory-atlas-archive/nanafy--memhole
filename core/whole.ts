import type { DocRow, SqliteBackend } from "./backend.ts";
import { leanReply } from "./lean-reply.ts";

type Message = Omit<DocRow, "machine"> & { chat: number; machine?: string };
export type WholeReply = { whole: true; results: Message[]; omitted: number[]; note?: string };

const MAX_BYTES = 20 * 1024;
const advice = /\b(?:you (?:had |have )?(?:told|said|suggested|recommended|mentioned|gave|provided|listed|wrote|advised|explained)|our (?:previous|earlier|last|prior)|your (?:answer|response|advice|suggestion|recommendation)|did you|you say)\b/i;

export function wholeReply(
  be: SqliteBackend, query: string, hits: DocRow[], visible: (ids: number[]) => Set<number>,
  origin: (machine: string | null) => { machine?: string }, since?: string, until?: string, note?: string,
): WholeReply {
  const sessions = new Map(be.docMeta(hits.map(h => h.id)).map(m => [m.id, m.session_id]));
  const chats = new Map<string, number>();
  const timelines = new Map<number, number[]>();
  const rows = new Map<number, Message>();
  const nearby: number[][] = [[], []];
  const add = (r: DocRow, chat: number) => {
    const { id, source, project, agent, path, ts, role, text } = r;
    rows.set(id, { id, source, project, agent, path, ts, role, text, chat, ...origin(r.machine) });
  };
  const allowed = visible(hits.map(h => h.id));
  for (const hit of hits) {
    if (!allowed.has(hit.id)) continue;
    const session = sessions.get(hit.id);
    const key = JSON.stringify([hit.path, session ?? hit.id, hit.project, hit.agent, hit.machine]);
    const chat = chats.get(key) ?? chats.size + 1;
    chats.set(key, chat);
    add(hit, chat);
    if (!session || !hit.ts) continue;
    let seq = timelines.get(chat);
    if (!seq) {
      const ids = be.sessionSeq(hit.path, session, false, true)
        .filter(t => (!since || t.ts >= since) && (!until || t.ts < until)).map(t => t.id);
      const shown = visible(ids);
      seq = ids.filter(id => shown.has(id));
      timelines.set(chat, seq);
    }
    const i = seq.indexOf(hit.id);
    if (i < 0) continue;
    const window = seq.slice(Math.max(0, i - 2), i + 3).filter(id => !rows.has(id));
    for (const r of be.hydrateDocs(window).values()) {
      if (r.project === hit.project && r.agent === hit.agent && r.machine === hit.machine && r.role === "user") add(r, chat);
    }
    for (const j of [i - 1, i + 1, i - 2, i + 2]) {
      const id = seq[j];
      if (rows.get(id)?.chat === chat) nearby[Math.abs(j - i) - 1].push(id);
    }
  }

  const seeds = hits.map(h => h.id);
  const users = [...new Set([...seeds, ...nearby.flat()])].filter(id => rows.has(id) && rows.get(id)?.role !== "assistant");
  const replies = seeds.filter(id => rows.get(id)?.role === "assistant");
  const order = !users.length ? replies : advice.test(query)
    ? [...replies.slice(0, 3), ...users.slice(0, 6), ...replies.slice(3, 5), ...users.slice(6)]
    : [...users.slice(0, 12), ...replies.slice(0, 1), ...users.slice(12)];
  const reply: WholeReply = { whole: true, results: [], omitted: [], note };
  const reserve = Buffer.byteLength(JSON.stringify(order));
  for (const id of order) {
    const row = rows.get(id)!;
    if (row.text.length <= MAX_BYTES) {
      reply.results.push(row);
      if (Buffer.byteLength(leanReply(reply)) <= MAX_BYTES - reserve) continue;
      reply.results.pop();
    }
    reply.omitted.push(id);
  }
  reply.results.sort((a, b) => (a.ts ?? "").localeCompare(b.ts ?? "") || a.id - b.id);
  return reply;
}
