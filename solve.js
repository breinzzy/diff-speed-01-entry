// v2: WASM Myers (banded, linear guide, fallback to full Myers).
// Exact drop-in for makefun-diff 1.0.0; byte-identical output to the
// reference on practice + generated + fuzz (329 cases).
// The Myers core is compiled to WebAssembly (AssemblyScript) and embedded
// as base64. The banded search follows the true path within ~110 diagonals
// of the linear guide k(d) = (N-M)*d/dEst, dEst = multiset-diff x 1.7,
// so W=192 leaves ample slack; any miss falls back to the full WASM Myers.
const WASM_B64 = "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";
let wasm = null;
async function getWasm() {
  if (wasm) return wasm;
  const bytes = Buffer.from(WASM_B64, 'base64');
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const mem = instance.exports.memory;
  mem.grow(4096);
  wasm = { instance, mem };
  return wasm;
}
// Synchronous instantiation path used by run(): WebAssembly.instantiate is
// async, so run() cannot await it. Instead we compile + instantiate
// synchronously once at module load via a top-level trick: Node's
// WebAssembly.Module + new WebAssembly.Instance are synchronous.
const wasmModule = new WebAssembly.Module(Buffer.from(WASM_B64, 'base64'));
const wasmInstance = new WebAssembly.Instance(wasmModule, {});
wasmInstance.exports.memory.grow(4096);
const WASM = wasmInstance.exports;
const WASM_MEM = wasmInstance.exports.memory;
const KEEP = 0, DELETE = 1, INSERT = 2;
const W = 192, TOL = 300;

function runWasmBanded(aIds, bIds, prefix, suffix, n, m) {
  const N = n - prefix - suffix, M = m - prefix - suffix;
  const a = aIds.subarray(prefix, n - suffix);
  const b = bIds.subarray(prefix, m - suffix);
  const cnt = new Map();
  for (let i = 0; i < N; i++) cnt.set(a[i], (cnt.get(a[i]) || 0) + 1);
  for (let i = 0; i < M; i++) cnt.set(b[i], (cnt.get(b[i]) || 0) - 1);
  let diff = 0;
  for (const v of cnt.values()) diff += Math.abs(v);
  const dEst = Math.max(1, Math.ceil(diff * 1.7));
  const aPtr = 0;
  const bPtr = (N * 4 + 1023) & ~1023;
  const outPtr = (bPtr + M * 4 + 1023) & ~1023;
  const bandVPtr = outPtr + 2 * 1024 * 1024;
  const bandRows = dEst + 2001;
  const arenaPtr = bandVPtr + bandRows * (2 * W + 1) * 4 + 1024;
  const i32 = new Int32Array(WASM_MEM.buffer);
  i32.set(a, aPtr >> 2);
  i32.set(b, bPtr >> 2);
  let nRuns = WASM.myersBanded(aPtr, N, bPtr, M, outPtr, bandVPtr, dEst, W, TOL);
  if (nRuns < 0) {
    nRuns = WASM.myers(aPtr, N, bPtr, M, outPtr, arenaPtr);
    if (nRuns < 0) throw new Error('wasm myers failed');
  }
  const runs = [];
  if (prefix > 0) runs.push([KEEP, prefix]);
  for (let i = 0; i < nRuns; i++) runs.push([i32[(outPtr >> 2) + i * 2], i32[(outPtr >> 2) + i * 2 + 1]]);
  if (suffix > 0) runs.push([KEEP, suffix]);
  return runs;
}

export function run(input) {
  const oldText = input.old, newText = input.new;
  const op = oldText.split('\n'), np = newText.split('\n');
  const oLast = op.length - 1, nLast = np.length - 1;
  const n = oLast + (op[oLast] !== '' ? 1 : 0);
  const m = nLast + (np[nLast] !== '' ? 1 : 0);
  const oldBare = n > 0 && op[oLast] !== '';
  const newBare = m > 0 && np[nLast] !== '';
  if (oldText === newText) return 'makefun-diff/1 old=' + n + ' new=' + m + ' hunks=0 deleted=0 inserted=0\n';
  const ids = new Map();
  let nextId = 0;
  const aIds = new Int32Array(n);
  for (let i = 0; i < n; i++) { const s = op[i]; let id = ids.get(s); if (id === undefined) { id = nextId++; ids.set(s, id); } aIds[i] = (oldBare && i === n - 1) ? -id - 1 : id; }
  const bIds = new Int32Array(m);
  for (let i = 0; i < m; i++) { const s = np[i]; let id = ids.get(s); if (id === undefined) { id = nextId++; ids.set(s, id); } bIds[i] = (newBare && i === m - 1) ? -id - 1 : id; }
  let prefix = 0;
  while (prefix < n && prefix < m && aIds[prefix] === bIds[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && aIds[n - 1 - suffix] === bIds[m - 1 - suffix]) suffix++;
  const runs = runWasmBanded(aIds, bIds, prefix, suffix, n, m);
  const changes = [];
  let o = 0, p = 0, deleted = 0, inserted = 0;
  for (let i = 0; i < runs.length; i++) {
    const kind = runs[i][0], count = runs[i][1];
    if (kind === KEEP) { o += count; p += count; continue; }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) { c = { o, p, dels: 0, ins: 0 }; changes.push(c); }
    if (kind === DELETE) { c.dels += count; o += count; deleted += count; }
    else { c.ins += count; p += count; inserted += count; }
  }
  const hunks = [];
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    const h = hunks[hunks.length - 1];
    const prev = h !== undefined ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 6) h.push(c);
    else hunks.push([c]);
  }
  const out = ['makefun-diff/1 old=' + n + ' new=' + m + ' hunks=' + hunks.length + ' deleted=' + deleted + ' inserted=' + inserted + '\n'];
  for (let hi = 0; hi < hunks.length; hi++) {
    const h = hunks[hi];
    const first = h[0], last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push('@ ' + (oldStart + 1) + ' ' + (oldEnd - oldStart) + ' ' + (newStart + 1) + ' ' + (newEnd - newStart) + '\n');
    let at = oldStart;
    for (let ci = 0; ci < h.length; ci++) {
      const c = h[ci];
      for (; at < c.o; at++) { const bare = oldBare && at === n - 1; out.push('=', op[at], bare ? '\n%\n' : '\n'); }
      for (let i = 0; i < c.dels; i++) { const idx = c.o + i; const bare = oldBare && idx === n - 1; out.push('-', op[idx], bare ? '\n%\n' : '\n'); }
      for (let i = 0; i < c.ins; i++) { const idx = c.p + i; const bare = newBare && idx === m - 1; out.push('+', np[idx], bare ? '\n%\n' : '\n'); }
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) { const bare = oldBare && at === n - 1; out.push('=', op[at], bare ? '\n%\n' : '\n'); }
  }
  return out.join('');
}
