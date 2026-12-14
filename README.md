<p align="center">
  <a href="https://memhole.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
      <img alt="memhole. Your coding agents' memory, with receipts. Search for Claude Code, Codex, pi and opencode." src="docs/assets/banner-light.png" width="760">
    </picture>
  </a>
</p>

<h3 align="center">Fix it in Codex. Find it in Claude Code.</h3>

<p align="center">
  <a href="https://github.com/nanafy/memhole/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/nanafy/memhole?style=flat&color=FF8F3F"></a>
  <a href="https://www.npmjs.com/package/memhole"><img alt="npm version" src="https://img.shields.io/npm/v/memhole?color=FF8F3F"></a>
  <a href="https://glama.ai/mcp/servers/nanafy/memhole"><img alt="memhole MCP server on Glama" src="https://glama.ai/mcp/servers/nanafy/memhole/badges/score.svg"></a>
</p>

memhole makes your coding chats searchable across agents. It keeps the original messages on
your machine so you can ask about a decision, open the source and see what changed.

> **How did we fix that 413 last time?**
>
> In Codex, we raised the nginx upload limit to `20m` for `/uploads` and tested a 15 MB file.
> The rest of the site kept its 1 MB limit.

<p align="center">
  <a href="https://github.com/nanafy/memhole/releases/download/v1.13.0/memhole-1.13.mp4"><img alt="Demo history. A Codex session records the upload fix. Claude Code finds it in a new chat. Watch the launch video." src="docs/assets/clips/fixed-in-codex.gif" width="560"></a><br>
  <a href="https://github.com/nanafy/memhole/releases/download/v1.13.0/memhole-1.13.mp4"><b>Watch the 26-second video</b></a> &nbsp; / &nbsp;
  <a href="#set-it-up">Install</a> &nbsp; / &nbsp; <a href="docs/BENCHMARKS.md">Benchmarks</a>
</p>

## 99.11% of the evidence, one search per question

In one test, the clue to an age question was buried in a chat about changing careers.
The user mentioned turning 32 in passing. **memhole 1.13** checks user messages that matched by meaning even when they
missed the top 32. It uses the same local search and your existing index.

On LongMemEval-S, memhole returned **888 of 896** messages marked as evidence.
Sonnet answered **487 of 500** questions correctly, including all **70** about user facts
and all **56** about earlier assistant replies.

## 35.8% fewer reader tokens than MemPalace

We tested each memory tool with Sonnet 5.5 in Claude Code. Across three tests, the reader
used **11,228,685 fewer tokens** with memhole.

| Test | memhole 1.13.0 | MemPalace 3.12.0 | Fewer reader tokens with memhole |
|---|---:|---:|---:|
| Short histories | 175/180 | 173/180 | 24.4% |
| Long histories | 170/180 | 171/180 | 33.4% |
| 23,867 chats in one archive | 68/90 | 61/90 | 48.2% |
| **All attempts** | 413/450 | 405/450 | 35.8% |

The 450 attempts cover 85 distinct questions. Each question ran three times per history.
We compared fresh memhole runs with saved MemPalace runs using the same prompt and model.
The accuracy differences on each test were inconclusive.

[Results and downloads](docs/BENCHMARKS.md) /
[Earlier four-tool comparison](docs/BENCHMARKS.md#four-tools-each-through-its-own-mcp-server)

## Set it up

You'll need Node.js 22 or newer. Install the plugin in the agent you use.
If you use both, install both. They share one local index.

### Codex

```bash
codex plugin marketplace add nanafy/memhole
codex plugin add memhole@nanafy
```

Open `/hooks` and trust memhole's hooks so it can keep up with new messages.

### Claude Code

```bash
claude plugin marketplace add nanafy/memhole
claude plugin install memhole@nanafy
```

The first start downloads the search models and indexes existing chats. Give it a few minutes.

[Other agents and supported features](docs/REFERENCE.md#features-by-agent)

## Try it in a new chat

The first time, ask your agent to search with memhole. Try a question from another session.

- **Pick up a project.** "Where did we leave off on checkout?"
- **Recover a decision.** "What was that search library we dropped, and why?"
- **Check a change.** "Show me the original rate limit and the message where we changed it."

memhole searches by meaning and exact words across Claude Code, Codex, Antigravity, pi and opencode.
You can ask about an error code or describe the part you remember.

To see whole messages, ask your agent to use `memory_search` with `depth: "whole"` to get
complete messages and nearby context grouped by chat and date. The command line equivalent
is `memhole --whole "what did you recommend for backups?"`. It works with your existing index.

## Where your chats go

memhole keeps the index on your machine and runs searches locally. When an agent asks for
results, its model sees the returned text. You can exclude private chats and choose whether
tool output appears in searches.

[Privacy](docs/REFERENCE.md#privacy) / [Commands and settings](docs/REFERENCE.md) / [Sync](docs/REFERENCE.md#sync-across-machines)

## License

Free for people, small companies, schools and charities. A company with 100+ people or $1M+ revenue
needs a paid license. Contact hello@memhole.dev. [Details](LICENSE)

Pull requests are welcome. Just tick the [contributor agreement](.github/CLA.md) box in yours.
