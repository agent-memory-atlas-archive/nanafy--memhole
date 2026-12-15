<p align="center">
  <a href="https://memhole.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
      <img alt="memhole. Your coding agents' memory, with receipts. Search for Claude Code, Codex, pi and opencode." src="docs/assets/banner-light.png" width="760">
    </picture>
  </a>
</p>

<h2 align="center">Stop writing handoff notes.</h2>

<p align="center">
  <a href="https://github.com/nanafy/memhole/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/nanafy/memhole?style=flat&color=FF8F3F"></a>
  <a href="https://www.npmjs.com/package/memhole"><img alt="npm version" src="https://img.shields.io/npm/v/memhole?color=FF8F3F"></a>
</p>

<p align="center">
  Close Claude Code. Open a fresh Codex chat. Ask <b>“What did we try, why did it fail, and what should I run next?”</b>
</p>

<p align="center">
  memhole indexes your chats on your machine. When a summary drops the reason you ruled
  something out, your agent can pull up the original conversation, right down to the exact words and date.
</p>

<p align="center">
  <a href="#the-scoreboard"><b>Built solo. Beat MemPalace on accuracy with 36% fewer reader tokens.</b></a>
  <br>
  <a href="docs/BENCHMARKS.md#memhole-vs-mempalace">436/450 on our LongMemEval sample · Best run with an answer checker</a>
</p>

<p align="center">
  <img alt="Real Claude Code in a new chat, asked: we looked at some library for search ages ago and dropped it, what was it called and why? memhole answers: Trieline, a fuzzy-search library, tried on 2026-09-11 and dropped the same day, because its index was too heavy for one server." src="docs/assets/clips/forgot-the-name.gif" width="600">
</p>

## Set it up

```bash
claude plugin marketplace add nanafy/memhole
claude plugin install memhole@nanafy
```

That's it. The first start takes a few minutes to grab its models. Then it indexes every chat you
already had, and keeps up after every reply. Needs Node 22+.

<details>
<summary>Codex</summary>

```bash
codex plugin marketplace add nanafy/memhole
codex plugin add memhole@nanafy
```

Then open `/hooks` and trust memhole's hooks so it keeps indexing while you chat.

</details>

## Try this in a fresh chat

> Pick up where we left off. Check the branch against our last chat. Show me the last
> failing test, the exact command to rerun it, and the fixes we already ruled out.

With the hooks enabled, Claude Code and Codex start with a timeline of the previous session.
The checkpoint skill checks the current branch and working tree against that history.
If the chat gets compacted, the hooks bring back references to earlier searches.

## What if two chats disagree?

On Monday you picked Redis. On Tuesday you rolled back to SQLite. On Wednesday
someone asked, “Should we try Redis again?” **SQLite is still the decision.**

In deep search, memhole looks for later messages about the strongest match.
Your agent can open the original turns, see who said what and check which changes
you actually made. A newer question doesn't override an earlier decision.

**When the facts changed, memhole missed once. MemPalace missed 15 times.**
We asked 13 [LongMemEval questions](docs/BENCHMARKS.md#inside-run-2-the-highest-of-four)
across different chat histories, giving us 24 cases. We ran each case three times.
The chart compares our best run using an experimental answer checker with MemPalace's archived run.

![LongMemEval results by question type. On updated facts, memhole answered 71 of 72 correctly and MemPalace answered 57. The memhole reader used 27.6% fewer tokens on those questions.](docs/assets/by-question.png)

[In real coding chats](docs/BENCHMARKS.md#four-tools-each-through-its-own-mcp-server),
memhole also got all seven reversed decisions right on all three passes.

## See it work

Real Claude Code and Codex on a demo chat history, sped up. Every one is a brand new chat.

**Same bug is back.** It finds the day you hit it, what caused it and how you fixed it.

<img alt="Asked whether we hit the payments webhook ECONNRESET before, it answers: yes, on 2026-09-19, with the cause and the fix." src="docs/assets/clips/same-bug-again.gif" width="600">

**Fixed it in Codex, ask Claude Code.** They all search the same memory.

<img alt="First real Codex: image uploads over 1 MB failed with a 413, client_max_body_size 20m on /uploads fixed it, and Codex writes the commit message. Then a new Claude Code chat asks how we fixed the 413 and answers: you fixed it today in a Codex session, with the same fix." src="docs/assets/clips/fixed-in-codex.gif" width="600">

**Catch a change of plan.** Last time you cooked the broth for 90 minutes. Next time you wanted 100.

<img alt="Asked how long the ramen broth cooked last time, it answers: 90 minutes on 22 November, and you said next time 100 minutes." src="docs/assets/clips/not-just-code.gif" width="600">

**Pick up a project after a break.** Ask what you finished and what’s still open.

<img alt="Asked where did we leave off, it recaps the last session and the next steps." src="docs/assets/clips/new-chat-picks-up.gif" width="600">

**It learns your habits.** Ask for the same thing in every chat and it offers to make it a rule.

<img alt="The repeats command lists tests and lint before commit, asked in 11 chats, and offers to save it as a rule." src="docs/assets/clips/learns-your-habits.gif" width="600">

**It saves itself.** After every reply the footer says indexing, then a tick. You don't do anything.

<img alt="The footer of Claude Code changes from mem: indexing to mem with a tick and the time, right after the reply." src="docs/assets/clips/saves-itself.gif" width="600">

## Use it

Ask for the original message and what changed afterward. You can check the answer against the source.

| When | Ask your agent |
|---|---|
| You're back after a week | "Where did we leave off on the checkout page?" |
| The same bug is back | "How did we fix the webhook ECONNRESET last time?" |
| You can't remember why | "What did we try first, and why did we drop it?" |
| You forgot what it was called | "What was that PDF library we looked at a while back?" |
| You fixed it in another project | "Didn't we fix dropped connections like this in the other repo?" |
| You fixed it in another agent | "How did we fix the 413 in Codex?" |
| A long chat got compacted | "What did we decide earlier in this chat about the cache?" |
| You changed your mind | "What's the latest we decided about the rate limits?" |

### What can one search find?

[![On LongMemEval-S, memhole found 888 of 896 marked messages in one search per history.](docs/assets/one-search.png)](docs/BENCHMARKS.md#whole-messages-on-longmemeval-s)

## Why not just grep your chats

Your code shows what you built. Why you picked it, and what you tried first and threw out, is in your chats.
Claude Code can grep its own chat files. But grep only finds the exact words you give it.

1. **Finds it without the word.** Ask it the way you remember it. It searches by meaning and by exact words.
2. **Every agent.** Claude Code's chat files only have Claude Code in them. memhole searches Claude Code, Codex,
   Antigravity, pi and opencode together. Fix it in Codex, ask in Claude Code. Anything that speaks MCP can
   search it too. [Agents](docs/REFERENCE.md#features-by-agent)
3. **Skips the noise.** Most of a chat file is tool calls and logs, and grep matches all of that too. memhole
   saves tool output but keeps it out of search unless you turn it on.
4. **Speaks first.** A new chat opens with a timeline of the last one. When a long chat gets compacted, memhole
   hands back the searches the summary dropped.
5. **Notices what you keep asking.** Ask for the same thing in ten chats and it offers to save it as a skill, a
   rule or a note. [Repeats](docs/REFERENCE.md#repeats)

## Also

- **Never stale.** Every answer has its date, and your agent can pull the newest first. Change your mind on
  Tuesday, it goes with Tuesday.
- **Decisions in order.** Ask how a project got where it is and it lays the chats out oldest first, with dates.
- **One file through every chat.** Give it a file, a line, a ticket or a PR. It finds every chat that talked
  about it, next to the git history.

- **Refusals stay out of memory.** Sometimes a model hits a false-positive refusal for no reason. memhole keeps
  that reply and the retry loop around it out of search, zoom and session recaps, so one bad "no" won't poison
  your next chat. [Refusal shield](docs/REFERENCE.md#refusal-shield)
- **Nothing to maintain.** No memory file to write or keep up to date. No AI model reading your chats to take
  notes. It just saves them.
- **Your notes too.** Point it at a notes folder or an Obsidian vault and your agent searches it next to your
  chats. PDFs get their own search.
- **Every PC you own.** Your chats follow you to every machine, through a sync server you run yourself. [Sync](docs/REFERENCE.md#sync-across-machines)
- **It's yours.** The index stays on your machine. No account. No API key. [Privacy](docs/REFERENCE.md#privacy)

## The scoreboard

**436/450 correct.** On our best LongMemEval run, memhole got **31 more answers right**
than MemPalace and used **36% fewer reader tokens**.

[![LongMemEval. memhole got 436 of 450 right with 19.97 million reader tokens. MemPalace got 405 with 31.33 million.](docs/assets/head-to-head.png)](docs/BENCHMARKS.md#memhole-vs-mempalace)

We tested 150 cases three times. This run paired memhole with an answer checker and
used the archived MemPalace results for comparison.

### How does it handle long histories?

Each tool had one search and 20 KiB to answer each question.

[![LongMemEval-M sample. memhole got 58 of 60 right and MemPalace got 43.](docs/assets/long-histories.png)](docs/BENCHMARKS.md#one-search-per-tool-on-short-and-long-histories)

### How did all four tools compare?

In November, the same four tools ran the same 120 cases three times.
memhole led on accuracy every time.

[![November results across 360 attempts per tool. memhole 302, MemPalace 280, deja-vu 266 and agentmemory 239.](docs/assets/accuracy.png)](docs/BENCHMARKS.md#four-tools-each-through-its-own-mcp-server)

[Full results and score sheets](docs/BENCHMARKS.md#memhole-vs-mempalace) ·
[Four-tool comparison](docs/BENCHMARKS.md#four-tools-each-through-its-own-mcp-server) ·
[LongMemEval-S](docs/BENCHMARKS.md#whole-messages-on-longmemeval-s)

Everything else is in the [reference](docs/REFERENCE.md) and on [memhole.dev](https://memhole.dev).

## License

Free for people, small companies, schools and charities. A company with 100+ people or $1M+ revenue
needs a paid license: hello@memhole.dev. [Details](LICENSE)

Pull requests are welcome. Just tick the [contributor agreement](.github/CLA.md) box in yours.
