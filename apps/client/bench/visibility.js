// Optional sandbox diagnostic after all timed phases. Exercise the real
// visibility pipelines, with one object behind a wall and one in front.
// Only this fixture reads back indirect counts.
window.checkVisibility=async renderer=>{
  const d=renderer.device, v=renderer.visibility, u=GPUBufferUsage;
  if(!v || !renderer.info.render.visibilityPasses) throw new Error('No visibility passes');
  const probe=new v.constructor(d,v.reduce,v.cull,v.resources);
  const storage=probe.storage.bind(probe);
  probe.storage=(size,flags=0)=>storage(size,flags|u.COPY_SRC);
  const counts=[];
  const clip=renderer.clip.clone().identity();
  const geo={attributes:{position:{count:36}},boundingSphere:{center:renderer.values.tmp.clone().set(0,0,0),radius:0.01}};
  const matrix=new Float32Array(16*3);
  clip.clone().makeTranslation(0,0,0.4).toArray(matrix,0);
  clip.clone().makeTranslation(0,0,-0.8).toArray(matrix,16);
  clip.clone().makeTranslation(2,0,0).toArray(matrix,32);
  const o={geometry:geo,matrixWorld:clip,instanceMatrix:{array:matrix}};
  const plan={jobs:[{stride:16,item:{o},n:3}],floats:48,total:3};
  const read=d.createBuffer({size:20,usage:u.MAP_READ|u.COPY_DST});
  try {
    for(const size of [128,131]){
      const depth=d.createTexture({size:[size,size],sampleCount:4,format:'depth24plus',
        usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
      const view=depth.createView();
      for(const clear of [0.25,1,0.25]) {
        const encoder=d.createCommandEncoder();
        encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:{
          view,depthClearValue:clear,depthLoadOp:'clear',depthStoreOp:'store'}}).end();
        probe.encode(encoder,plan,clip,view,size,size);
        encoder.copyBufferToBuffer(probe.buffers[4],0,read,0,20);
        d.queue.submit([encoder.finish()]);
        await read.mapAsync(GPUMapMode.READ);
        counts.push(new Uint32Array(read.getMappedRange())[1]);
        read.unmap();
      }
      depth.destroy();
    }
    if(counts.join()!=='1,2,1,1,2,1') throw new Error('Unexpected indirect counts '+counts);
    return counts;
  } finally {
    for(const b of [...probe.buffers,probe.z,probe.uniform,read]) b.destroy();
  }
};

// Draw the exact same state twice without advancing simulation or time.
// Keep only numerical differences, never player imagery.
window.compareVisibility=G=>{
  const {renderer:r,scene,camera}=G.three;
  const canvas=document.createElement('canvas');
  canvas.width=r.domElement.width; canvas.height=r.domElement.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const capture=off=>{
    r.disableVisibility=off;
    r.render(scene,camera);
    ctx.drawImage(r.domElement,0,0);
    return ctx.getImageData(0,0,canvas.width,canvas.height).data;
  };
  const before=r.info.render.visibilityPasses||0;
  const direct=capture(true), calls=r.info.render.calls;
  const culled=capture(false);
  let pixels=0, large=0, change=0, hidden=0, missing=0;
  scene.traverse(o=>{
    if(!o.userData?.emptySeats) return;
    hidden++;
    if(o.instanceMatrix.array.some(Boolean)) missing++;
  });
  for(let i=0;i<direct.length;i+=4){
    const diff=Math.max(...[0,1,2].map(k=>Math.abs(direct[i+k]-culled[i+k])));
    if(diff) pixels++;
    if(diff>8) large++;
    change+=diff;
  }
  return {pixels,large,change,hidden,missing,calls,optimized:r.info.render.calls,
    active:(r.info.render.visibilityPasses||0)>before};
};

// Exercise the optional pressure paths explicitly after timing, including
// a return to native size. Keep the main run adaptive.
window.checkDetail=async G=>{
  const {renderer:r,scene,camera}=G.three;
  const info=r.info.render, saved=r.budget.level;
  const scales=[], w=r.w, h=r.h, ratio=r.ratio;
  const resize=()=>{r.setPixelRatio(ratio);r.setSize(w,h);};
  try {
    r.setPixelRatio(1);
    r.setSize(1920,1080);
    r.budget.level=1;
    r.render(scene,camera);
    await Promise.all(r.programs.pending);
    const early=info.prepassDraws||0, scaled=info.scaledFrames||0;
    for (const level of [0,1,2,0]) {
      r.budget.level=level;
      r.render(scene,camera);
      const size=r.resources.images.get(level?r.reduced:r.screen).texture.width;
      scales.push(size/r.domElement.width);
    }
    const report={size:[r.domElement.width,r.domElement.height],early:info.prepassDraws-early,scales,scaledFrames:(info.scaledFrames||0)-scaled};
    resize();
    // Compare the same restored view with only the third tree level
    // toggled. Count direct geometry separately from GPU indirect work.
    const distant=[];
    scene.traverse(o=>{
      if(o.name==='distant-grove' && o.parent?.isLOD) {
        const level=o.parent.levels.find(l=>l.object===o);
        if(level) distant.push([level,level.distance]);
      }
    });
    const grove=off=>{
      for (const [level,distance] of distant) level.distance=off?1e8:distance;
      r.render(scene,camera);
      let triangles=0, patches=0;
      scene.traverseVisible(o=>{
        if(o.name!=='tree' && o.name!=='distant-grove') return;
        if(o.frustumCulled && !r.frustum.intersectsObject(o)) return;
        if(o.name==='distant-grove') patches++;
        triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)*(o.count??1)/3;
      });
      return {calls:info.calls,patches,triangles};
    };
    r.disableVisibility=true;
    try { report.grove=[grove(true),grove(false)]; }
    finally {
      r.disableVisibility=false;
      for(const [level,distance] of distant) level.distance=distance;
    }
    await r.device.queue.onSubmittedWorkDone();
    return report;
  } finally { resize(); r.budget.level=saved; }
};
