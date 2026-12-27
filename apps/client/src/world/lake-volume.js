import { FINE } from './land.js';

// One column per 0.375 m square. The common area cancels in the solve.
// Keep authored heights immutable: the map uses them to identify shores.
const T=1.5, N=4, SIDE=[[1,0],[0,1],[-1,0],[0,-1]];
export const surfaceOf=c=>c.lake?.surface??c.level;

export function lakesOf(water,deep,loops=false) {
  const {byCell,spots,w,h}=water, lakes=[];
  for(const seed of byCell.values()) {
    if(seed.lake) continue;
    const lake={cells:[seed],level:seed.level,surface:seed.level,amount:0,open:false};
    seed.lake=lake;
    lakes.push(lake);
    for(const c of lake.cells) {
      const id=c.x+c.y*w, s=spots.get(id);
      if(s) {
        s.lake=lake;
        // At the middle of a bed square the diagonal joins B and C.
        for(let j=0;j<N;j++) for(let i=0;i<N;i++) {
          const k=j*(N+1)+i;
          lake.amount+=Math.max(0,c.level-(s.y[k+1]+s.y[k+N+1])*.5);
        }
      } else lake.amount+=deep*N*N;
      for(const [dx,dy] of SIDE) {
        let x=c.x+dx,y=c.y+dy;
        if(x<0||x>=w||y<0||y>=h) {
          if(!loops) {
            if(water.cellAt(x,y)) lake.open=true;
            continue;
          }
          x=(x+w)%w; y=(y+h)%h;
        }
        const next=byCell.get(x+y*w);
        if(next && !next.lake && Math.abs(next.level-seed.level)<.01) {
          next.lake=lake;
          lake.cells.push(next);
        }
      }
    }
  }
  return lakes;
}

// At a proposed surface, d(volume)/d(height) is the wetted area.
// Descend from the old rim, removing exposed columns on each iteration.
// Unlike distributing a fixed depth per tile this works on steep banks.
export function waterline(level,amount,heights,count=heights.length) {
  for(let step=0;step<32;step++) {
    let sum=0,wet=0;
    for(let k=0;k<count;k++) if(heights[k]<level) {
      sum+=level-heights[k];
      wet++;
    }
    if(!wet || sum<=amount+1e-6) break;
    level-=(sum-amount)/wet;
  }
  return level;
}

// Rebuild connectivity from the current terrain, never from the previous
// result. A repair or rewind can separate two lakes again.
function root(lake) {
  while(lake.parent!==lake) lake=lake.parent;
  return lake;
}
function join(a,b) {
  a=root(a); b=root(b);
  if(a!==b && Math.abs(a.level-b.level)<.01) b.parent=a;
}
export function balanceLakes(water,land,deep) {
  const {lakes,byCell,spots,flooded,w,h}=water;
  for(const lake of lakes) {
    lake.parent=lake;
    lake.pits=[];
  }
  if(flooded?.size && lakes.length>1) for(const t of flooded.values()) {
    for(const [dx,dy] of SIDE) {
      const x=t.x+dx,y=t.y+dy;
      if(x<0||x>=w||y<0||y>=h) continue;
      const id=x+y*w, other=byCell.get(id)?.lake??flooded.get(id)?.source.lake;
      if(!other || other===t.source.lake) continue;
      const i=Math.max(x,t.x)*FINE,j=Math.max(y,t.y)*FINE;
      for(let q=0;q<=FINE;q++) {
        if(t.floor+land.h(i+(dy?q:0),j+(dx?q:0))<t.source.level-.012) {
          join(t.source.lake,other);
          break;
        }
      }
    }
  }
  for(const t of flooded?.values()||[]) root(t.source.lake).pits.push(t);
  const groups=new Map();
  for(const lake of lakes) {
    const head=root(lake);
    if(!groups.has(head)) groups.set(head,[]);
    groups.get(head).push(lake);
  }
  let changed=false;
  for(const [head,group] of groups) {
    let level=head.level;
    const dug=head.pits.length || group.some(lake=>lake.cells.some(c=>{
      const id=c.x+c.y*w;
      return water.hollow.has(id)||spots.get(id)?.dug;
    }));
    if(dug && !group.some(lake=>lake.open)) {
      const size=(head.pits.length+group.reduce((n,l)=>n+l.cells.length,0))*N*N;
      if(!water.columns || water.columns.length<size) water.columns=new Float32Array(size);
      const a=water.columns;
      let k=0,amount=0;
      for(const lake of group) {
        amount+=lake.amount;
        for(const c of lake.cells) {
          const id=c.x+c.y*w,s=spots.get(id),hole=water.hollow.has(id);
          if(!s && !hole) {
            a.fill(c.level-deep,k,k+N*N);
            k+=N*N;
            continue;
          }
          // A sample sits at a fixed triangle centre on the original bank.
          // Keep the weight only. Its height comes from the current Land.
          const samples=s?.dug && FINE===2*N && land.tile ? land.tile(c.x,c.y)?.h : null;
          const weights=s?.dug && (s.columnWeights ||= new Float64Array(N*N).fill(-1));
          for(let j=0;j<N;j++) for(let i=0;i<N;i++) {
            const p=j*(N+1)+i;
            let bed=s?(s.y[p+1]+s.y[p+N+1])*.5:c.level-deep;
            if(s?.dug || hole) {
              const x=(c.x+(i+.5)/N)*T,z=(c.y+(j+.5)/N)*T;
              if(weights) {
                const q=j*N+i;
                if(weights[q]<0) weights[q]=water.lay(x,z).k;
                bed+=(samples ? samples[(2*j+1)*FINE+2*i+1] : land.at(x,z))*weights[q];
              }
              if(hole) bed-=water.memo(c.x*N+i+.5,c.y*N+j+.5);
            }
            a[k++]=bed;
          }
        }
      }
      for(const tile of head.pits) {
        const samples=land.tile(tile.x,tile.y).h;
        for(let j=1;j<FINE;j+=2) for(let i=1;i<FINE;i+=2) a[k++]=tile.floor+samples[j*FINE+i];
      }
      level=waterline(level,amount,a,k);
    }
    for(const lake of group) {
      if(lake.surface!==level) changed=true;
      lake.surface=level;
    }
    for(const t of head.pits) t.level=level;
  }
  return changed;
}
