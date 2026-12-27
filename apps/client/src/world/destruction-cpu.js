// One scratch area per JS thread. Only dedicated physics pages and immutable
// job input travel across workers. Never transfer a view of the scratch heap.
export let kernel;
let loading;
export const destructionStats = { mode:'js', support:0, collapse:0, blast:0, clip:0,
  normals:0, sweep:0, queued:0, sharedJobs:0, sharedPhysics:0, saved:0, played:0, workerMeshes:0, triangles:0 };
function memory(module,bytes) {
  const api=new WebAssembly.Instance(module).exports;
  const ptr=(api.__heap_base.value+15)&~15;
  const pages=Math.ceil((ptr+bytes-api.memory.buffer.byteLength)/65536);
  if(pages>0) api.memory.grow(pages);
  return {api,ptr,buffer:api.memory.buffer};
}
export function prepareDestruction(bytes) {
  return loading ||= (async()=>{
    const shared=globalThis.crossOriginIsolated && typeof SharedArrayBuffer!=='undefined';
    for(const useShared of shared?[true,false]:[false]) {
      try {
        const url=useShared?new URL('./destruction-shared.wasm',import.meta.url):new URL('./destruction.wasm',import.meta.url);
        const module=await WebAssembly.compile(bytes || await (await fetch(url)).arrayBuffer());
        const size=4*1024*1024, {api,ptr,buffer}=memory(module,size);
        const isShared=typeof SharedArrayBuffer!=='undefined' && buffer instanceof SharedArrayBuffer;
        const view=Type=>new Type(buffer,ptr,size/Type.BYTES_PER_ELEMENT);
        kernel={api,ptr,size,module,shared:isShared,
          i:view(Int32Array),u:view(Uint8Array),f:view(Float32Array),d:view(Float64Array)};
        destructionStats.mode=isShared?'shared-simd':'simd';
        return true;
      } catch { /* Private SIMD then the existing JS implementation. */ }
    }
    return false;
  })();
}

// Page lifetime follows the debris pool. A ring slot is owned by one
// fragment until the game replaces it. Other bodies use separate pages.
export function historyPage(chip) {
  if(!kernel) return null;
  const size=128*(chip?14:16)*4;
  try {
    const {api,buffer,ptr}=memory(kernel.module,128+64*size);
    return {api,buffer,ptr,result:new Float64Array(buffer,ptr,13),size};
  } catch {return null;}
}

export function terrainIndex(jobs,shock) {
  const k=kernel;
  if(!k || jobs.length>k.size) return null;
  for(let i=0;i<jobs.length;i++) k.u[i]=+!!jobs[i].work.radial;
  destructionStats.queued++;
  return k.api.insert(k.ptr,jobs.length,shock);
}

export function supportLinks(rows,key,grip) {
  const k=kernel,n=rows.length;
  if(!k || n<64 || n>65536) return null;
  const size=2**Math.ceil(Math.log2(2*n)), hold=new Uint8Array(n);
  for(let i=0;i<n;i++) {
    const s=rows[i];
    k.i[i]=key(s.i,s.j,s.k);
    hold[i]=grip(s);
  }
  k.api.support(k.ptr,n,size);
  destructionStats.support++;
  return {beside:k.i.slice(2*n,8*n),grip:hold};
}

export function unsupportedRows(net,layer,clean,density,crush) {
  const k=kernel,n=net.own.length,h=layer.length;
  if(!k || n<64 || (18*n+4*h+2)>k.i.length) return null;
  const mass=(9*n+h+1)&~1;
  k.i.set(net.beside);
  k.i.set(net.grip,6*n);
  k.i.set(layer,9*n);
  for(let i=0;i<n;i++) {
    const s=net.own[i];
    if(s.k<0 || s.k>=h) return null;
    k.i[7*n+i]=s.k;
    k.i[8*n+i]=+(s.gone===null);
    k.d[(mass>>1)+i]=density[s.mat]/density[0];
  }
  const count=k.api.collapse(k.ptr,n,h,clean,crush);
  destructionStats.collapse++;
  const start=mass+7*n+3*h;
  return k.i.subarray(start,start+count);
}

export function radialHits(field,x,y,z,r,soft,stone,cx,cy,span) {
  const k=kernel,n=field.all.size;
  if(!k || n<128 || r<0 || !Number.isFinite(r) || (n+1)*36>k.size) return null;
  const stride=(n+1)&~1;
  if(field.spatial?.rows.length!==n) {
    const rows=[], data=new Float64Array(4*stride);
    for(const c of field.orderedCells) for(const s of c.stones) {
      const i=rows.length;
      data[i]=(s.i+.5)*stone;
      data[i+stride]=s.floor+(s.k+.5)*stone;
      data[i+2*stride]=(s.j+.5)*stone;
      data[i+3*stride]=soft[s.mat]*(.82+.3*((s.i*7+s.j*13+s.k*5)%10/10));
      rows.push(s);
    }
    if(rows.length!==n) return null;
    field.spatial={rows,data};
  }
  const {rows,data}=field.spatial;
  k.d.set(data);
  const count=k.api.blast(k.ptr,n,x,y,z,r),out=[];
  destructionStats.blast++;
  for(let i=0;i<count;i++) {
    const id=k.i[8*stride+i], s=rows[id<0?~id:id];
    if(s.gone!==null || Math.abs(Math.floor(s.i/3)-cx)>span || Math.abs(Math.floor(s.j/3)-cy)>span) continue;
    if(id<0 && Math.hypot(data[~id]-x,data[stride+(~id)]-y,data[2*stride+(~id)]-z)>
      r*soft[s.mat]*(.82+.3*((s.i*7+s.j*13+s.k*5)%10/10))) continue;
    out.push(s);
  }
  return out;
}

export function meshNormals(P,I,N,count) {
  const k=kernel;
  if(!k || count<192 || P.length%3 || P.length*2+count>k.f.length ||
      !(P instanceof Float32Array) || N.length!==P.length) return false;
  k.f.set(P);
  if(I) k.i.set(I.subarray(0,count),P.length*2);
  if(!k.api.normals(k.ptr,P.length/3,count,!!I)) return false;
  N.set(k.f.subarray(P.length,2*P.length));
  destructionStats.normals++;
  return true;
}

// Pack a complete blade pass. Reuse untouched faces and vertices, including
// the actual intersection objects used later by the cap builder.
export function clipFaces(faces,plane,seam) {
  const k=kernel;
  if(!k || faces.length<4) return null;
  let n=0;
  for(const f of faces) n+=f.line.length;
  if(n*56+8*faces.length>k.size) return null;
  const base=n*12, end=base+faces.length, index=end+faces.length;
  let at=0;
  for(let i=0;i<faces.length;i++) {
    for(const v of faces[i].line) {
      k.d[at++]=v[0];k.d[at++]=v[1];k.d[at++]=v[2];
    }
    k.i[base+i]=at/3;
  }
  k.api.cut(k.ptr,n,faces.length,plane[0],plane[1],plane[2],plane[3]);
  destructionStats.clip++;
  const kept=[];
  let start=0,from=0;
  for(let i=0;i<faces.length;i++) {
    const f=faces[i],stop=k.i[end+i];
    if(stop-from===f.line.length && stop-from>=3 && k.i[index+from]===start &&
       k.i[index+stop-1]===start+f.line.length-1) {
      // Even with unchanged endpoints a cut can replace interior points.
      let same=true;
      for(let q=from;q<stop;q++) if(k.i[index+q]<0) {same=false;break;}
      if(same) {kept.push(f);from=stop;start+=f.line.length;continue;}
    }
    if(stop>from) {
      const line=[];
      for(;from<stop;from++) {
        const id=k.i[index+from];
        if(id>=0) line.push(f.line[id-start]);
        else {
          const j=(n+(~id))*3,point=[k.d[j],k.d[j+1],k.d[j+2]];
          line.push(point);seam.push(point);
        }
      }
      if(line.length>2) kept.push({...f,line});
    }
    start+=f.line.length;
  }
  return kept;
}

// Single writer at a time. The main thread hands over the physics frame
// on dispatch and cannot write again until the worker posts its reply.
export function physicsPage(count,stride) {
  if(!kernel || stride!==20 || count>8192) return null;
  const capacity=Math.max(128,count*2), pairs=capacity*16;
  try {
    const {api,ptr,buffer}=memory(kernel.module,(capacity*(stride+1)+1024+pairs)*8);
    return {api,ptr,capacity,pairs,shared:kernel.shared,
      radii:new Float64Array(buffer,ptr+capacity*stride*8,capacity),state:new Float64Array(buffer,ptr,capacity*stride)};
  } catch {return null;}
}
export function sweptPatches(world,page,count,step,width) {
  const n=page.api.sweep(page.ptr,count,.1+step*2,width,page.pairs,page.radii.byteOffset);
  if(n<0) return false;
  const pairs=new Int32Array(page.state.buffer,page.radii.byteOffset+(count+1024)*8,n*2);
  for(let i=0;i<2*n;i+=2) world.patch(pairs[i],pairs[i+1]);
  destructionStats.sweep++;
  return true;
}

// Unshared worker inputs transfer ownership. Shared snapshots are
// immutable and never recycled, including after timeout or cancellation.
export function jobArray(Type,length) {
  return kernel?.shared && length*Type.BYTES_PER_ELEMENT>=4096 ?
    new Type(new SharedArrayBuffer(length*Type.BYTES_PER_ELEMENT)) : new Type(length);
}

// Store only triangle commands while a sheet can yield. A synchronous
// flush owns the scratch until the attributes have been copied out.
export function emitMasonry(sets,points,origin) {
  const k=kernel;
  k.d.set(points);
  for (const set of sets.values()) {
    const jobs=set.jobs;
    if (!jobs) continue;
    const vertices=jobs.length/11*3;
    const positions=new Float32Array(vertices*3), normals=new Float32Array(vertices*3);
    const colors=new Float32Array(vertices*3), uv=new Float32Array(vertices*2);
    let used=0;
    const step=Math.floor((k.size-points.length*8)/220)*11;
    if(step<=0) throw new RangeError('Masonry point budget exceeded');
    for(let start=0;start<jobs.length;start+=step) {
      const end=Math.min(jobs.length,start+step), n=(end-start)/11;
      k.d.set(start===0 && end===jobs.length ? jobs : jobs.slice(start,end),points.length);
      const count=k.api.triangles(k.ptr,points.length,n,origin.x,origin.y,origin.z);
      const off=2*(points.length+n*11);
      positions.set(k.f.subarray(off,off+count*3),used*3);
      normals.set(k.f.subarray(off+9*n,off+9*n+count*3),used*3);
      colors.set(k.f.subarray(off+18*n,off+18*n+count*3),used*3);
      uv.set(k.f.subarray(off+27*n,off+27*n+count*2),used*2);
      used+=count;
    }
    set.pos=positions.subarray(0,used*3); set.nor=normals.subarray(0,used*3);
    set.col=colors.subarray(0,used*3); set.uv=uv.subarray(0,used*2);
    set.jobs=null;
    destructionStats.triangles+=used/3;
  }
}
