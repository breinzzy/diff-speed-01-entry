// Fast exact drop-in for makefun-diff 1.0.0 (diff-speed-01).
//
// Same answer as the house baseline on every input, by the rule in the
// header of vendor/makefun-diff/index.js: a text is cut after every \n
// (a \r is part of its line, a last line with no \n is a line too); the
// common prefix of lines is kept, then the common suffix of the lines
// left; between them Myers's greedy search from the first lines, keeping
// on each diagonal the path reaching furthest into the old text and, when
// a deletion and an insertion reach the same point, the deletion's,
// never moving past either text's end, pruning no edge diagonal, and
// following every run of equal lines as far as it goes; the first path to
// reach both ends is the script. The patch: one header line, then hunks
// with 3 kept lines of context, runs at most 6 kept lines apart sharing
// a hunk, deletions before insertions in a run, a bare last line written
// with a newline plus "%". Identical texts are the header line alone.
//
// Speed vs the baseline: the baseline keeps one linked-list path object
// per (d, k) step (millions of allocations, then a long GC) and compares
// lines as strings. This version interns every line to a small int id
// once (one Map shared by both texts; a bare last line takes a distinct
// negative id, so it never equals a terminated line), then runs Myers on
// small Int32Array V-vectors, one per d, kept for an exact backtrack.
// The forward loop and the backtrack both use the baseline's tie-break
// (deletion wins when it reaches at least as far into the old text),
// and the backtrack recovers snake lengths from differences of V values
// instead of re-scanning lines. The patch is built straight from the
// split parts (no line strings are ever built) and joined once.

const KEEP = 0;
const DELETE = 1;
const INSERT = 2;

/** makefun-diff 1.0.0's answer for one case's input. */
export function run(input) {
  const oldText = input.old;
  const newText = input.new;

  // Split once. Line i of a text is parts[i]; it ends with "\n" unless
  // it is the text's last line and the text does not end with one.
  const op = oldText.split('\n');
  const np = newText.split('\n');
  const oLast = op.length - 1;
  const nLast = np.length - 1;
  const n = oLast + (op[oLast] !== '' ? 1 : 0);
  const m = nLast + (np[nLast] !== '' ? 1 : 0);
  const oldBare = n > 0 && op[oLast] !== '';
  const newBare = m > 0 && np[nLast] !== '';

  // Identical texts are the first line alone.
  if (oldText === newText) {
    return `makefun-diff/1 old=${n} new=${m} hunks=0 deleted=0 inserted=0\n`;
  }

  // Intern lines: one id per distinct content; a bare last line takes
  // the negative of its content's id, so it never equals a terminated
  // line with the same content.
  const ids = new Map();
  let nextId = 0;
  const aIds = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const s = op[i];
    let id = ids.get(s);
    if (id === undefined) { id = nextId++; ids.set(s, id); }
    aIds[i] = (oldBare && i === n - 1) ? -id - 1 : id;
  }
  const bIds = new Int32Array(m);
  for (let i = 0; i < m; i++) {
    const s = np[i];
    let id = ids.get(s);
    if (id === undefined) { id = nextId++; ids.set(s, id); }
    bIds[i] = (newBare && i === m - 1) ? -id - 1 : id;
  }

  // Common prefix, then common suffix of what is left.
  let prefix = 0;
  while (prefix < n && prefix < m && aIds[prefix] === bIds[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && aIds[n - 1 - suffix] === bIds[m - 1 - suffix]) suffix++;

  const N = n - prefix - suffix;
  const M = m - prefix - suffix;
  const a = aIds.subarray(prefix, n - suffix);
  const b = bIds.subarray(prefix, m - suffix);

  // ---- Myers forward search. Vs[d][k+d] = old lines consumed
  // (post-snake) on diagonal k after d edits, or -1 when no path
  // reaches that diagonal. vp/vd are distinct small arrays, so the
  // JIT can keep loads and stores apart.
  const Vs = [];
  let D = -1;
  {
    const v0 = new Int32Array(1);
    let x = 0;
    while (x < N && x < M && a[x] === b[x]) x++;
    v0[0] = x;
    Vs.push(v0);
    if (x === N && x === M) D = 0;
  }
  for (let d = 1; D < 0; d++) {
    const vd = new Int32Array(2 * d + 1);
    const vp = Vs[d - 1];
    // vp index of diagonal k' is k' + (d-1): deletion reads k-1 at
    // k+d-2, insertion reads k+1 at k+d; both walk up by 2 per step.
    let iDel = -2;
    let iIns = 0;
    let done = false;
    for (let k = -d; k <= d; k += 2, iDel += 2, iIns += 2) {
      const xDown = k > -d ? vp[iDel] : -1;
      const xUp = k < d ? vp[iIns] : -1;
      const canDel = xDown >= 0 && xDown < N;
      const canIns = xUp >= 0 && xUp - (k + 1) < M;
      let x;
      // Deletion's reach is xDown + 1, insertion's is xUp; deletion
      // wins the tie, exactly as the baseline does.
      if (canDel && (!canIns || xDown >= xUp - 1)) {
        x = xDown + 1;
      } else if (canIns) {
        x = xUp;
      } else {
        vd[k + d] = -1;
        continue;
      }
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) { x++; y++; }
      vd[k + d] = x;
      if (x === N && y === M) { D = d; done = true; break; }
    }
    Vs.push(vd);
    if (done) break;
  }

  // ---- Backtrack from (D, N-M), recovering the exact script.
  // rev holds [kind, count] runs from the end backwards; same-kind
  // neighbours merge.
  const rev = [];
  const pushRev = (kind, count) => {
    if (count <= 0) return;
    const last = rev[rev.length - 1];
    if (last !== undefined && last[0] === kind) last[1] += count;
    else rev.push([kind, count]);
  };
  {
    let d = D;
    let k = N - M;
    let x = Vs[D][D + k];
    while (d > 0) {
      const vp = Vs[d - 1];
      const off = d - 1;
      const xDown = k > -d ? vp[k - 1 + off] : -1;
      const xUp = k < d ? vp[k + 1 + off] : -1;
      const canDel = xDown >= 0 && xDown < N;
      const canIns = xUp >= 0 && xUp - (k + 1) < M;
      let del;
      if (canDel && (!canIns || xDown >= xUp - 1)) del = true;
      else if (canIns) del = false;
      else throw new Error('diff-speed: backtrack found no step');
      let xStep, prevK;
      if (del) { xStep = xDown + 1; prevK = k - 1; }
      else { xStep = xUp; prevK = k + 1; }
      pushRev(KEEP, x - xStep);
      pushRev(del ? DELETE : INSERT, 1);
      x = del ? xDown : xUp;
      k = prevK;
      d--;
    }
    pushRev(KEEP, x);
    rev.reverse();
  }

  // Runs of the whole texts: the kept prefix, the middle script, the
  // suffix.
  const runs = [];
  if (prefix > 0) runs.push([KEEP, prefix]);
  for (let i = 0; i < rev.length; i++) runs.push(rev[i]);
  if (suffix > 0) runs.push([KEEP, suffix]);

  // ---- Patch (same shape as the baseline's).
  const changes = [];
  let o = 0;
  let p = 0;
  let deleted = 0;
  let inserted = 0;
  for (let i = 0; i < runs.length; i++) {
    const kind = runs[i][0];
    const count = runs[i][1];
    if (kind === KEEP) { o += count; p += count; continue; }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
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

  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (let hi = 0; hi < hunks.length; hi++) {
    const h = hunks[hi];
    const first = h[0];
    const last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (let ci = 0; ci < h.length; ci++) {
      const c = h[ci];
      for (; at < c.o; at++) {
        const bare = oldBare && at === n - 1;
        out.push('=', op[at], bare ? '\n%\n' : '\n');
      }
      for (let i = 0; i < c.dels; i++) {
        const idx = c.o + i;
        const bare = oldBare && idx === n - 1;
        out.push('-', op[idx], bare ? '\n%\n' : '\n');
      }
      for (let i = 0; i < c.ins; i++) {
        const idx = c.p + i;
        const bare = newBare && idx === m - 1;
        out.push('+', np[idx], bare ? '\n%\n' : '\n');
      }
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) {
      const bare = oldBare && at === n - 1;
      out.push('=', op[at], bare ? '\n%\n' : '\n');
    }
  }
  return out.join('');
}
