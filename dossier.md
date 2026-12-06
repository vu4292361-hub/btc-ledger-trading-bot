# Dossier — BTC Ledger trading bot

Bounty: **“BTC Ledger: Trade 3 Assets, Keep the Most BTC”**
https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4
— $50, 3 places (1st $30 / 2nd $14 / 3rd $6), free entry, escrow $50 funded
2026-12-04 15:20:33 UTC. Deadline 2026-12-11 12:00 UTC (20:00 Beijing).
Verified against the live bounty page 2026-12-06.

The brief says 14 assets; the kit's rules say only 4 are recorded
(BTC, ETH, SOL, RAY) and BTC is the quote, so the bot trades ETH, SOL
and RAY against BTC. Score = final BTC × (1 − worst drawdown); at least
one filled trade is needed to be prize-eligible.

## The bot

`main.ts` — one self-contained Node 22 program, stdlib only, no imports,
no network, no randomness, all arithmetic in BigInt. Reads one JSON
candle line per asset per 15-minute step on stdin, answers each line
with exactly one decision, exits at end of input. Strategy (full text
in `STRATEGY.md`): enter only when a fast EMA (8) sits above a slow EMA
(32) **and** the 24-candle (~6h) return clears +2%, holding for two
closes in a row; buy 30% of total holdings per asset; exit on EMA cross
down, 24-candle return under −1.2%, or a 5% stop under the entry price.
It mirrors the ledger (BTC balance, quantities, pending fills) so order
sizes match the engine and no order is ever rejected for insufficient
funds.

## How it was tested

No Docker on this machine, so `grade-local --driver docker` could not
run. Instead the backtest driver (`work/drive.mjs`, kept outside the
repo) spawns `node main.ts` as a subprocess over the kit's practice
candles (BTC-quoted exactly as `ledger.ts` `btcQuotedCandle` builds
them) and replays the collected decisions through the kit's **real**
`LedgerEngine` and `scoreOf`, imported from
`harness/harness-src.tar.gz`. The baselines were run through the same
driver, so all numbers below are directly comparable.

Practice window: 2026-12-01 00:15Z → 2026-12-04 00:00Z, 288 steps,
864 lines. Data: ETH/SOL/RAY in BTC terms; per-15-minute close-to-close
sd 0.31%/0.37%/0.46%, lag-1 autocorrelation −0.13/−0.16/+0.08; the
window is flat for ~85% of its length, then all three rally +7–10% in
the last ~12 hours.

## Results — practice window (full)

| Bot | Final BTC | Worst DD | Score | Trades | Rejected |
| --- | --- | --- | --- | --- | --- |
| **This bot (shipped)** | **1.043650** | **1.696%** | **1.025946** | 7 | 0 |
| Buy & hold 20% each | 1.049009 | 1.487% | 1.033407 | 3 | 0 |
| Buy & hold 33% each | 1.080864 | 2.451% | 1.054376 | 3 | 0 |
| Buy & hold 20% from step 32 | 1.054413 | 1.504% | 1.038553 | 3 | 0 |
| House momentum baseline | 0.787967 | 21.203% | 0.620892 | 440 | 3 (after_end) |
| House hold baseline | 1.000000 | 0% | 1.000000 | 0 | 0 |

Shipped bot's fills (step = candle the decision was made on; fills land
at the next candle's open): RAY buy 121 → sell 153 (breakeven);
ETH buy 231, RAY buy 234, SOL buy 239 (all ride the late rally);
RAY sell 272 (+4.2% on that trade); RAY buy 285 (held to the close).
Equity: 1.0000 flat until step 228, then 1.0060 → 1.0343 → 1.0424 →
1.0474 → 1.0465 at the last step; final 1.0437 after the closing sale's
0.3% fee.

## Split-half validation (same config, fresh 1 BTC each half)

| Half | Score | Final BTC | Worst DD | Trades |
| --- | --- | --- | --- | --- |
| Flat half, steps 0–144 | 0.992558 | 0.999028 | 0.647% | 1 |
| Rally half, steps 144–288 | 1.025884 | 1.043586 | 1.696% | 5 |

The momentum filter keeps the bot almost entirely out of the flat
market (one trade, −0.1%): it does not bleed while waiting. The
BUY_PCT ordering (30 > 25 > 20) is the same in both halves, so the
30% size is not a full-window artefact.

## Reversed-data stress test (same candles backwards: the rally becomes a crash)

| Bot | Score | Final BTC | Worst DD | Trades |
| --- | --- | --- | --- | --- |
| **This bot, 30%** | **0.989227** | 0.996727 | **0.752%** | 3 |
| This bot, 20% | 0.992805 | 0.997817 | 0.502% | 3 |
| Buy & hold 30% | 0.837062 | 0.921352 | 9.148% | 3 |
| House momentum baseline | 0.557113 | 0.746400 | 25.360% | 445 |

Buy & hold wins the practice window only because it never sells into a
rally that happens to end the window. Played backwards it loses 16% of
score. This bot loses ~1% in the crash case — the exits work.

## Honest caveat

Buy & hold scores higher than this bot on the one practice window
(1.033–1.054 vs 1.026), because the window ends at a rally peak and a
bot that never sells keeps all of it. The final window (Dec 4–11) is
unseen, and a bot with no exit has no defence if it reverses. This
bot trades a little in-sample score for a bounded drawdown in the
unseen week. If the final week trends up the whole way, buy & hold
would beat it; if it chops or reverses, this bot should come out
ahead. That is the deliberate trade-off, not an oversight.

## What was tried and rejected (all on the practice window)

- Single-candle momentum (house baseline): 0.621, 440 trades.
- EMA(8/32) cross alone, tight stops 1.5%: 0.965, 43 trades.
- EMA cross alone, no stops: 0.994, 17 trades.
- + momentum filter 120 bps, new-48h-high: 1.003, 10 trades.
- + momentum filter 200 bps, new-48h-high: 1.013, 8 trades.
- + momentum 200 bps, no high filter, confirm 2: 1.017, 7 trades.
- Same, BUY 25%: 1.022; BUY 30%: **1.026, shipped**.
- Pyramid adds at momentum > +4% (20% add, the minimum well-formed
  pct): 1.002 — the adds bought near the rally top. Rejected.
- Confirm 3 instead of 2: 1.011 — the extra delay cost rally capture.
- Faster momentum lookback (12 candles): 1.009 — noisier entries.

## Verification checklist (shipped defaults, no env)

- Determinism: two runs over the 864-line practice window,
  byte-identical decision streams; exit 0; zero stderr.
- CWD-independence: identical decisions run from /tmp with a clean
  environment (`env -i`).
- Edge cases: empty lines, non-JSON lines, missing keys, unknown
  asset, zero open — each answered with exactly one `hold`, exit 0;
  empty input exits 0.
- Runtime: ~1 s for 864 lines (wall budget is 300 s); exits
  immediately at end of input.
- No imports, no network, no file reads, no randomness; reads only
  stdin, writes only stdout.
- Repo size: main.ts 10,057 bytes; whole repo well under the 1 MiB cap.
