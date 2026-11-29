// ALPHA TRADING — Pine Script compatibility layer (validator + sandbox).
// Powered by Sasith. HONEST: this is an incremental subset of Pine v4/v5/v6,
// NOT full TradingView compatibility. Unsupported syntax yields clear errors.

export type PineVersion = "v3" | "v4" | "v5" | "v6";

export interface PineIssue {
  line: number;
  column?: number;
  message: string;
  severity: "error" | "warning";
}
export interface ValidationResult {
  ok: boolean;
  issues: PineIssue[];
  version: PineVersion;
  supported: string[];
  unsupported: string[];
}

// Functions/namespaces we actually implement in the sandbox.
const SUPPORTED = new Set([
  "indicator", "plot", "plotshape", "plotchar", "plotcandle", "barcolor", "bgcolor",
  "hline", "fill", "alert", "alertcondition", "label", "line", "box", "table",
  "ta.ema", "ta.sma", "ta.wma", "ta.rma", "ta.vwma", "ta.hma", "ta.rsi", "ta.macd",
  "ta.stoch", "ta.atr", "ta.tr", "ta.crossover", "ta.crossunder", "ta.c", "ta.high",
  "ta.low", "ta.open", "ta.close", "ta.volume", "ta.change", "ta.highest", "ta.lowest",
  "ta.barssince", "ta.valuewhen", "ta.pivothigh", "ta.pivotlow", "ta.cum",
  "math.abs", "math.max", "math.min", "math.round", "math.floor", "math.ceil",
  "math.sqrt", "math.pow", "math.log", "math.exp", "math.sign", "math.avg",
  "str.tostring", "str.format", "color", "input", "input.int", "input.float",
  "input.bool", "input.string", "input.source", "input.timeframe", "input.session",
  "request.security", "time", "timeframe", "syminfo", "barstate", "dayofweek",
  "year", "month", "dayofmonth", "hour", "minute", "second", "timenow",
]);

// A curated list of commonly-used but UNsupported functions for honest messaging.
const KNOWN_UNSUPPORTED = new Set([
  "library", "import", "export", "method", "type", "enum", "varip", "matrix",
  "map", "array", "vector", "chart.point", "linefill", "polyline", "switch",
]);

const DECL_RE = /^\s*(indicator|strategy|library)\s*\(/m;
const FORBIDDEN = [/\brequire\s*\(/, /\bimport\s+/, /\bchild_process\b/, /\bfs\b/, /\bprocess\b/, /\beval\b/, /\bFunction\s*\(/, /<\/?script/i];

export function validatePine(code: string, version: PineVersion = "v5"): ValidationResult {
  const issues: PineIssue[] = [];
  const lines = code.split(/\r?\n/);
  const supported = new Set<string>();
  const unsupported = new Set<string>();

  if (!DECL_RE.test(code)) {
    issues.push({ line: 1, message: `Missing declaration. Expected 'indicator(...)' (or 'strategy(...)').`, severity: "error" });
  }

  // version pragma check
  const pragma = code.match(/# *@version\s*(\d+)/);
  if (pragma) {
    const v = Number(pragma[1]);
    if (v < 3 || v > 6) issues.push({ line: 1, message: `Unsupported Pine version v${v}. Supported: v3–v6.`, severity: "error" });
  }

  lines.forEach((raw, idx) => {
    const line = idx + 1;
    const text = raw.trim();
    if (!text || text.startsWith("//")) return;

    for (const re of FORBIDDEN) {
      if (re.test(text)) issues.push({ line, message: `Forbidden token in sandbox: ${text.slice(0, 40)}`, severity: "error" });
    }

    // detect function calls name(... including namespaces
    const callRe = /\b([a-zA-Z_][\w]*(?:\.[a-zA-Z_][\w]*)*)\s*\(/g;
    let m: RegExpExecArray | null;
    while ((m = callRe.exec(text))) {
      const name = m[1];
      // skip language keywords / control flow
      if (["if", "for", "while", "switch", "and", "or", "not"].includes(name)) continue;
      if (SUPPORTED.has(name)) { supported.add(name); continue; }
      if (KNOWN_UNSUPPORTED.has(name) || name.startsWith("array.") || name.startsWith("matrix.") || name.startsWith("map.")) {
        unsupported.add(name);
        issues.push({ line, message: `'${name}' is not supported by the Alpha sandbox yet.`, severity: "error" });
      }
      // unknown identifiers are allowed (could be user vars / builtins) — not an error
    }

    // varip is v4+ only and unsupported
    if (/\bvarip\b/.test(text)) {
      unsupported.add("varip");
      issues.push({ line, message: "'varip' is not supported (mutable series persistence).", severity: "error" });
    }
  });

  const ok = !issues.some((i) => i.severity === "error");
  return { ok, issues, version, supported: [...supported], unsupported: [...unsupported] };
}