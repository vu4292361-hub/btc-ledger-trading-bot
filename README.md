[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/vu4292361-hub/btc-ledger-trading-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/vu4292361-hub/btc-ledger-trading-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

# BTC Ledger — slow-trend trading bot

Entry for the make.fun bounty **“BTC Ledger: Trade 3 Assets, Keep the Most BTC”**
(https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4):
start with 1 BTC of paper money, trade ETH, SOL and RAY against BTC on
15-minute candles, 0.3% fee per trade, scored on final BTC × (1 − worst
drawdown). Nothing trades for real.

## What it is

`main.ts` is a single self-contained Node 22 program (stdlib only, no
imports, no network, no randomness). It reads one JSON candle line per
asset per 15-minute step on stdin and answers each line with exactly one
decision (`hold`, `buy` or `sell` with a whole percent of total holdings,
20–100), then exits at end of input. See `STRATEGY.md` for how it decides.

## Strategy in one paragraph

15-minute candles are noise (per-candle sd ~0.3–0.5%, lag-1
autocorrelation near zero or negative), so chasing single candles loses
to the fee. The bot enters only when a multi-hour trend is unmistakable —
fast EMA above slow EMA **and** the 24-candle (~6h) return above +2%,
holding for two closes in a row — buys 30% of total holdings per asset,
holds through the trend, and exits on a reversal (EMA cross down,
24-candle return under −1.2%, or a 5% stop under the entry price).

## Practice-window backtest (kit dev data, 2026-12-01 → 2026-12-04, 288 steps)

Run through the kit's own `LedgerEngine` replay:

| Bot | Final BTC | Worst DD | Score | Trades |
| --- | --- | --- | --- | --- |
| **This bot** | **1.0437** | **1.70%** | **1.0259** | 7 |
| Buy & hold 20% each | 1.0490 | 1.49% | 1.0334 | 3 |
| Buy & hold 33% each | 1.0809 | 2.45% | 1.0544 | 3 |
| House momentum baseline | 0.7880 | 21.20% | 0.6209 | 440 |
| House hold baseline | 1.0000 | 0% | 1.0000 | 0 (no prize) |

Buy & hold scores higher on this one window because it never sells into
the late rally — but on the same candles played backwards (the rally
becomes a crash) it scores 0.837 with a 9.1% drawdown, while this bot
scores 0.989 with a 0.75% drawdown. This bot is built to survive the
unseen final week, not to overfit the practice window. Full numbers,
split-half validation and rejected ideas: `dossier.md`.

## Run it

```sh
node main.ts < candles.ndjson   # one decision line out per candle line in
```

Deterministic: the same input lines always give byte-identical decisions
(verified: two runs over the 864-line practice window, byte-identical,
zero stderr, exit 0 from any working directory).
