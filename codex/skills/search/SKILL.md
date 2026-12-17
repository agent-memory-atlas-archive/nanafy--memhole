---
name: search
description: 'Browse past work with memhole in Codex. Use for /memhole:search, a request to browse memory hits, or a memory reference that needs expanding.'
---

# Browse memory

Use the current Codex workspace. If trusted hooks are unavailable, bind it with
`memory_setup({workspacePath: "<absolute workspace>"})` before reading memory.

For history — what was decided, tried, dropped, reversed, or worried about, or where
work stands — run `memory_timeline` with 3 to 8 short queries (one angle each), or pass
`chat` with a turn ID to read only what the user typed in that chat. For a quick browse
or single fact, run `memory_search` with the requested words, `k: 10` and `depth: "normal"`.
Show a short numbered list with each hit's date, agent, numeric ID and relevant
snippet. Respect any project, date or source filter the user gave. If the query is
missing, use text the user selected or supplied; ask for a topic if neither exists.

Expand a requested hit with `memory_zoom` (or pass `ids` to open up to 10 hits in one
call). Give its numeric ID so the user can refer to it in later messages. In clients with
trusted memhole prompt hooks, `@mem:<id>` and `@mem:"words"` insert memory context into a
prompt. If hooks are unavailable, call the corresponding zoom/search tool directly. Codex
does not provide Claude's mod pane or Zoom/Insert buttons; use chat results instead.
