import { loadPhysics } from './rigid-world.js';
import { RigidStep } from './rigid-step.js';

let simulation, sharedState;
globalThis.onmessage = ({data}) => {
  try {
    // Only the first packet and a resize carry the shared reference.
    // One command is in flight. Its acknowledgement hands ownership back.
    if (data.shared) {
      if (data.state) sharedState = data.state;
      data.state = sharedState;
    }
    const reply = simulation.advance(data);
    if (data.shared) globalThis.postMessage({count:reply.count,cost:reply.cost,shared:true});
    else globalThis.postMessage(reply,[reply.state.buffer]);
  } catch (error) {
    globalThis.postMessage({error:String(error)});
  }
};
loadPhysics().then(ok => {
  if (!ok) throw new Error('Rapier worker initialization failed');
  simulation=new RigidStep();
  globalThis.postMessage({ready:true});
}).catch(error=>globalThis.postMessage({error:String(error)}));
