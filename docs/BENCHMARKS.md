# Benchmarks

## The result

**memhole 1.13 found 888 of 896 marked messages (99.11%)** with one search per question.
The reader answered **487/500 (97.4%)** correctly. We measure both because a reader can
miss a fact it received or find the answer in a different message.

- [One search on 500 histories](#whole-messages-on-longmemeval-s)
- [memhole and MemPalace with follow-up searches](#native-mcp-comparison)
- [Earlier comparison with a fixed reply budget](#one-search-per-tool-on-short-and-long-histories)
- [Earlier tests with four tools](#four-tools-each-through-its-own-mcp-server)

## Whole messages on LongMemEval-S

Each [LongMemEval-S](https://github.com/xiaowu0162/LongMemEval) question has its own chat
history. We searched only that history using the original question. Both versions used
`depth: "whole"`, a 20 KiB limit, and the same index of 246,738 messages.

| Measure | 1.12.0 | 1.13.0 |
|---|---:|---:|
| Marked messages returned | 878/896 | **888/896** |
| Questions with every marked message | 463/479 | **472/479** |
| Same measure excluding abstentions | 454/470 | **463/470** |
| Correct answers | 484/500 | **487/500** |
| Estimated tokens in all replies | 1,646,023 | 2,017,885 |

The new search recovered ten marked messages across nine questions without losing any marked messages.
It returned 22.6% more tokens. We counted the compact replies with `o200k_base`, including
metadata and an initial indexing notice in the test database. We checked all 23,540
returned messages against the database for ID, text, speaker and date.

**Why 479?** Twenty-one questions have no marked messages. Counting those as automatically
complete gives 493/500. We exclude them from evidence coverage. All 500 count for answers.
The 30 questions that call for abstaining include nine with marked messages.

| Question type | 1.12.0 | 1.13.0 |
|---|---:|---:|
| Facts about the user | 70/70 | **70/70** |
| Earlier assistant replies | 56/56 | **56/56** |
| Preferences | 30/30 | 29/30 |
| Updated facts | 77/78 | 77/78 |
| Combining several chats | 124/133 | **127/133** |
| Dates and elapsed time | 127/133 | **128/133** |
| Abstention, included above | 30/30 | 29/30 |

Sonnet 5.5 answered from the supplied text without tools. We paired the new answers with
saved 1.12 answers, shuffled their order and had Sonnet grade them against the references
with version names hidden. Seven answers improved and four regressed (two-sided paired
sign test, p = 0.549). Five improvements had new marked evidence. All four regressions
retained every message from the earlier reply. These questions were used during development.

[Download grades and evidence counts for all 500 questions (CSV)](https://github.com/nanafy/memhole/releases/download/v1.13.0/memhole-1.13-single.csv)

### What happened on the 13 misses?

On **12 of the 13**, the reader had every marked message. The table summarizes our
review of the sources and answers. We kept the original grades for every question.
The grader returned scores only, so these observations cannot establish why it voted.

| Question ID | What we found |
|---|---|
| `eac54add` | Search missed the first client contract. Correcting only "buisiness" to "business" retrieved it in a separate check. |
| `gpt4_1e4a8aeb` | The reader gave the right dates, April 15 and 21, but said 21 days elapsed. Six did. |
| `370a8ff4` | January 19 to April 10, 2023 is 81 days. The reader got that right. The key says 15 weeks. |
| `71017277` | The question asks about jewelry. The marked gift from the aunt was a chandelier. |
| `37f165cf` | The marked novels total 856 pages. Neither marked message places them in January or March as requested. |
| `7405e8b1` | The reader found both discounts. Only one marked order is explicitly a first order. |
| `6456829e` | The reader reported five tomato plants and three cucumber plants but questioned the initial count. The key says eight. |
| `07741c45` | Two messages describe the closet rack as current storage and as a plan. The reader chose the earlier location. |
| `gpt4_7abb270c` | A January 15 chat already mentions the lecture dated January 22 in the marked message. The reader reversed two visits. |
| `88432d0a` | The reader counted an additional apple pie. The chat reports making it without giving the baking date. |
| `d851d5ba` | The reader included money raised by a concert the user helped organize. The key excludes it. |
| `09ba9854_abs` | The reader used an earlier assistant estimate for the bus fare. The key requires abstaining because the user gave no fare. |
| `1c0ddc50` | The reader recommended history podcasts and audiobooks but also included self-improvement, which the reference discourages. |

### Repeat the search

To repeat the retrieval check with the same [index setup](../bench/longmemeval-index.mts),
run `npm run bench:lme:index -- --limit all` and then
`node --import tsx bench/longmemeval-whole.mts`. Add `--wire` after the database path to print
one compact reply per line. The [check](../bench/longmemeval-whole.mts) verifies each returned
message against the database and compares its id with the list used to track copies.
It makes no reader or judge calls.

## Native MCP comparison

We ran memhole 1.13.0 against the saved MemPalace 3.12.0 results from the 1.12 test.
Claude Code ran Sonnet 5.5 at medium effort with one native MCP server at a time.
Both tools received the same instructions to start with one search, request whole
messages where supported, and follow up when a fact was missing. This opts into
memhole's whole-message search. Each tool controlled its own reply format.

| Test | memhole 1.13.0 | MemPalace 3.12.0 | Fewer reader tokens with memhole |
|---|---:|---:|---:|
| Short histories | 175/180 | 173/180 | 24.4% |
| Long histories | 170/180 | 171/180 | 33.4% |
| 23,867 chats in one archive | 68/90 | 61/90 | 48.2% |
| **All attempts** | 413/450 | 405/450 | 35.8% |

We asked the same 60 questions with short histories (39 to 54 conversations) and long
histories (461 to 485). The mixed test put all 23,867 LongMemEval-S chats into one archive.
It used 30 questions, five shared with the 60. That makes 85 distinct questions.
Each ran three times per history, for 450 attempts per tool. The questions had been
used during development.

Sonnet 5.5 at low effort graded answers against the references with tool names hidden.
Identical grading prompts reused one verdict. The paired sign test compares the number
of correct attempts per question from zero to three. Tied questions are excluded from
the p-value. These tests are descriptive and do not establish a general ranking.

| History | Reader tokens | Tool reply tokens | Calls | Paired p |
|---|---:|---:|---:|---:|
| Short | 7,216,871 / 9,542,460 | 935,034 / 1,114,405 | 208 / 240 | 1 |
| Long | 7,178,641 / 10,777,882 | 946,288 / 1,351,359 | 206 / 272 | 1 |
| Mixed | 5,707,386 / 11,011,241 | 834,452 / 1,496,256 | 163 / 279 | 0.5078 |
| Total | 20,102,898 / 31,331,583 | 2,715,774 / 3,962,020 | 577 / 791 | |

After summing the three attempts for each question in each history, memhole used fewer
reader tokens in **142 of 150 comparisons**.

Each cell lists memhole first. Reader tokens include input, cache writes, cache reads
and output over every turn. Tool reply tokens estimate the visible text with `o200k_base`.
They are already part of the input. Both measures exclude grading. Claude Code showed
previews for 0 memhole and 10 MemPalace replies. We counted all attempts, including
0 failed tool requests with memhole and 4 with MemPalace. Excluding pairs with
a failed request gives 411/446 and 404/446 correct.

| Category | Short | Long | Mixed |
|---|---:|---:|---:|
| Updated facts | 27 vs 24 of 30 | 26 vs 24 of 30 | 6 vs 9 of 12 |
| Across chats | 28 vs 29 of 30 | 30 vs 30 of 30 | 17 vs 10 of 24 |
| Assistant replies | 30 vs 30 of 30 | 30 vs 30 of 30 | 9 vs 9 of 9 |
| Preferences | 30 vs 30 of 30 | 25 vs 27 of 30 | 6 vs 6 of 9 |
| User facts | 30 vs 30 of 30 | 30 vs 30 of 30 | 6 vs 6 of 12 |
| Dates | 30 vs 30 of 30 | 29 vs 30 of 30 | 24 vs 21 of 24 |

[Download all 900 results (CSV)](https://github.com/nanafy/memhole/releases/download/v1.13.0/memhole-1.13-native.csv). A score of 1 means correct.
Sum the `total` column by tool for reader tokens.

### Previous native results

In our earlier comparison, memhole 1.12.0 scored 412/450 with 19,635,205 tokens.
MemPalace 3.12.0 scored 405/450 with 31,331,583. The short, long and mixed scores were
174 vs 173, 170 vs 171, and 68 vs 61. The paired accuracy differences were inconclusive.
[Download the original 900 results (CSV)](https://github.com/nanafy/memhole/releases/download/v1.13.0/memhole-1.12-native.csv)

## One search per tool on short and long histories

This earlier test used memhole 1.12.0. [Download the scores (CSV)](https://github.com/nanafy/memhole/releases/download/v1.13.0/memhole-1.12-single.csv)

How much of the answer can an agent get in one search? We tested memhole 1.12.0 in whole-message
mode and MemPalace 3.12.0 on the same 60 questions, ten per category. We ran those questions
first with 39 to 54 conversations each (LongMemEval-S) and again with 461 to 485 each (LongMemEval-M).
These are two runs of the same questions. Only memhole ran on all 500 questions.

| Measure | S / memhole | S / MemPalace | M / memhole | M / MemPalace |
|---|---:|---:|---:|---:|
| Correct answers | 59/60 | 55/60 | 58/60 | 43/60 |
| Updated facts, included above | 10/10 | 10/10 | 10/10 | 6/10 |
| All labeled conversations in original results | 60/60 | 60/60 | 59/60 | 57/60 |
| All labeled conversations after the limit | 60/60 | 59/60 | 59/60 | 50/60 |
| Estimated tokens sent as search results | 255,931 | 330,883 | 278,178 | 334,723 |
| Median search time on our machine | 254 ms | 145 ms | 278 ms | 150 ms |

**The budget matters.** We searched copies of existing benchmark indexes with the original
question. memhole groups whole messages within 20 KiB. We requested 32 results from
MemPalace's `search_memories` and kept the longest prefix of complete results that fit
in 20 KiB of compact JSON, including metadata. The median was 15 results. We graded only
the answers produced under this limit. A different format or a larger budget could change the gap.

**A conversation can match even if the answer is missing.** As a separate check, we looked for
the full text of each labeled message inside a single returned message or excerpt, ignoring
whitespace differences. The 58 answerable questions have 95 such messages on each split.

| Full message text found | memhole as returned | MemPalace before limit | MemPalace after limit |
|---|---:|---:|---:|
| Short histories | 94/95 | 82/95 | 75/95 |
| Long histories | 89/95 | 70/95 | 59/95 |

This check favors whole messages. A fragment can contain the answer, and a message split across
two excerpts can fail the check. The 500-question test above uses message IDs instead.

**How strong is the lead?** On short histories, only memhole got four questions right and
only MemPalace got zero (two-sided exact paired test, p = 0.125). On long histories the split
was 15 to zero (p = 0.000061). The short-history gap is inconclusive. We used the same Sonnet
reader and grading method as above. Each question got one answer per tool per split.

**Tokens and time.** We counted the search results with `o200k_base`, excluding prompts,
questions and generated answers. Across both runs, that came to 534,109 tokens for memhole
and 665,606 for MemPalace, a 19.8% reduction. Search times exclude indexing and model calls.
Machine load varied, so treat timing as a measurement of these runs.

The [earlier tests through MCP](#four-tools-each-through-its-own-mcp-server) allowed follow-up
searches and used older releases. Their scores count three attempts per question.

## Retrieval before the reader

These earlier tests ask whether a search found the right turn or conversation.
They use different measures from the answer tests above.

<a id="benchmarks-honest"></a>

### Finding the right turn

The figures below measure how much of the marked evidence appears in the first five
or ten results and anywhere in the candidate pool. To reproduce the retrieval test, run

```bash
npm run bench:lme:index -- --limit all   # build a throwaway index from the dataset
npm run bench:lme:recall                 # score recall@5/@10 + pool, by category
```

The test uses all 500 instances of the cleaned `_s` split (246,738 turns indexed). 479 questions are
scored. The other 21 are abstention questions with no gold evidence: they test whether the system
says "I don't know", which is a different skill.

| category | n | recall@5 | recall@10 | pool |
|---|--:|--:|--:|--:|
| single-session-user | 64 | 90.6 | 95.3 | 100.0 |
| single-session-assistant | 56 | 89.3 | 94.6 | 100.0 |
| knowledge-update | 72 | 86.3 | 95.8 | 100.0 |
| temporal-reasoning | 132 | 72.6 | 83.7 | 99.2 |
| multi-session | 125 | 68.3 | 84.7 | 99.0 |
| single-session-preference | 30 | 62.2 | 77.8 | 98.9 |
| **overall** | **479** | **77.3** | **88.2** | **99.5** |

The candidate pool includes both keyword and semantic matches before ranking.
The biggest losses in the top ten were on preferences and multi-session questions.

### Head to head, session level

A question counts as a hit if at least one marked conversation appears in the first
five or ten sessions. For memhole we grouped the first 50 matching turns by session.

| System | Hit@5 | Hit@10 | Questions |
|---|---:|---:|---:|
| memhole | 98.1% | 99.6% | 479 |
| memhole, matched subset | 97.9% | 99.5% | 432 |
| MemPalace CLI, matched subset | 96.3% | 97.9% | 432 |

At ten sessions the matched subset favored memhole on eight questions and MemPalace on one
(p = 0.039). MemPalace reported heuristics-only mode because its LLM was unavailable.
It used MiniLM and memhole used EmbeddingGemma. This comparison covers those configurations.

### Four tools, each through its own MCP server

Each tool ran natively: memhole, deja-vu, MemPalace and agentmemory, each behind its own MCP server.
One reader model answered every question with only that tool. Each question ran three times. The
harness and the questions are not published, because one test is built on a developer's own chats.

| test | memhole | MemPalace | deja-vu | agentmemory |
|---|--:|--:|--:|--:|
| 23,867 chats, 30 questions x 3 | **56** / 90 | 41 / 90 | 43 / 90 | 36 / 90 |
| real coding sessions, 30 questions x 3 | **80** / 90 | 73 / 90 | 64 / 90 | 68 / 90 |
| LongMemEval-S sample, 60 questions x 3 | **166** / 180 | **166** / 180 | 159 / 180 | 135 / 180 |
| LongMemEval-M sample, 60 questions x 3 | **172** / 180 | 164 / 180 | not run | not run |

**Highest score in both four-tool chat tests.** These are the November 2026 runs,
before whole-message search. Neither lead over the runner-up was statistically significant
(p = 0.146 on 23,867 chats and 0.227 on real coding sessions). The smaller LongMemEval-S
comparison tied memhole 1.8.0 with MemPalace 3.11.0. These rankings apply only to the runs shown.

Average tool calls per answer

| test | memhole | MemPalace | deja-vu | agentmemory |
|---|--:|--:|--:|--:|
| 23,867 chats | 2.52 | 2.74 | 5.01 | 4.34 |
| real coding sessions | 1.96 | 1.79 | 3.59 | 3.44 |

- **Earlier LongMemEval-M sample.** The row asks 60 LongMemEval questions, 10 of each
  type, and each one has its LongMemEval-M history: 461 to 485 chats of one person. memhole is better on 6
  questions and MemPalace on 2 (p=0.289), so the lead is not significant on its own. memhole is ahead on
  changed facts (29 vs 26 of 30) and preferences (27 vs 23). MemPalace is ahead on questions spread over
  several chats (27 vs 26). memhole cost $11.92 for the 180 answers and MemPalace $10.69. Both ran as
  shipped on 2026-12-11 (memhole 1.11.0, MemPalace 3.12.0), both set to the EmbeddingGemma model on the GPU, and
  neither had a broken run. deja-vu and agentmemory were not run on this test.
- **Against Claude Code on its own.** On the real-sessions test, Claude Code with only its own search
  over the same chats (the user's notes taken out) got 68 of 90, at 145 s and $0.104 an answer. memhole got
  80, at 14 s and $0.068. The accuracy gap is not significant (9 questions to 4, p=0.267); the speed and
  cost gaps are the clear ones. Claude Code reading only the project's repository and git history got 75,
  at 10 s and $0.032, a tie with memhole (p=0.754), because this repo's commit messages record why.
- **Decisions that changed.** The 7 real-sessions questions about a decision that was later reversed were
  graded again with 3 judge votes each and rules fixed before any answer was read: memhole 21 of 21,
  agentmemory 21, Claude Code reading the repository 21, MemPalace 18, deja-vu 18, Claude Code searching
  the chats 14.
- **Two gaps are significant.** memhole beats deja-vu on the real-sessions test (10 questions to 2,
  p=0.039). memhole beats agentmemory on the 23,867-chat test (11 to 2, p=0.022). The other gaps are
  inside what chance can produce.
- **The real-sessions test is the weakest of the three.** Its sessions are one developer's Claude
  Code history, and its questions were written for this test. Reference answers were revised after
  seeing memhole's answers. The 23,867-chat test was graded by hand.
- **Big files.** On the real sessions, MemPalace left out three files over its 500 MB limit and one it could not encode, and
  agentmemory refused 347 of 3,261 chats. memhole indexed every one.
- **Cost per run.** memhole is $0.082 and $0.068 on the two chat tests. deja-vu is the cheapest at
  $0.060 and $0.051.

### Earlier answer tests

An earlier 100-question subset scored 94/100. A separate follow-up search test used
18 questions selected because the first search had struggled. Agents recovered 98.6%
of the marked turns, up from 42.1% in the first ten matches. They averaged 23.4 calls
and found all the evidence on 17 of the 18 questions. These are selected cases.
[See the earlier method and misses](BLOG-agentic-memory.md).
