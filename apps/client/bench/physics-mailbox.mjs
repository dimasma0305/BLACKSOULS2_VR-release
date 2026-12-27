// End-to-end worker cost including IPC. No browser, graphics, or display FPS.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import './load-destruction.mjs';
import { physicsPage } from '../src/world/destruction-cpu.js';

const count=192, frames=120, stride=20;
const before=pathToFileURL(resolve(process.argv[2],'world/rigid-worker.js')).href;
const after=new URL('../src/world/rigid-worker.js',import.meta.url).href;
const page=physicsPage(count,stride);
assert.ok(page.shared);
async function run(shared) {
  const worker=new Worker(new URL('./rigid-thread.mjs',import.meta.url),{workerData:{entry:shared?after:before}});
  try {
    assert.ok((await once(worker,'message'))[0].ready);
    let state=shared?page.state:new Float64Array(page.state.length);
    const create=[];
    state.fill(0);
    for(let i=0;i<count;i++) {
      state.set([i+1,(i%16)*2,10,2*(i>>4),0,0,0,1,0,-.1*i,0,0,0,0],i*stride);
      create.push(['add',i+1,[{box:[.25,.25,.25]}],{}]);
    }
    const elapsed=[],snapshot=[];
    for(let f=-10;f<frames;f++) {
      const branch=f===60;
      for(let i=0;i<count;i++) {
        if(branch) state[i*stride+2]=10;
        state.set([+branch,-Infinity,0],i*stride+15);
      }
      const commands=f===-10?create:branch?[['branch']]:[];
      const start=performance.now();
      worker.postMessage({state:shared && f>-10?null:state,shared,count,commands,gravity:1,dt:1/60,busy:true,walker:[null]},shared?[]:[state.buffer]);
      const [row]=await once(worker,'message');
      if(f>=0) elapsed.push(performance.now()-start);
      assert.equal(row.count,count);
      if(!shared) state=row.state;
      else assert.equal(row.shared,true);
      if(f===59 || f===60 || f===119) snapshot.push(Array.from(state.subarray(0,count*stride)));
    }
    return {elapsed,snapshot};
  } finally { await worker.terminate(); }
}
const samples=[[],[]];
for(let i=0;i<4;i++) {
  const rows=[];
  for(const side of i%2?[1,0]:[0,1]) {
    rows[side]=await run(!!side);
    samples[side].push(...rows[side].elapsed);
  }
  assert.deepEqual(rows[0].snapshot,rows[1].snapshot);
}
for(const [i,series] of samples.entries()) {
  series.sort((a,b)=>a-b);
  console.log(i?'Shared':'Transfer',series.length,'ticks, median/p95/p99/worst ms',
    [.5,.95,.99,1].map(q=>+series[Math.ceil(series.length*q)-1].toFixed(3)));
}
