// ALPHA TRADING — Footprint / order-flow reconstruction from public trade data.
// Powered by Sasith. Honest: reconstructs trade-based Bid/Ask footprint from
// Binance aggregate trades (price, qty, aggressor side). Does NOT fabricate
// order-book history or participant identities.

export interface Trade {
  time: number;      // seconds
  price: number;
  qty: number;
  isBuyerMaker: boolean; // true => aggressor is SELL (hit the bid); false => aggressor is BUY (lifted the ask)
}

export interface FootprintCell {
  price: number;
  bid: number;   // volume traded at bid (aggressor sell)
  ask: number;   // volume traded at ask (aggressor buy)
  delta: number; // ask - bid
  total: number;
}

export interface FootprintCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  cells: FootprintCell[];
  poc: number;          // point of control (max total volume price)
  valueAreaHigh: number;
  valueAreaLow: number;
  delta: number;        // net delta for the candle
  cvd: number;          // cumulative delta up to & incl this candle
  imbalances: { price: number; type: "ask" | "bid"; ratio: number }[];
  stacked: { price: number; type: "ask" | "bid"; count: number }[];
  absorption: number[];  // prices flagged as absorption candidates
  exhaustion: number[];  // prices flagged as exhaustion candidates
}

export interface FootprintOptions {
  tickSize: number;       // price bin size
  imbalanceRatio: number; // e.g. 3 => ask >= 3x bid flags ask imbalance
  valueAreaPct: number;   // e.g. 0.7 => 70% value area
}

export const DEFAULT_FOOTPRINT_OPTIONS: FootprintOptions = {
  tickSize: 0.1,
  imbalanceRatio: 3,
  valueAreaPct: 0.7,
};

function binPrice(price: number, tick: number): number {
  return Math.round(price / tick) * tick;
}

// Aggregate trades into footprint candles grouped by candle time boundary.
export function buildFootprint(
  trades: Trade[],
  candleTimes: number[],       // sorted unique candle open times (seconds)
  tfSeconds: number,
  opts: FootprintOptions = DEFAULT_FOOTPRINT_OPTIONS,
): FootprintCandle[] {
  const tick = opts.tickSize || 0.1;
  // bucket trades by candle time
  const byCandle = new Map<number, Trade[]>();
  for (const t of trades) {
    const ct = Math.floor(t.time / tfSeconds) * tfSeconds;
    if (!byCandle.has(ct)) byCandle.set(ct, []);
    byCandle.get(ct)!.push(t);
  }

  const out: FootprintCandle[] = [];
  let cvd = 0;
  const times = candleTimes.length ? candleTimes : [...byCandle.keys()].sort((a, b) => a - b);

  for (const ct of times) {
    const cTrades = byCandle.get(ct) ?? [];
    if (!cTrades.length) continue;
    const cellsMap = new Map<number, FootprintCell>();
    let open = cTrades[0].price;
    let high = -Infinity, low = Infinity, close = cTrades[cTrades.length - 1].price;
    let candleDelta = 0;
    for (const t of cTrades) {
      const p = binPrice(t.price, tick);
      if (!cellsMap.has(p)) cellsMap.set(p, { price: p, bid: 0, ask: 0, delta: 0, total: 0 });
      const cell = cellsMap.get(p)!;
      if (t.isBuyerMaker) { cell.bid += t.qty; candleDelta -= t.qty; } // aggressor sell
      else { cell.ask += t.qty; candleDelta += t.qty; }               // aggressor buy
      cell.delta = cell.ask - cell.bid;
      cell.total = cell.ask + cell.bid;
      high = Math.max(high, t.price);
      low = Math.min(low, t.price);
    }
    const cells = [...cellsMap.values()].sort((a, b) => a.price - b.price);
    cvd += candleDelta;

    // POC
    let poc = cells[0]?.price ?? close;
    let maxVol = -1;
    for (const c of cells) if (c.total > maxVol) { maxVol = c.total; poc = c.price; }

    // Value area: expand around POC until valueAreaPct of total volume covered
    const totalVol = cells.reduce((s, c) => s + c.total, 0);
    const target = totalVol * opts.valueAreaPct;
    let pocIdx = cells.findIndex((c) => c.price === poc);
    let vlo = pocIdx, vhi = pocIdx, acc = cells[pocIdx]?.total ?? 0;
    while (acc < target && (vlo > 0 || vhi < cells.length - 1)) {
      const below = vlo > 0 ? cells[vlo - 1].total : -1;
      const above = vhi < cells.length - 1 ? cells[vhi + 1].total : -1;
      if (above >= below) { vhi++; acc += cells[vhi].total; }
      else { vlo--; acc += cells[vlo].total; }
    }
    const valueAreaLow = cells[vlo]?.price ?? low;
    const valueAreaHigh = cells[vhi]?.price ?? high;

    // Imbalances (single-cell diagonal proxy): ask vs bid ratio
    const imbalances: FootprintCandle["imbalances"] = [];
    for (const c of cells) {
      if (c.bid > 0 && c.ask >= c.bid * opts.imbalanceRatio) imbalances.push({ price: c.price, type: "ask", ratio: c.ask / (c.bid || 1) });
      else if (c.ask > 0 && c.bid >= c.ask * opts.imbalanceRatio) imbalances.push({ price: c.price, type: "bid", ratio: c.bid / (c.ask || 1) });
    }

    // Stacked imbalances: consecutive same-direction imbalance bins
    const stacked: FootprintCandle["stacked"] = [];
    let runType: "ask" | "bid" | null = null, runCount = 0, runStart = 0;
    const imbSorted = [...imbalances].sort((a, b) => a.price - b.price);
    for (let i = 0; i < imbSorted.length; i++) {
      const im = imbSorted[i];
      if (im.type === runType && im.price - runStart <= tick * 1.5) { runCount++; }
      else {
        if (runType && runCount >= 3) stacked.push({ price: runStart, type: runType, count: runCount });
        runType = im.type; runCount = 1; runStart = im.price;
      }
    }
    if (runType && runCount >= 3) stacked.push({ price: runStart, type: runType, count: runCount });

    // Absorption heuristic: high total volume at a price with LOW net delta
    // (heavy two-sided trade absorbing directional pressure). Documented heuristic.
    const absorption: number[] = [];
    for (const c of cells) {
      const maxCell = Math.max(...cells.map((x) => x.total), 1);
      if (c.total >= maxCell * 0.5 && Math.abs(c.delta) <= c.total * 0.1) absorption.push(c.price);
    }
    // Exhaustion heuristic: a large cell (>= 50% of the candle's max cell volume)
    // with heavily one-sided delta (>= 80%) — a directional blow-off that often
    // exhausts. Documented heuristic, not a guarantee.
    const maxCellTotal = Math.max(...cells.map((c) => c.total), 1);
    const exhaustion: number[] = [];
    for (const c of cells) {
      if (c.total >= maxCellTotal * 0.5 && Math.abs(c.delta) >= c.total * 0.8) exhaustion.push(c.price);
    }

    out.push({ time: ct, open, high, low, close, cells, poc, valueAreaHigh, valueAreaLow, delta: candleDelta, cvd, imbalances, stacked, absorption, exhaustion });
  }
  return out;
}

// Build a volume-profile summary (POC/VAH/VAL) from footprint candles.
export function volumeProfile(candles: FootprintCandle[], valueAreaPct = 0.7) {
  const map = new Map<number, number>();
  for (const c of candles) for (const cell of c.cells) map.set(cell.price, (map.get(cell.price) ?? 0) + cell.total);
  const rows = [...map.entries()].map(([price, vol]) => ({ price, vol })).sort((a, b) => a.price - b.price);
  if (!rows.length) return { poc: 0, vah: 0, val: 0, rows, totalVol: 0 };
  let poc = rows[0], max = -1;
  for (const r of rows) if (r.vol > max) { max = r.vol; poc = r; }
  const totalVol = rows.reduce((s, r) => s + r.vol, 0);
  const target = totalVol * valueAreaPct;
  let idx = rows.indexOf(poc), lo = idx, hi = idx, acc = poc.vol;
  while (acc < target && (lo > 0 || hi < rows.length - 1)) {
    const below = lo > 0 ? rows[lo - 1].vol : -1;
    const above = hi < rows.length - 1 ? rows[hi + 1].vol : -1;
    if (above >= below) { hi++; acc += rows[hi].vol; } else { lo--; acc += rows[lo].vol; }
  }
  return { poc: poc.price, vah: rows[hi].price, val: rows[lo].price, rows, totalVol };
}