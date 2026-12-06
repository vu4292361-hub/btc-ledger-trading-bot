// BTC Ledger bot: slow-trend follower on ETH/SOL/RAY quoted in BTC.
//
// Idea: 15-minute candles are noisy (per-candle sd ~0.3-0.5%, lag-1
// autocorrelation near zero or negative), so chasing single candles loses
// to the 0.3% fee each way - the house momentum baseline scores 0.62 on
// the practice window. The edge is the multi-hour trend: enter only when
// all of these hold for two closes in a row - a fast EMA sits above a
// slow EMA, and the 24-candle (~6h) return clears +2%, a move far outside
// flat-market noise - then hold through the trend and exit on a reversal
// (EMA cross down, 24-candle return under -1.2%, or a 5% stop under the
// entry price). One 30% position per asset at most, so the worst equity
// drawdown stays shallow: score = final BTC x (1 - maxDD).
//
// Protocol (agent-fun/btc-ledger/v1): one JSON candle line per asset per
// 15-minute step on stdin (ETH, SOL, RAY order), exactly one decision
// line back per line. Orders fill at the asset's next candle open; a
// decision on the last step never fills. All arithmetic is BigInt, prices
// are integer pBTC strings, no float anywhere, no imports, no network,
// fully deterministic: the same lines give the same decisions.
//
// The bot mirrors the ledger exactly enough to size orders: it tracks its
// BTC balance, quantities and pending fills (a pending fill is applied
// when that asset's next line arrives, at that line's open, exactly as
// the engine fills it). Total holdings E = BTC + positions at latest
// close; a buy's spend must fit in BTC less buys still waiting to fill,
// so no order is ever rejected insufficient_btc.

const STEP_MS = 15 * 60_000;
const HOLD = '{"action":"hold"}\n';

// --- Tunable parameters (env overrides exist only for backtesting;
// the grader runs with no env, so the defaults below are the entry). ---
const envInt = (name, def) => {
  const v = process.env[name];
  if (v === undefined) return def;
  const n = Number.parseInt(v, 10);
  return Number.isSafeInteger(n) ? n : def;
};
const FAST = envInt('STRAT_FAST', 8); // fast EMA length, candles (~2h)
const SLOW = envInt('STRAT_SLOW', 32); // slow EMA length, candles (~8h)
const ENTRY_BUF_BPS = envInt('STRAT_ENTRY_BUF_BPS', 15); // fast must clear slow by this
const EXIT_BUF_BPS = envInt('STRAT_EXIT_BUF_BPS', 0); // exit when fast falls this far under slow
const STOP_BPS = envInt('STRAT_STOP_BPS', 500); // sell if close falls this far under entry (catastrophe guard)
const TRAIL_BPS = envInt('STRAT_TRAIL_BPS', 100000); // sell if close falls this far under peak (off)
const BUY_PCT = envInt('STRAT_BUY_PCT', 30); // % of total holdings per entry (>= 20)
const MIN_HISTORY = envInt('STRAT_MIN_HISTORY', 32); // candles before any entry
const MOM_N = envInt('STRAT_MOM_N', 24); // momentum lookback, candles (~6h)
const MOM_ENTRY_BPS = envInt('STRAT_MOM_ENTRY_BPS', 200); // min N-candle return to enter (bps)
const MOM_EXIT_BPS = envInt('STRAT_MOM_EXIT_BPS', 120); // exit when N-candle return falls under -this (bps)
const HIGH_N = envInt('STRAT_HIGH_N', 0); // entry needs a new N-candle high (0 = off)
const CONFIRM = envInt('STRAT_CONFIRM', 2); // entry signal must hold this many closes in a row

const BPS = 10_000n;
const QTY_PER_UNIT = 10n ** 12n;
const afterFee = (x) => (x * (BPS - 30n)) / BPS;
const value = (qty, price) => (qty * price) / QTY_PER_UNIT;

/** Per-asset state. */
class Asset {
  constructor() {
    this.closes = []; // BigInt closes, latest last
    this.emaFast = 0n;
    this.emaSlow = 0n;
    this.qty = 0n; // units held (10^-12 units)
    this.latest = 0n; // latest close, pBTC
    this.pending = null; // {side:'buy'|'sell', amount:bigint, t:number} decided last line, unfilled
    this.held = false;
    this.entry = 0n; // fill price of the current position (next open)
    this.peak = 0n; // highest close since entry
    this.streak = 0; // consecutive closes the full entry signal has held
  }
}

const assets = new Map();
for (const a of ['ETH', 'SOL', 'RAY']) assets.set(a, new Asset());
let btc = 10n ** 12n; // pBTC mirror of the BTC balance
let curStepT = -1; // t of the step whose lines are being answered
let buysThisStep = 0n; // spend of buys decided so far this step (not yet filled)

/**
 * Spend of buys decided exactly one step ago and not yet applied: their
 * asset's line this step has not arrived, so the engine has already filled
 * them (btc already down, position already up) while this mirror has not.
 * This-step buys are NOT subtracted: the engine still counts their BTC as
 * BTC in total holdings. Older pending buys were already rejected
 * (no_candle) by the engine, so they are not subtracted either.
 */
function priorBuySpend(t) {
  let s = 0n;
  for (const v of assets.values()) {
    if (v.pending !== null && v.pending.side === 'buy' && v.pending.t === t - STEP_MS) s += v.pending.amount;
  }
  return s;
}

/** Total holdings as the engine sees them, within the fee + one open/close move of any fill not yet applied. */
function equity(t) {
  let e = btc - priorBuySpend(t);
  for (const v of assets.values()) if (v.qty > 0n) e += value(v.qty, v.latest);
  return e;
}

/** Apply the pending fill for this asset, now that its next candle (open) is known. */
function applyPending(v, open, t) {
  const p = v.pending;
  v.pending = null;
  if (p === null) return;
  if (t !== p.t + STEP_MS) return; // no candle at the next step: rejected, nothing changed
  if (p.side === 'buy') {
    const q = (afterFee(p.amount) * QTY_PER_UNIT) / open;
    if (q === 0n) return;
    const firstBuy = !v.held; // a pyramid add keeps the original entry and peak
    btc -= p.amount;
    v.qty += q;
    v.held = true;
    if (firstBuy) {
      v.entry = open;
      v.peak = v.latest; // latest is still the previous close here; peak updates on closes
    }
  } else {
    const gross = value(p.amount, open);
    btc += afterFee(gross);
    v.qty -= p.amount;
    if (v.qty === 0n) { v.held = false; v.entry = 0n; v.peak = 0n; }
  }
}

function decide(line) {
  let c;
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c;
  if (typeof asset !== 'string' || !Number.isSafeInteger(t) || typeof open !== 'string' || typeof close !== 'string' ||
      !/^[0-9]{1,20}$/.test(open) || !/^[0-9]{1,20}$/.test(close)) return HOLD;
  const v = assets.get(asset);
  if (v === undefined) return HOLD;
  const o = BigInt(open);
  const k = BigInt(close);

  // Lines arrive step by step, assets in order; a new t is a new step.
  if (t !== curStepT) { curStepT = t; buysThisStep = 0n; }

  applyPending(v, o, t);
  v.latest = k;

  // Momentum and new-high signals use the closes through the previous
  // candle plus this close (the closes array still holds the previous ones).
  let momBps = null; // N-candle return in bps, null until MOM_N closes exist
  if (MOM_N > 0 && v.closes.length >= MOM_N) {
    const ago = v.closes[v.closes.length - MOM_N];
    momBps = Number((k * BPS) / ago - BPS);
  }
  let newHigh = false;
  if (HIGH_N > 0 && v.closes.length >= HIGH_N) {
    newHigh = true;
    for (let i = v.closes.length - HIGH_N; i < v.closes.length; i++) {
      if (v.closes[i] >= k) { newHigh = false; break; }
    }
  }

  v.closes.push(k);
  const cap = Math.max(SLOW, MOM_N, HIGH_N, MIN_HISTORY) + 8;
  if (v.closes.length > cap) v.closes.shift();
  if (v.emaFast === 0n) { v.emaFast = k; v.emaSlow = k; }
  else {
    v.emaFast += (k - v.emaFast) / BigInt(FAST);
    v.emaSlow += (k - v.emaSlow) / BigInt(SLOW);
  }

  const ans = (obj) => `${JSON.stringify(obj)}\n`;

  if (v.held) {
    v.streak = 0;
    if (k > v.peak) v.peak = k;
    const slowExit = v.emaFast * BPS < v.emaSlow * (BPS + BigInt(EXIT_BUF_BPS));
    const stopped = v.entry > 0n && k * BPS < v.entry * (BPS - BigInt(STOP_BPS));
    const trailed = v.peak > 0n && k * BPS < v.peak * (BPS - BigInt(TRAIL_BPS));
    const momExit = momBps !== null && momBps < -MOM_EXIT_BPS;
    if (slowExit || stopped || trailed || momExit) {
      // Sell the whole position: pct 100 makes the engine's want the whole
      // holdings, which is at least the position's value, so the engine
      // sells the whole position (mirror its exact quantity, dust aside).
      const e = equity(t);
      const q = (e * QTY_PER_UNIT) / k;
      const amount = q >= v.qty ? v.qty : q;
      if (amount === 0n) return HOLD;
      v.pending = { side: 'sell', amount, t };
      return ans({ action: 'sell', pct: 100 });
    }
    return HOLD;
  }

  // Not holding: enter only on a clear slow uptrend with enough history,
  // a strong N-candle momentum (outside flat-market noise) and, when
  // enabled, a new N-candle high; the whole signal must hold CONFIRM
  // closes in a row so one noisy candle cannot trigger an entry.
  if (v.closes.length < MIN_HISTORY) return HOLD;
  const entryOk = v.emaFast * BPS > v.emaSlow * (BPS + BigInt(ENTRY_BUF_BPS)) &&
    momBps !== null && momBps >= MOM_ENTRY_BPS &&
    (HIGH_N === 0 || newHigh);
  v.streak = entryOk ? v.streak + 1 : 0;
  if (!entryOk || v.streak < CONFIRM) return HOLD;
  const e = equity(t);
  if (e <= 0n) return HOLD;
  const spend = (e * BigInt(BUY_PCT)) / 100n;
  const avail = btc - priorBuySpend(t) - buysThisStep;
  if (spend <= 0n || spend > avail) return HOLD;
  buysThisStep += spend;
  v.pending = { side: 'buy', amount: spend, t };
  v.streak = 0;
  return ans({ action: 'buy', pct: BUY_PCT });
}

async function* stdinLines() {
  let rest = Buffer.alloc(0);
  for await (const chunk of process.stdin) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

for await (const line of stdinLines()) {
  const out = decide(line);
  if (!process.stdout.write(out)) await new Promise((r) => process.stdout.once('drain', r));
}
