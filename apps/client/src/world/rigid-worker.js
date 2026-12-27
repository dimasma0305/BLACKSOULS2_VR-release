import { loadPhysics } from './rigid-world.js';
import { RigidStep } from './rigid-step.js';

let simulation;
globalThis.onmessage = ({data}) => {
  try {
    const reply = simulation.advance(data);
    globalThis.postMessage(reply,[reply.state.buffer]);
  } catch (error) {
    globalThis.postMessage({error:String(error)});
  }
};
loadPhysics().then(ok => {
  if (!ok) throw new Error('Rapier worker initialization failed');
  simulation=new RigidStep();
  globalThis.postMessage({ready:true});
}).catch(error=>globalThis.postMessage({error:String(error)}));
