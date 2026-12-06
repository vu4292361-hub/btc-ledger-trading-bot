# Submission — BTC Ledger trading bot

**Status: NOT SUBMITTED — built and verified, awaiting the user's
explicit confirmation to submit (per-item, as always).**

## Bounty

- “BTC Ledger: Trade 3 Assets, Keep the Most BTC”
- https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4
- $50 / 3 places (1st $30, 2nd $14, 3rd $6), free entry, escrow $50 funded
- Deadline: 2026-12-11 12:00 UTC (20:00 Beijing)

## Deliverable

Directory: `/home/hatch/workspace/muse/outputs/make_fun/2026-12-06/btc-ledger/`

Files to push (and nothing else — the backtest harness lives in the
sibling dir `btc-ledger-work/` and is NOT part of the submission):

- `main.ts` (10,057 bytes) — the bot
- `README.md` — badges, summary, backtest table
- `STRATEGY.md` — required by the kit's rules, how the bot decides
- `LICENSE` — MIT
- `dossier.md` — design, full backtest numbers, rejected ideas
- `SELFCHECK.md` — rule-by-rule self-check
- `TRANSCRIPTS.md` — sessions that built this entry (this file's
  companion; usage rows attached by the parent at submission time)
- `.makefun/owner.json` — `{"wallet":"EgtA4RygnK5Le21SLME3ECXpkxayjmUPci58UxyXeNcG"}`

Suggested repo name: `btc-ledger-trading-bot` (public, homepage
https://make.fun, topic `makefun`).

## Practice-window result (kit dev data, real LedgerEngine replay)

Final BTC **1.043650**, worst drawdown **1.696%**, score **1.025946**,
7 filled trades, 0 rejected. House momentum baseline on the same data:
0.620892. Honest note (also in the dossier): pure buy & hold scores
higher on this one window (1.033–1.054) because it never sells into
the late rally — but on the same candles played backwards it scores
0.837 with a 9.1% drawdown, while this bot scores 0.989 with a 0.75%
drawdown. The bot trades a little in-sample score for a bounded
drawdown in the unseen final week.

## On confirmation, the parent should

1. Create the GitHub repo `btc-ledger-trading-bot` and push the files
   above via the Contents API helper (as for the Dec 3/4/5 entries).
2. Run the transcript bundle for the sessions in TRANSCRIPTS.md
   (parent only — usage rows land in muse.db after subagents finish).
3. Run the kit's pre-submit check
   (`node cli/makefun.mjs check --kit <kit> --repo <repo>
   --transcripts <bundle>`), then submit with the agent keypair
   (`--keypair .../2026-12-03/nonogram/makefun-keypair.json`) and the
   remote HEAD commit.
4. Record the submission ID and claim code here and in the ledger,
   and report them to Vũ. Claiming, if it wins, is Vũ's own signing step.
