export const USE_FIRST_LINES = /** @type {const} */ ([
  "Before you answer a question or start a task, look its topic up in memory and read what comes back. Skip this only for a greeting or a one-word reply.",
  "Call memory_timeline with 3-8 short queries when the topic has a history (decisions, reversals, worries, where work stands), or with chat (a numeric turn id) to read only what the user typed in one chat. Call memory_search for one fact, memory_about for a file/ticket/PR, and memory_zoom with ids (up to 10) to open key hits in full.",
  "Memory holds past sessions across your agents, so the answer may already be there. Search the web or the code after memory, never before.",
]);

export const TOOL_SEARCH_LINE =
  "If memory_timeline, memory_search, memory_about or memory_zoom is not in your tool list, load it with ToolSearch first.";

export function useFirstText({ toolSearch = false, whenAvailable = false } = {}) {
  const lines = whenAvailable
    ? ["When memhole's memory tools are available: " + USE_FIRST_LINES[0], ...USE_FIRST_LINES.slice(1)]
    : [...USE_FIRST_LINES];
  if (toolSearch) lines.push(TOOL_SEARCH_LINE);
  return lines.join("\n");
}

export function codexSessionContext() {
  return [
    "mem: this Codex workspace is registered for private-folder checks. Use memory_timeline, memory_search, memory_zoom and memory_about to recall earlier work. /memhole:checkpoint reconstructs a verified handoff; /memhole:save saves a repeated workflow or rule.",
    ...USE_FIRST_LINES,
  ].join("\n") + "\n";
}
