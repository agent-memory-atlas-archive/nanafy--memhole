import { settingNumber } from "./settings.ts";

export const DEEP_K = 20;
export const NORMAL_K = 8;

export function depthK(depth: string | undefined, k: number | undefined): number {
  return k ?? (depth === "normal" ? settingNumber("normalResults", NORMAL_K) : settingNumber("deepResults", DEEP_K));
}

export const DEEP_DIRECTIVE =
  "This is ONE pass, NOT the answer.\n" +
  "RETRIEVE FIRST, JUDGE LAST — this is the rule that matters most for 'how many / which / list " +
  "all X' questions. Right now your ONLY job is to SURFACE every candidate; it is NOT to decide " +
  "which ones qualify. Do NOT filter by the qualifier in the question ('led', 'recent', 'in the " +
  "US', 'that I bought') while you search — a candidate you rule out in your head never gets " +
  "retrieved, and that is the #1 cause of missed evidence on enumeration questions: filtering " +
  "while you search quietly drops candidates you would have counted. So search for the BROAD " +
  "category — every project / trip / item / purchase the person mentions — collect them ALL, and " +
  "apply the qualifier only at the very end once they are in hand. (You can't exclude a candidate " +
  "you never retrieved, so retrieving one you later rule out is not wasted — it's how you know it " +
  "doesn't count.)\n" +
  "Then TRAVERSE, do not just rephrase — this is the widening that actually reaches buried evidence " +
  "(measured over 18 enumeration and preference questions: it surfaced 99% of the gold that one " +
  "search leaves at 42%):\n" +
  "(1) BRANCH ON WHAT YOU READ: pull the concrete ENTITIES out of the snippets above — names, events, " +
  "objects, places, dates — and search EACH one as its own query. A specific entity ('chronic sinusitis " +
  "Dr. Patel') surfaces the turn the general question ('how many doctors') buried, usually near rank 1. " +
  "Keep a FRONTIER of entities you have not searched yet, and never branch the same one twice.\n" +
  "(2) ZOOM HUBS FIRST: when a turn lists several things or says 'speaking of X, I also did Y', " +
  "memory_zoom it BEFORE searching — one zoom harvests many new entities at once, far cheaper than " +
  "many separate searches (this is what makes the traversal efficient rather than a brute-force sweep).\n" +
  "(3) WALK TIME: run sort='oldest' and sort='recent' to catch mentions a relevance search buries.\n" +
  "(4) BRANCH INTO TOOL OUTPUT LAST: tool output is a separate lane that a normal search never returns. " +
  "Once the conversation has given you handles (a file, a command, an app, an id), search them with " +
  "source='tool' and merge those hits with what you already have. PDFs from the user's notes folders are " +
  "a lane of their own too: when the question touches a document, also search source='document'.\n" +
  "CONVERGE: stop widening once a round adds no new material. Never answer after a single search.";

export function deepResponse<T>(results: T[], note?: string): { depth: "deep"; keep_going: string; results: T[] } {
  return { depth: "deep", keep_going: note ? `${note}\n${DEEP_DIRECTIVE}` : DEEP_DIRECTIVE, results };
}

export const SINCE_TOP_K = 5;

const DAY = 86_400_000;

export function sinceTopNote(today: Date, topTs: string, count: number): string {
  const day = today.toISOString().slice(0, 10);
  const top = topTs.slice(0, 10);
  const age = Math.max(0, Math.floor((today.getTime() - Date.parse(topTs)) / DAY));
  const head = `Today is ${day}. Your top hit is from ${top}, ${age} day${age === 1 ? "" : "s"} ago.`;
  if (count === 0) return `${head} Nothing on this topic came after it, so nothing has changed it since.`;
  return `${head} These ${count} hit${count === 1 ? "" : "s"} on the same topic came after it, newest first; ` +
    "in_results means the hit is already in results above. Read them with the results as a chain of decisions " +
    "in date order, and reason from that chain what is true now: what was decided, what a later turn changed, " +
    "and what still holds. The newest hit is not the truth because it is newest: a later turn can be a guess, a " +
    "question, a proposal that was declined, a change that was undone, or an agent repeating an old fact. Weigh who " +
    "said it and whether it was done or confirmed, then answer from the current state.";
}
