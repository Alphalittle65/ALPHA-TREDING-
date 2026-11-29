import type { PaperAccount, PaperOrder, PaperPosition } from "@alpha/shared";

interface PersistedState {
  balance: number;
  startingBalance: number;
  feeRate: number;
  positions: Record<string, PaperPosition & { side: "LONG" | "SHORT" }>;
  orders: PaperOrder[];
  history: ClosedTrade[];
  realizedPnl: number;
}
export interface ClosedTrade {
  id: string;
  symbol: string;
  side: "LONG" | "SHORT";
  qty: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  roi: number;
  fee: number;
  closedAt: string;
}

export class PaperEngine {
  private s: PersistedState;
  constructor(raw?: string) {
    this.s = this.fresh();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.positions) {
          this.s = { ...this.s, ...parsed };
        }
      } catch { /* keep fresh */ }
    }
  }
  private fresh(): PersistedState {
    return { balance: 100000, startingBalance: 100000, feeRate: 0.0004, positions: {}, orders: [], history: [], realizedPnl: 0 };
  }
  serialize(): string { return JSON.stringify(this.s); }

  reset(balance = 100000, feeRate = 0.0004) {
    this.s = this.fresh(); this.s.balance = balance; this.s.startingBalance = balance; this.s.feeRate = feeRate;
  }
  deposit(amount: number) { this.s.balance += amount; this.s.startingBalance += amount; }
  withdraw(amount: number) { this.s.balance = Math.max(0, this.s.balance - amount); }

  placeOrder(o: Omit<PaperOrder, "id" | "status" | "createdAt">, markPrice: number): PaperOrder {
    const order: PaperOrder = { ...o, id: Math.random().toString(36).slice(2, 10), status: "OPEN", createdAt: new Date().toISOString() };
    if (order.type === "MARKET") this.fill(order, markPrice);
    else this.s.orders.push(order);
    return order;
  }

  cancelOrder(id: string) {
    const o = this.s.orders.find((x) => x.id === id);
    if (o && o.status === "OPEN") o.status = "CANCELLED";
  }

  // Called on every mark price update to trigger limit/stop fills and liquidations.
  onMark(symbol: string, markPrice: number) {
    for (const o of this.s.orders) {
      if (o.status !== "OPEN" || o.symbol !== symbol) continue;
      if (o.type === "LIMIT") {
        if ((o.side === "BUY" && markPrice <= (o.price ?? 0)) || (o.side === "SELL" && markPrice >= (o.price ?? 0))) this.fill(o, markPrice);
      } else if (o.type === "STOP") {
        if ((o.side === "BUY" && markPrice >= (o.price ?? 0)) || (o.side === "SELL" && markPrice <= (o.price ?? 0))) this.fill(o, markPrice);
      }
    }
    // liquidation check
    for (const p of Object.values(this.s.positions)) {
      if (p.symbol !== symbol) continue;
      const lossSide = p.side === "LONG" ? markPrice <= p.liquidationPrice : markPrice >= p.liquidationPrice;
      if (lossSide) this.closePosition(symbol, markPrice, p.qty, true);
    }
  }

  private fill(order: PaperOrder, price: number) {
    order.status = "FILLED";
    order.filledPrice = price;
    const fee = order.qty * price * this.s.feeRate;
    this.s.balance -= fee;
    const key = order.symbol;
    const existing = this.s.positions[key];
    const dir = order.side === "BUY" ? 1 : -1;
    if (!existing || (existing.side === "LONG" && order.side === "SELL") || (existing.side === "SHORT" && order.side === "BUY")) {
      // open or reduce
      if (!existing) {
        this.s.positions[key] = this.makePosition(order.symbol, order.side === "BUY" ? "LONG" : "SHORT", order.qty, price);
      } else {
        this.reducePosition(existing, order.qty, price, fee);
      }
    } else {
      // add to position (weighted entry)
      const totalQty = existing.qty + order.qty;
      existing.entryPrice = (existing.entryPrice * existing.qty + price * order.qty) / totalQty;
      existing.qty = totalQty;
      this.recalc(existing);
    }
    void dir;
  }

  private makePosition(symbol: string, side: "LONG" | "SHORT", qty: number, price: number): PaperPosition & { side: "LONG" | "SHORT" } {
    const margin = (qty * price) / 10; // default 10x
    const p: PaperPosition & { side: "LONG" | "SHORT" } = {
      symbol, side, qty, entryPrice: price, markPrice: price, leverage: 10, margin,
      liquidationPrice: side === "LONG" ? price * 0.9 : price * 1.1,
      unrealizedPnl: 0, realizedPnl: 0, roi: 0,
    };
    return p;
  }

  private reducePosition(p: PaperPosition, qty: number, price: number, fee: number) {
    const closeQty = Math.min(qty, p.qty);
    const pnl = (price - p.entryPrice) * closeQty * (p.side === "LONG" ? 1 : -1) - fee;
    p.qty -= closeQty;
    p.realizedPnl += pnl;
    this.s.realizedPnl += pnl;
    this.s.balance += pnl;
    this.s.history.unshift({
      id: Math.random().toString(36).slice(2, 10), symbol: p.symbol, side: p.side, qty: closeQty,
      entryPrice: p.entryPrice, exitPrice: price, pnl, roi: (pnl / Math.max(1, p.margin)) * 100, fee, closedAt: new Date().toISOString(),
    });
    if (p.qty <= 1e-8) delete this.s.positions[p.symbol];
    else this.recalc(p);
  }

  closePosition(symbol: string, markPrice: number, qty?: number, liquidated = false) {
    const p = this.s.positions[symbol];
    if (!p) return;
    this.reducePosition(p, qty ?? p.qty, markPrice, 0);
    if (liquidated) this.s.balance = Math.max(0, this.s.balance);
  }

  private recalc(p: PaperPosition) {
    const diff = (p.markPrice - p.entryPrice) * (p.side === "LONG" ? 1 : -1);
    p.unrealizedPnl = diff * p.qty;
    p.roi = (p.unrealizedPnl / Math.max(1, p.margin)) * 100;
  }

  snapshot(marks: Record<string, number>): PaperAccount {
    let usedMargin = 0, unreal = 0;
    for (const p of Object.values(this.s.positions)) {
      const mark = marks[p.symbol] ?? p.markPrice;
      p.markPrice = mark;
      this.recalc(p);
      usedMargin += p.margin;
      unreal += p.unrealizedPnl;
      if (p.side === "LONG" ? mark <= p.liquidationPrice : mark >= p.liquidationPrice) this.closePosition(p.symbol, mark, undefined, true);
    }
    return {
      balance: this.s.balance,
      equity: this.s.balance + unreal,
      usedMargin,
      availableBalance: this.s.balance - usedMargin,
      positions: Object.values(this.s.positions),
      orders: this.s.orders.filter((o) => o.status === "OPEN"),
    };
  }

  history(): ClosedTrade[] { return this.s.history; }
}