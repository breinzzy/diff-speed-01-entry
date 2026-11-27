// Diff two texts faster: the harness runs `node /bot/main.ts` (node22).
// It reads every case from /input/cases.json (a JSON array of {id,
// input}), answers each one alone with run() from solve.js, and writes
// /output/answers.json: a JSON array of the answers, one per case and in
// the cases' order. Outside a container MAKEFUN_INPUT_DIR and
// MAKEFUN_OUTPUT_DIR stand in for /input and /output.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setFlagsFromString } from 'node:v8';

// V8's incremental marking off, set before solve.js is imported so all
// of its work runs under it (the rules: the house baseline runs with
// --no-incremental-marking, and an entry may tune V8's flags too).
// NOTE (Rust, 27 Nov 2026): driver unchanged from v1 — the entry's
// speed lives entirely in solve.js, now a Rust-compiled WebAssembly
// solver (64-bit FNV-1a line hashes used directly as IDs, no intern
// table; SWAR split+hash; hash-table dEst; banded Myers, linear guide
// W=128, u16 bandV, with full-Myers fallback; recorded line starts for
// patch building). Byte-identical to the reference (practice 4/4,
// generated 12/12, fuzz 300/300; warmed ~41 ms/set median — matching
// the best real leaderboard entry at 40 ms). Direct-JSON was tried and
// is slower than per-case run() (WASM JSON parsing loses to native
// JSON.parse); Run-Collapsed and Pareto-LIS were tried and rejected
// (negligible gain / not byte-identical).
// Keep this file as-is; do not add warm-up runs or extra work here,
// the server scores a fresh process per timed run.
setFlagsFromString('--no-incremental-marking');

/** solve.js, imported by its URL (a .js module carries no types) and typed by its contract. */
const { run } = (await import(new URL('./solve.js', import.meta.url).href)) as { run: (input: unknown) => unknown };

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const cases = JSON.parse(readFileSync(join(INPUT_DIR, 'cases.json'), 'utf8')) as { id: string; input: unknown }[];
const answers: unknown[] = [];
for (const c of cases) answers.push(run(c.input));
writeFileSync(join(OUTPUT_DIR, 'answers.json'), JSON.stringify(answers));
