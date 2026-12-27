import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { compiler, lower } from '../src/core/gpu-compiler.js';
import { materialSource } from '../src/core/gpu-material.js';
import { Programs, inputs, writeFields } from '../src/core/gpu-programs.js';
import { GroundMagicView } from '../src/world/ground-magic-view.js';
import { ScreenNoise } from '../src/ui/screen-noise.js';
import { earthMaterial } from '../src/world/craters.js';
import { worldFx } from '../src/world/worldfx.js';
import { VisualDebris } from '../src/world/visual-debris.js';
import { paintedArt } from '../src/entities/painted-art.js';
import { fragmentMaterial } from '../src/combat/enemy-death.js';
import { levelled } from '../src/combat/telegraph.js';
import { artSample } from '../src/combat/spellart.js';
import { treeMaterials } from '../src/world/trees.js';

const compile=await compiler(readFileSync(new URL('../src/core/shaders.wasm',import.meta.url)));
function check(o,shade=false) {
  const shader=materialSource(o,o.material,{},shade);
  const p=lower(shader,compile);
  assert.match(p.vs,/@vertex/);
  assert.match(p.fs,/@fragment/);
  assert.equal(p.size%256,0);
  assert.ok(p.size<=65536);
  assert.ok(inputs(o,p.attrs).buffers.length<=8);
  return p;
}

test('lower real terrain, animated debris, spell particles and ground effects',()=>{
  const scene=new T.Scene();
  new GroundMagicView(scene);
  new VisualDebris(scene);
  scene.add(artSample());
  scene.traverse(o=>{if(o.material) check(o);});
  for(const live of [true,false]) {
    const g=new T.BoxGeometry();
    g.setAttribute('color',g.attributes.position);
    check(new T.Mesh(g,worldFx(earthMaterial(live),'map')),true);
  }
});

test('translate painted enemies, their cut fragments, targeting and the flash render target',()=>{
  const map=new T.Texture(),g=new T.BoxGeometry();
  g.userData.carved=true;
  g.setAttribute('coat',new T.Float32BufferAttribute([1,1,1,1],4));
  for(const m of [paintedArt(new T.MeshLambertMaterial({map}),true,g,true),fragmentMaterial(map),
    levelled(new T.MeshBasicMaterial()),new T.MeshStandardMaterial({map}),new T.MeshPhongMaterial()]) check(new T.Mesh(g,m));
  const noise=new ScreenNoise(new T.Scene());
  noise.makeBent();
  check(noise.bent.scene.children[0]);
});

test('missing tree sway uses a constant vertex attribute after a cut',()=>{
  const g=new T.BoxGeometry();
  const o=new T.Mesh(g,treeMaterials().wood);
  const p=check(o);
  const {names,buffers}=inputs(o,p.attrs);
  assert.equal(buffers[names.indexOf('sway')].arrayStride,0);
});

test('per-pass uniform reuse still changes the transforms and respects padded arrays',()=>{
  const p=lower({vertex:'uniform mat4 modelMatrix; uniform vec3 marks[2]; void main(){gl_Position=modelMatrix*vec4(marks[0],1.);}',
    fragment:'uniform int live; void main(){gl_FragColor=vec4(float(live));}'},compile);
  p.perDraw=p.fields.slice(0,1);
  const values={passId:1,modelMatrix:new T.Matrix4(),marks:[new T.Vector3(1,2,3),new T.Vector3(4,5,6)],live:3};
  const data=new Float32Array(2*p.size/4), ints=new Int32Array(data.buffer);
  writeFields(data,ints,0,p,values);
  values.modelMatrix.makeTranslation(7,8,9);
  const second=p.size/4;
  writeFields(data,ints,second,p,values);
  assert.equal(data[12],0);
  assert.deepEqual(Array.from(data.slice(second+12,second+23)),[7,8,9,1,1,2,3,0,4,5,6]);
  assert.equal(ints[second+24],3);
  values.passId++; values.live=2;
  writeFields(data,ints,second,p,values);
  assert.equal(ints[second+24],2);
});

test('vertex bindings survive adjacent meshes but reset across compacted streams and passes',()=>{
  const calls=[], g=new T.BoxGeometry(), o=new T.Mesh(g);
  const pass=()=>({setVertexBuffer:(...v)=>calls.push(v)});
  const p={names:['position','color'],passId:1,group:{}};
  const renderer={passId:1,resources:{buffer:a=>({buffer:a})},visibility:{buffers:[,,,42]},lastTextures:p.group};
  const programs=Object.assign(Object.create(Programs.prototype),{renderer,vertexBuffers:[]});
  const first=pass();
  programs.bind(first,p,o);
  programs.bind(first,p,o);
  assert.equal(calls.length,2);
  programs.bind(first,p,o,null,{stride:9,base:5,n:2});
  assert.deepEqual(calls.at(-1),[1,42,44]);
  programs.bind(first,p,o);
  assert.equal(calls.length,4);
  programs.bind(pass(),p,o);
  assert.equal(calls.length,6);
});
