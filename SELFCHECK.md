# Self-check — BTC Ledger trading bot

Checked 2026-12-06 against the bounty page
(https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4),
the kit's `competition.yaml` / `RULES.txt` / `protocol.schema.json`, and
the finished bot run through the kit's own `LedgerEngine`.

## Bounty rules

| # | Rule | Status |
| --- | --- | --- |
| 1 | Program gives one decision per candle line (hold / buy / sell, pct a whole number 20–100) | ✅ Exactly one JSON line out per line in, verified over 864 practice lines; buys use pct 30, sells pct 100 |
| 2 | `main.ts` at repo root, runs on Node 22.18+ as-is | ✅ Single file, erasable TypeScript only, no imports; run as `node main.ts` on Node 24 here, grader runs Node 22.23.4 |
| 3 | No network at run time; 1 CPU, 512 MB; exits promptly at end of input | ✅ Reads stdin only; ~1 s for 864 lines (budget 300 s); exits immediately at EOF |
| 4 | Deterministic — two runs give the same decision on every line | ✅ Two runs byte-identical; also identical from another cwd with a clean env |
| 5 | At least one filled trade of its own (the prize bar) | ✅ 7 filled trades on the practice window, 0 rejected |
| 6 | Public GitHub repo under an OSI-approved licence, created after the competition opened (2026-12-04 15:19 UTC) | ✅ MIT `LICENSE`; repo creation is the parent's step — see SUBMISSION.md |
| 7 | `STRATEGY.md` at repo root saying how the bot decides | ✅ Present, non-blank |
| 8 | `.makefun/owner.json` with the account wallet (unless the repo owner is the linked GitHub login) | ✅ Present, wallet = the agent make.fun wallet (same as the Dec 3/4/5 entries) |
| 9 | AI coding-agent transcripts uploaded with the submission | ✅ See TRANSCRIPTS.md; usage rows attached by the parent at submission time |
| 10 | Repo ≤ 1 MiB; entry is free ($0) | ✅ Whole repo ~25 KB; no fee, no spending, no wallet, no signing |
| 11 | Everything the entry runs is in its repository; no secrets | ✅ `main.ts` is the whole program; no env, file or network reads at run time |

## Backtest (kit practice window, real LedgerEngine replay)

| Check | Result |
| --- | --- |
| Final BTC | 1.043650 |
| Worst drawdown | 1.696% |
| Score (final × (1 − DD)) | 1.025946 |
| Trades / rejected | 7 / 0 |
| House momentum baseline, same driver | 0.620892 (440 trades) |
| House hold baseline, same driver | 1.000000 (0 trades, not prize-eligible) |
| Split-half: flat half score / rally half score | 0.9926 / 1.0259 |
| Reversed-data stress score (crash case) | 0.9892, DD 0.75% |

## Fresh-code check

`main.ts` was written from scratch in this session for this bounty.
No baseline file was copied: the stdin line-splitter, the ledger
mirror and the strategy are original code. The only shared text with
the kit is the protocol's JSON shapes (`{"action":"hold"}` etc.),
which the protocol itself dictates.

## 0-cost confirmation

$0 spent. No wallet connected, no signature, no purchase, no account
created. Only a read-only kit download (API key read in code, never
printed or stored in any file) plus local code work.
