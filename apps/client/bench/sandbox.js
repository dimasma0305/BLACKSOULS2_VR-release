// Injected only in the isolated copy made by sandbox.ps1.
(async () => {
  const frame = () => new Promise(requestAnimationFrame);
  const report = {agent:navigator.userAgent, errors:[]};
  window.addEventListener('error', e=>report.errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', e=>report.errors.push(JSON.stringify(e.reason,Object.getOwnPropertyNames(e.reason||{}))?.slice(0,170)));
  const wait = async fn => {
    while (!fn()) {
      if (performance.now()>30000) throw new Error('Loading timeout');
      await frame();
    }
  };
  let counters;
  async function phase(frames, action, key) {
    // Keep the six longest animation intervals with their inclusive CPU costs.
    const slow=[], names=['combat','render','terrainJobs','slabs','slab.ready','flow','water.strike','lakeDig','rapier','rewindFrame','water.mend','restore','sceneRewind','bodyRewind'];
    const prev=names.map(name=>counters?.[name]?.[0]||0);
    const delays = [];
    let last=await frame();
    for (let i=0;i<frames;i++) {
      action?.(i);
      const next=await frame();
      delays.push(next-last);
      if(key) {
        const times = names.map((name,j)=>{
          const now=counters[name]?.[0]||0,d=now-prev[j];prev[j]=now;return +d.toFixed(2);
        });
        slow.push([i,+(next-last).toFixed(2),...times]);
      }
      last=next;
    }
    if(key) {
      report.columns=['frame','interval',...names];
      report[key]=slow.sort((a,b)=>b[1]-a[1]).slice(0,6);
    }
    delays.sort((a,b)=>a-b);
    return [delays.reduce((a,b)=>a+b),delays[frames>>1],delays[Math.ceil(frames*.95)-1],
      delays[Math.ceil(frames*.99)-1],delays.at(-1)].map(v=>+v.toFixed(2));
  }
  async function run() {
    await wait(()=>window.G?.ui?.list?.items?.some(i=>i.id==='sandbox'));
    report.title=performance.now();
    const G=window.G, menu=G.ui.list, n=menu.items.findIndex(i=>i.id==='sandbox');
    await menu.onSelect(n,menu.items[n]);
    await wait(()=>G.sandbox?.works?.field?.standing()===10686 && G.map?.mapId===9990);
    report.load=performance.now();
    report.muted=G.audio?.master===0;
    const canvas=document.querySelector('#app canvas');
    if(window.fullHD) {
      const {renderer,camera}=G.three;
      renderer.setPixelRatio(1);
      renderer.setSize(1920,1080);
      camera.aspect=1920/1080;
      camera.updateProjectionMatrix();
    }
    report.size=[canvas.width,canvas.height];
    report.webgl=!!canvas.getContext('webgl2');
    report.gpu=!!(await navigator.gpu?.requestAdapter());
    if(window.preview) {
      await phase(300);
      const r=G.three.renderer, draw=r.render;
      r.render=function(...args) {
        draw.apply(this,args);
        if(!this.getRenderTarget()) {
          const small=document.createElement('canvas');
          small.width=880; small.height=530;
          small.getContext('2d').drawImage(this.gl?.domElement||canvas,0,0,880,530);
          report.picture=small.toDataURL('image/jpeg',.8);
          r.render=draw;
        }
      };
      await frame();await frame();
      return;
    }
    await phase(240);
    if (G.three.renderer.errors?.length) throw new Error('Renderer fallback');
    report.normal=await phase(240);
    if(window.compareVisibility) report.pixels=[window.compareVisibility(G)];
    const magic=G.combat.cheat, actor=G.state.party.leader();
    for(const key of ['atk','mat']) Object.defineProperty(actor,key,{value:999999,configurable:true});
    G.sandbox.freeMagic=true;
    if (!magic.take('explosion')) throw new Error('Cannot ready Explosion');
    const c=G.combat.ready.cheat;
    let seed=10;
    Math.random=()=>((seed=(seed*16807)%2147483647)/2147483647);
    const costs={}, samples={terrainJobs:[],slabs:[],flow:[],lakeDig:[],rapier:[],'slab.ready':[],'water.strike':[],'water.mend':[],rewindFrame:[],wind:[]};
    function tails() {
      const summary={};
      for(const [key,row] of Object.entries(samples)) {
        row.sort((a,b)=>a-b);
        summary[key]=[row.length,...[.95,.99,1].map(f=>+(row[Math.ceil(row.length*f)-1]||0).toFixed(2)),
          row.filter(t=>t>8).length,row.filter(t=>t>16.67).length];
        row.length=0;
      }
      return summary;
    }
    const watch = (o,key,name=key) => {
      if (!o?.[key]) return;
      const fn=o[key], row=costs[name]=[0,0,0];
      o[key]=function(...args) {
        const t=performance.now();
        try {return fn.apply(this,args);}
        finally {const d=performance.now()-t;samples[name]?.push(d);row[0]+=d;row[1]=Math.max(row[1],d);row[2]++;}
      };
    };
    watch(G.combat,'update','combat'); watch(G.combat.solids,'update','rapier');
    watch(G.scenery,'update','scenery'); watch(G.scenery,'reflect');
    watch(G.three.renderer,'render'); watch(G.scenery.water,'flow');
    watch(G.breach,'update','breach'); watch(G.breach,'advanceGround');
    watch(Object.getPrototypeOf(G.sandbox.works.debris),'update','chips');
    watch(G.sandbox.works,'update','works');
    watch(G.breach,'showContacts');
    const works=G.sandbox.works;
    for(const name of ['havoc','fell','pit','shock','crack']) watch(magic,name,'spell.'+name);
    for(const name of ['sink','collapse','changed']) watch(works,name,'tower.'+name);
    for(const name of ['sweep','within']) watch(G.combat.breakables,name,'prop.'+name);
    for(const name of ['impactDirt','openGround','stain']) watch(G.breach,name,'hit.'+name);
    const renderer=G.three.renderer;
    for(const name of ['settle','blast','sink','take','undermine']) watch(works.field,name,'stones.'+name);
    watch(works,'scatter'); watch(works,'stand'); watch(works.view,'show','geometry');
    watch(works.slabs,'update','slabs'); watch(works.field,'restore','stones.restore');
    watch(G.breach,'show','heights'); watch(G.scenery.water,'dig','lakeDig');
    watch(G.breach.works,'go','terrainJobs');
    for(const method of ['crack','split','ready','fall']) watch(works.slabs,method,'slab.'+method);
    watch(works.view,'slab','slab.mesh');
    for(const method of ['balance','drawPools','moveBanks','strike','reread','sink']) watch(G.scenery.water,method,'water.'+method);
    for (const method of ['scoop','mend','stir','settleBed']) watch(G.scenery.water,method,'water.'+method);
    for (const method of ['read','begin','update','paint']) watch(G.scenery.water.waves,method,'waves.'+method);
    for (const method of ['patch','receive','bulk']) watch(G.combat.solids,method,'phys.'+method);
    for(const method of ['wakeAll','installGround','soilOf','douse']) watch(G.breach,method,'ground.'+method);
    watch(G.breach.jobs,'basin','ground.basin');
    watch(G.combat.solids,'dig','physics.dig');
    // Time only generator execution, excluding suspension between frames.
    for (const key of ['digging','laying','scarring','trenching','groundMeshes','sodding','pictured','upheave','repairing']) {
      const fn=G.breach[key], row=costs['job.'+key]=[0,0,0];
      if(!fn) continue;
      G.breach[key]=function(...args) {
        const task=fn.apply(this,args), step=task.next;
        task.next=function(value) {
          const t=performance.now();
          try { return step.call(this,value); }
          finally { const d=performance.now()-t; row[0]+=d; row[1]=Math.max(row[1],d); row[2]++; }
        };
        return task;
      };
    }
    const surveyWorld=()=>{
      const blocks=[...G.combat.solids.all];
      (report.world||=[]).push({
        floors:[[33,47],[37,47],[41,47],[32,41],[36,36],[19.5,45]].map(([x,z])=>G.floorAt(x/1.5-.5,z/1.5)),
        standing:works.field.standing(),slabs:works.slabs.all.length,
        bodies:blocks.length,invalid:blocks.filter(b=>![b.o.p.x,b.o.p.y,b.o.p.z,b.o.q.w].every(Number.isFinite)).length,
        pending:works.field.stale.size,craters:G.breach.craters.length
      });
    };
    surveyWorld();
    // Sample independent of vertex LOD and outside timed phases. Integrate
    // the resting surface over the original lake and every connected pit.
    const survey=()=>{
      if(!window.measureWater) return;
      const lake=G.scenery.water;
      let volume=0,wet=0,outside=0;
      for(const tile of [...lake.cells,...lake.open]) {
        for(let i=0;i<4;i++) for(let j=0;j<4;j++) {
          const x=(tile.x+(i+.5)/4)*1.5,z=(tile.y+(j+.5)/4)*1.5;
          const s=lake.still(x,z);
          if(!s || s.level<=s.y) continue;
          volume+=(s.level-s.y)*.375**2;
          if(!lake.waves.at(x,z)) outside+=(s.level-s.y)*.375**2;
          wet+=.375**2;
        }
      }
      (report.water||=[]).push({volume,wet,tiles:lake.cells.length,open:lake.open.length,
        center:lake.still(19.5,45),wave:lake.waves.on?lake.waves.much:null,live:outside+(lake.waves.on?lake.waves.much:0)});
    };
    survey();
    counters=costs;
    report.hits=[];
    report.casts=[];
    report.firstFrames=[];
    let startup=Array(6).fill(0);
    report.blast=await phase(180,i=>{
      // The callback interval can include a stall one or two frames
      // later. Record CPU deltas and submitted pipeline count separately.
      if(i<6) {
        const total=['combat','render','showContacts','chips','rapier','flow'].map(k=>costs[k][0]);
        report.firstFrames.push([i,...total.map((v,j)=>+(v-startup[j]).toFixed(2)),renderer.programs?.pipelines?.size,renderer.budget?.level]);
        startup=total;
      }
      if (i!==0 && i!==24 && i!==48) return;
      const measured=Object.keys(costs).filter(k=>k.startsWith('spell.')||k.startsWith('tower.')||k.startsWith('prop.')||k.startsWith('hit.')||['scatter','stones.sink','slab.fall'].includes(k));
      const before=measured.map(k=>costs[k][0]);
      const start=performance.now();
      const x=33+i/6, z=47;
      magic.havoc({c},{x,y:0,z},{wave:c.wave,fire:c.fire,cracks:5});
      report.hits.push(+(performance.now()-start).toFixed(2));
      report.casts.push(Object.fromEntries(measured.map((k,i)=>[k,+(costs[k][0]-before[i]).toFixed(2)])));
    },'slowBlast');
    report.tails=tails();
    report.backlog=[G.breach.works.list.length, G.breach.contacts.size, works.slabs.all.filter(s=>s.unmade).length];
    report.profile=Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,v.map(n=>+n.toFixed(1))]));
    survey();
    if(window.compareVisibility) report.pixels.push(window.compareVisibility(G));
    surveyWorld();
    report.stones=G.sandbox.works.field.standing();
    report.craters=G.breach.craters.length;
    report.liveWater=!!G.scenery.water?.waves?.on;
    report.active=G.sandbox.active && !G.combat.playerDead;
    const stroke={down:.8, t:0, next:0};
    report.worker = G.combat.solids.thread?.stats || null;
    report.indirect = G.sandbox.works.debris.visual?.indirect?.draws || 0;
    report.chips = [G.sandbox.works, G.combat.breach, G.combat.breakables].map(o => [o?.debris?.blocks?.length, o?.debris?.visual?.geometry.instanceCount, o?.debris?.visual?.indirect?.draws]);
    for(const row of Object.values(costs)) row.fill(0);
    watch(magic,'wind'); watch(magic,'rewindFrame'); watch(magic.sceneMotion,'play','sceneRewind');
    watch(magic.motion,'play','bodyRewind'); watch(G.sandbox.works,'restore');
    magic.halt();
    const rewindStep=window.deepRewind?1/30:1/120;
    report.rewind=await phase(window.deepRewind?180:45,()=>{
      if (!magic.still) throw new Error('Time Stop interrupted');
      stroke.t+=rewindStep;
      magic.rewindFrame(stroke,rewindStep);
    },'slowRewind');
    report.seconds=magic.still.back;
    report.rewindIndirect=(G.sandbox.works.debris.visual?.indirect?.draws||0)-report.indirect;
    report.reverseTails=tails();
    report.reverseCosts=Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,v.map(n=>+n.toFixed(1))]));
    const released=performance.now();
    magic.letGo();
    report.release=performance.now()-released;
    report.resume=await phase(30);
    survey();
    surveyWorld();
    report.restored=[G.sandbox.works.field.standing(),G.breach.craters.length];
    report.resumed=[G.breach.works.list.length, G.breach.contacts.size, works.slabs.all.filter(s=>s.unmade).length];
    if(window.compareVisibility) report.pixels.push(window.compareVisibility(G));
    if(window.checkVisibility) report.visibility=await window.checkVisibility(G.three.renderer);
    if(window.checkDetail && G.three.renderer.budget) report.detail=await window.checkDetail(G);
    if(window.fullHD && (canvas.width!==1920 || canvas.height!==1080)) throw new Error('Unexpected size change');
    report.destruction=G.destructionStats;
    report.isolated=globalThis.crossOriginIsolated;
    report.sharedBuffers=typeof SharedArrayBuffer!=='undefined';
    report.wasm=performance.getEntriesByType('resource').some(o=>o.name.endsWith('.wasm'));
  }
  try {await run();} catch(e) {report.errors.push(String(e)+' '+e.stack);}
  const r=window.G?.three?.renderer;
  report.backend=r?.isWebGPURenderer?'webgpu':'webgl';
  if(r?.errors) report.errors.push(...r.errors);
  report.draws=r?.info?.render;
  report.adapter=r?.adapter;
  if(report.backend==='webgl' && r?.getContext) {
    const gl=r.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(ext) report.adapter=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  }
  if (window.benchNext) {
    sessionStorage.setItem('first',JSON.stringify(report));
    location.replace('/second.html'+location.search);
    return;
  }
  if (location.pathname==='/second.html') report.first=JSON.parse(sessionStorage.getItem('first'));
  await fetch('/api/settings',{method:'POST',body:JSON.stringify(report)});
})();
