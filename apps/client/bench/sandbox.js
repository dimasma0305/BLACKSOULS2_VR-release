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
  async function phase(frames, action) {
    const delays = [];
    let last=await frame();
    for (let i=0;i<frames;i++) {
      action?.(i);
      const next=await frame();
      delays.push(next-last);
      last=next;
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
    const canvas=document.querySelector('#app canvas');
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
    const magic=G.combat.cheat, actor=G.state.party.leader();
    for(const key of ['atk','mat']) Object.defineProperty(actor,key,{value:999999,configurable:true});
    G.sandbox.freeMagic=true;
    if (!magic.take('explosion')) throw new Error('Cannot ready Explosion');
    const c=G.combat.ready.cheat;
    let seed=10;
    Math.random=()=>((seed=(seed*16807)%2147483647)/2147483647);
    const costs={};
    const watch = (o,key,name=key) => {
      if (!o?.[key]) return;
      const fn=o[key], row=costs[name]=[0,0,0];
      o[key]=function(...args) {
        const t=performance.now();
        try {return fn.apply(this,args);}
        finally {const d=performance.now()-t;row[0]+=d;row[1]=Math.max(row[1],d);row[2]++;}
      };
    };
    watch(G.combat,'update','combat'); watch(G.combat.solids,'update','rapier');
    watch(G.scenery,'update','scenery'); watch(G.scenery,'reflect');
    watch(G.three.renderer,'render'); watch(G.scenery.water,'flow');
    watch(G.breach,'update','breach'); watch(G.breach,'advanceGround');
    watch(Object.getPrototypeOf(G.sandbox.works.debris),'update','chips');
    watch(G.sandbox.works,'update','works');
    watch(G.breach,'showContacts');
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
    report.hits=[];
    report.blast=await phase(180,i=>{
      if (i!==0 && i!==24 && i!==48) return;
      const start=performance.now();
      const x=33+i/6, z=47;
      magic.havoc({c},{x,y:0,z},{wave:c.wave,fire:c.fire,cracks:5});
      report.hits.push(+(performance.now()-start).toFixed(2));
    });
    report.profile=Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,v.map(n=>+n.toFixed(1))]));
    survey();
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
    });
    report.seconds=magic.still.back;
    report.reverseCosts=Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,v.map(n=>+n.toFixed(1))]));
    const released=performance.now();
    magic.letGo();
    report.release=performance.now()-released;
    report.resume=await phase(30);
    survey();
    report.restored=[G.sandbox.works.field.standing(),G.breach.craters.length];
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
