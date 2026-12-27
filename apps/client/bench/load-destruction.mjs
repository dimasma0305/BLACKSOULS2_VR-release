// node --import ./apps/client/bench/load-destruction.mjs --test ...
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { prepareDestruction, kernel } from '../src/world/destruction-cpu.js';
const shared=process.env.SOULS_TEST_PRIVATE!=='1';
const file=shared?'destruction-shared.wasm':'destruction.wasm';
assert.ok(await prepareDestruction(readFileSync(new URL('../src/world/'+file,import.meta.url))));
assert.equal(kernel.shared,shared);

// When both builds already have the Rust module, initialize the saved
// client in the same mode before either side of the CPU fixture runs.
if (process.env.SOULS_BENCH_PREVIOUS) {
  const base=pathToFileURL(resolve(process.env.SOULS_BENCH_PREVIOUS,'world')+'/');
  const old=await import(new URL('destruction-cpu.js',base));
  assert.ok(await old.prepareDestruction(readFileSync(new URL(file,base))));
  assert.equal(old.kernel.shared,shared);
}
