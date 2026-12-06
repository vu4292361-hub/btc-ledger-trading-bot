# Strategy — how this bot decides

## The game

- Start with 1 BTC of paper money. Trade ETH, SOL and RAY, each quoted
  in BTC, on closed 15-minute candles.
- One decision per candle line: `hold`, or `buy`/`sell` a whole percent
  (20–100) of total holdings. An order fills at the asset's **next**
  candle open and pays a 0.3% fee. An order decided on the last step
  never fills.
- Score = final BTC × (1 − worst drawdown of the equity curve). An entry
  needs at least one filled trade to be prize-eligible.

## The observation that drives the design

On the practice window (2026-12-01 → 2026-12-04, 288 steps) the three
assets' 15-minute close-to-close returns in BTC terms have a standard
deviation of 0.31% (ETH), 0.37% (SOL) and 0.46% (RAY), and lag-1
autocorrelation of −0.13, −0.16 and +0.08. A single candle's direction
therefore carries almost no information about the next candle — and a
round trip costs 0.6% in fees. The house momentum baseline, which buys
every up candle and sells every down candle, makes 440 trades and scores
0.621 on the practice window: it churns itself to death. The edge, if
any, is in the multi-hour trend: the window's +7–10% per-asset move
arrives as a sustained rally in the last ~12 hours, not as predictable
15-minute steps.

## Entry (per asset, independent)

All four must hold, for **two closes in a row**:

1. **Trend direction** — fast EMA (8 closes, ~2h) above slow EMA (32
   closes, ~8h) by at least 15 bps.
2. **Trend strength** — the 24-candle (~6h) return above **+2.0%**. In
   the flat part of the practice window the 24-candle return never
   exceeds +1.1% for ETH/SOL, so this filter keeps the bot out of
   flat-market noise; in the rally it runs to +6%.
3. **Warm-up** — at least 32 closes seen (so the slow EMA is meaningful).
4. **Confirmation** — the whole signal holds for a second consecutive
   close, so one noisy candle cannot trigger an entry.

On entry the bot buys **30% of total holdings** in that asset (one
position per asset at most; maximum 90% invested across the three).

## Exit (per asset)

Sell 100% (the whole position) on the first of:

1. **Trend reversal** — fast EMA falls back under the slow EMA.
2. **Momentum reversal** — the 24-candle return falls under −1.2%.
3. **Stop** — the close falls 5% under the entry fill price (a
   catastrophe guard; it never fired on the practice window).

Positions still held at the end are sold by the engine at the latest
close with the fee, like every other position.

## Position accounting (the mirror)

The bot never sees its balance, so it mirrors the ledger exactly: BTC
balance, quantities per asset and pending fills, all in BigInt (prices
are integer pBTC strings; no float anywhere). A pending fill is applied
when that asset's next line arrives, at that line's open, exactly as
the engine fills it. Total holdings E = BTC + positions at latest
close; a buy's spend is floor(E × pct / 100) and is only sent when it
fits in BTC less buys still waiting to fill, so no order is ever
rejected for insufficient funds. On the practice window the bot had
**zero rejected orders**.

## What was tried and rejected

- **Single-candle momentum** (the house baseline): 440 trades, score
  0.621. Rejected — fees plus negative autocorrelation.
- **EMA cross alone** (no momentum filter): 17 trades, score 0.994.
  Rejected — whipsaws in the flat period bled ~2% before the rally.
- **Tight stops/trailing stops (1.5%)**: more trades, lower score
  (0.965). Rejected — 15-minute noise trips them.
- **New-48-candle-high entry requirement**: no better than the
  momentum filter alone (1.012 vs 1.017). Rejected — extra complexity,
  no gain.
- **Pyramid adds** (buy more when momentum tops +4%): the add size
  must be ≥20% of holdings (a smaller pct is malformed and counts as a
  hold); at 20% it fired 3 times and lowered the score to 1.002 —
  the adds bought near the rally top. Rejected.
- **Pure buy & hold**: scores 1.033–1.054 on this window but has no
  exit; on the same candles played backwards it scores 0.837 with a
  9.1% drawdown. Rejected — it gambles the unseen final week on the
  practice window ending in a rally.

## Determinism

Pure function of the input lines: no clock, no randomness, no network,
no environment dependence (the `STRAT_*` overrides in the code exist
only for backtesting; the grader runs with no env, so the defaults in
the file are the entry). Two runs over the practice window give
byte-identical decisions.
