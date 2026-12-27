// Node adapter for the same physics worker entry point used by the game.
import { parentPort, workerData } from 'node:worker_threads';
globalThis.postMessage=(packet,transfer)=>parentPort.postMessage(packet,transfer);
await import(workerData?.entry || '../src/world/rigid-worker.js');
parentPort.on('message',data=>globalThis.onmessage({data}));
