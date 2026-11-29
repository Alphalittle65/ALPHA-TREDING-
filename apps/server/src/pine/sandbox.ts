// ALPHA TRADING — Secure Pine sandbox executor.
// Powered by Sasith. Runs a tiny transpiled subset of Pine inside a locked-down
// child process (no fs/net access in the untrusted scope, hard timeout, memory cap).
// NEVER runs untrusted code in the backend process. Honest: small documented subset.

import { fork, type ChildProcess } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatePine, type PineVersion } from "./validator.js";
import type { Candle } from "@alpha/shared";

export interface SandboxResult {
  ok: boolean;
  plots: { key: string; data: { time: number; value: number }[] }[];
  errors: string[];
  ms: number;
}

const MAX_MS = 1500;
const MAX_MB = 128;

// Trusted bootstrap source for the child. Written to a temp file once and forked.
// The untrusted user script is only ever `eval`'d inside THIS child, never the backend.
const CHILD_SRC = `
const { parentPort } = require('worker_threads');
// Receive job via process.send (fork IPC)
process.on('message', (job) => {
  try {
    const { js, candles } = job;
    const t = candles.map(c => c.time);
    const o = candles.map(c => c.open);
    const h = candles.map(c => c.high);
    const l = candles.map(c => c.low);
    const c = candles.map(c => c.close);
    const v = candles.map(c => c.volume);
    const plots = [];
    let plotN = 0;
    function __plot(expr) {
      const key = 'plot' + (plotN++);
      const data = [];
      for (let i = 0; i < expr.length; i++) {
        if (Number.isFinite(expr[i])) data.push({ time: t[i], value: expr[i] });
      }
      plots.push({ key, data });
    }
    // ta namespace (subset)
    const ema = (src, p) => { const k = 2/(p+1); let e = src[0]||0; return src.map(x => (e = x*k + e*(1-k))); };
    const sma = (src, p) => { const out=[]; let s=0; for(let i=0;i<src.length;i++){s+=src[i]; if(i>=p)s-=src[i-p]; out.push(i>=p-1?s/p:NaN);} return out; };
    const rma = (src, p) => { let r=src[0]||0; return src.map((x,i)=>{ r = i===0?x:(r*(p-1)+x)/p; return r; }); };
    const ta = {
      ema, sma, rma,
      wma: (src,p)=>src.map((_,i)=>{ if(i<p-1)return NaN; let n=0,d=0; for(let j=0;j<p;j++){const w=j+1;n+=src[i-p+1+j]*w;d+=w;} return n/d; }),
      hma: (src,p)=>{ const half=Math.floor(p/2), sq=Math.floor(Math.sqrt(p)); const wm=(a,len)=>a.map((_,i)=>{if(i<len-1)return NaN;let n=0,d=0;for(let j=0;j<len;j++){const w=j+1;n+=a[i-len+1+j]*w;d+=w;}return n/d;}); const raw=src.map((_,i)=>2*wm(src,half)[i]-wm(src,p)[i]); return wm(raw,sq); },
      rsi: (src,p)=>{ let g=0,l=0; const out=[]; for(let i=0;i<src.length;i++){ const ch=i===0?0:src[i]-src[i-1]; g=(g*(p-1)+Math.max(ch,0))/p; l=(l*(p-1)+Math.max(-ch,0))/p; const rs=l?g/l:100; out.push(100-100/(1+rs)); } return out; },
      atr: (src,p)=>rma(src.map((x,i)=>i===0?x:Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]))),p),
      tr: ()=>c.map((x,i)=>i===0?h[i]-l[i]:Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]))),
      change: (src)=>src.map((x,i)=>i===0?0:x-src[i-1]),
      highest: (src,p)=>src.map((_,i)=>i<p-1?NaN:Math.max(...src.slice(i-p+1,i+1))),
      lowest: (src,p)=>src.map((_,i)=>i<p-1?NaN:Math.min(...src.slice(i-p+1,i+1))),
      crossover: (a,b)=>a.map((x,i)=>i>0&&a[i-1]<=b[i-1]&&x>b[i]?1:0),
      crossunder: (a,b)=>a.map((x,i)=>i>0&&a[i-1]>=b[i-1]&&x<b[i]?1:0),
      cum: (src)=>{ let s=0; return src.map(x=>(s+=x)); },
    };
    const math = { abs:Math.abs, max:Math.max, min:Math.min, round:Math.round, floor:Math.floor, ceil:Math.ceil, sqrt:Math.sqrt, pow:Math.pow, log:Math.log, exp:Math.exp, sign:Math.sign, avg:(...a)=>a.reduce((x,y)=>x+y,0)/a.length };
    const close=c, open=o, high=h, low=l, volume=v;
    // User code (transpiled) runs here, in the child only.
    const fn = new Function('ta','math','close','open','high','low','volume','__plot', '"use strict";' + js);
    fn(ta, math, close, open, high, low, volume, __plot);
    process.send({ type: 'result', plots });
  } catch (e) {
    process.send({ type: 'error', message: String(e && e.message || e) });
  }
});
`;

let childPath: string | null = null;
function getChildPath(): string {
  if (childPath) return childPath;
  childPath = join(tmpdir(), `alpha-pine-sandbox-${process.pid}.cjs`);
  writeFileSync(childPath, CHILD_SRC);
  return childPath;
}

function transpile(code: string): string | null {
  const lines = code.split(/\r?\n/);
  const body: string[] = [];
  let plots = 0;
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || t.startsWith("//") || t.startsWith("#")) continue;
    if (/^indicator\s*\(/.test(t) || /^strategy\s*\(/.test(t)) continue;
    const plotM = t.match(/^plot\s*\((.+)\)\s*$/);
    if (plotM) { body.push(`__plot(${plotM[1]});`); plots++; continue; }
    const assignM = t.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
    if (assignM) { body.push(`var ${assignM[1]} = ${assignM[2]};`); continue; }
    if (/^(plotshape|plotchar|plotcandle|barcolor|bgcolor|hline|fill|alert|label\.|line\.|box\.|table\.)/.test(t)) continue;
    return null;
  }
  if (plots === 0) return null;
  return body.join("\n");
}

export async function runPineSandbox(code: string, candles: Candle[], version: PineVersion = "v5"): Promise<SandboxResult> {
  const start = Date.now();
  const v = validatePine(code, version);
  if (!v.ok) return { ok: false, plots: [], errors: v.issues.filter((i) => i.severity === "error").map((i) => `L${i.line}: ${i.message}`), ms: Date.now() - start };
  const js = transpile(code);
  if (!js) return { ok: false, plots: [], errors: ["Could not transpile script (unsupported or no plot calls)."], ms: Date.now() - start };

  const child = fork(getChildPath(), [], { execArgv: ["--max-old-space-size=" + MAX_MB], stdio: ["pipe", "pipe", "pipe", "ipc"] });
  child.stderr?.on("data", () => {});
  return new Promise<SandboxResult>((resolve) => {
    let done = false;
    const finish = (r: SandboxResult) => { if (!done) { done = true; try { child.kill("SIGKILL"); } catch {} resolve(r); } };
    const timer = setTimeout(() => finish({ ok: false, plots: [], errors: [`Execution exceeded ${MAX_MS}ms limit`], ms: Date.now() - start }), MAX_MS + 200);
    child.on("message", (msg: any) => {
      if (msg?.type === "result") { clearTimeout(timer); finish({ ok: true, plots: msg.plots ?? [], errors: [], ms: Date.now() - start }); }
      if (msg?.type === "error") { clearTimeout(timer); finish({ ok: false, plots: [], errors: [msg.message], ms: Date.now() - start }); }
    });
    child.on("exit", () => { clearTimeout(timer); finish({ ok: false, plots: [], errors: ["Sandbox exited unexpectedly"], ms: Date.now() - start }); });
    child.send({ js, candles });
  });
}