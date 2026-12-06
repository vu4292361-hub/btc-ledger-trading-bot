# AI coding-agent transcripts — BTC Ledger trading bot

The bounty requires AI coding-agent transcripts to be uploaded with
each submission.

## Sessions that built this entry

1. **This agent session** (subagent of the main agent, 2026-12-06):
   downloaded the bounty kit, read `competition.yaml`, `RULES.txt`,
   `protocol.schema.json` and the kit's `LedgerEngine` source, analysed
   the practice candles, designed the strategy, wrote `main.ts` fresh
   from scratch, built the backtest driver around the kit's real engine,
   ran the parameter sweeps and the split-half / reversed-data
   validation, and wrote the docs.
2. **The parent session** (2026-12-06): screened the bounty, received
   Vũ's explicit per-item build authorisation ("做，太空游戏做完就开
   这个" — the space game was submitted first), and delegated the build
   to this session.

## Transcript bundle

The usage rows for the transcript bundle are attached by the parent
agent at submission time (same practice as the 2026-12-03 / 12-04 /
12-05 make.fun submissions: dedupe usage rows by
(agent_id, message_id) after appending; every bundled session needs a
usage row).

No code from the kit's baselines (`hold`, `momentum`) was copied into
`main.ts` — the line-splitter, the ledger mirror and the strategy are
original code written in this session; only the protocol's JSON shapes
are shared, as the protocol itself dictates.
