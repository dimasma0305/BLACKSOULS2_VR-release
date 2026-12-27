const text=new TextDecoder(), bytes=new TextEncoder();
export async function compiler(binary) {
  binary ||= await (await fetch(new URL('./shaders.wasm',import.meta.url))).arrayBuffer();
  const {instance:{exports:api}}=await WebAssembly.instantiate(binary);
  const cache=new Map();
  return (source,fragment)=>{
    if (cache.has(source)) return cache.get(source);
    const data=bytes.encode(source), ptr=api.input(data.length);
    new Uint8Array(api.memory.buffer,ptr,data.length).set(data);
    const n=api.compile(+fragment);
    const code=text.decode(new Uint8Array(api.memory.buffer,api.output(),Math.abs(n)));
    if (n<0) throw new Error(code.slice(0,1000));
    const wgsl='diagnostic(off, derivative_uniformity);\n'+code;
    cache.set(source,wgsl);
    return wgsl;
  };
}

const width={bool:1,int:1,float:1,vec2:2,vec3:3,vec4:4,mat3:12,mat4:16};
const align=(n,k)=>Math.ceil(n/k)*k;
// Both stages use the same std430 record. Opaque resources are separate
// texture/sampler bindings. The game updates the original uniform objects.
export function lower(source,compile) {
  const attrs=[], vars=new Map(), fields=new Map(), textures=new Map();
  let offset=0;
  function parse(src,frag) {
    return src.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'')
      .replace(/\b(?:lowp|mediump|highp)\s+/g,'')
      .replace(/\b(uniform|attribute|varying)\s+(\w+)\s+([^;]+);/g,(_,kind,type,list)=>{
        let result='';
        for(const item of list.split(',')) {
          const [,name,count]=item.trim().match(/^(\w+)(?:\s*\[\s*(\d+)\s*\])?$/)||[];
          if(!name) throw new Error('Shader declaration '+item);
          if(kind==='attribute') {
            result+='layout(location='+attrs.length+') in '+type+' '+name+';\n';
            attrs.push({name,width:width[type]});
          } else if(kind==='varying') {
            if(!vars.has(name)) vars.set(name,vars.size);
            result+='layout(location='+vars.get(name)+') '+(frag?'in ':'out ')+type+' '+name+';\n';
          } else if(type.startsWith('sampler')) {
            textures.set(name,type);
          } else if(!fields.has(name)) {
            const size=width[type], n=Number(count||1);
            if(!size) throw new Error('Shader type '+type);
            const k=size>2?4:size;
            offset=align(offset,k);
            const stride=count?align(size,k):size;
            fields.set(name,{name,type,size,n,stride,offset,array:!!count});
            offset+=stride*n;
          }
        }
        return result;
      });
  }
  const vs=parse(source.vertex,false), fs=parse(source.fragment,true);
  let header='#version 450\nlayout(set=0,binding=0,std430) readonly buffer SceneData {\n';
  for(const f of fields.values()) header+=f.type+' '+f.name+(f.array?'['+f.n+']':'')+';\n';
  header+='};\n';
  let binding=0;
  for(const [key,type] of textures) {
    header+='layout(set=1,binding='+(binding++)+') uniform '+type.replace('sampler','texture')+' t_'+key+';\n';
    header+='layout(set=1,binding='+(binding++)+') uniform sampler s_'+key+';\n';
    header+='#define '+key+' '+type+'(t_'+key+',s_'+key+')\n';
  }
  function stage(src,frag) {
    src=src.replace(/\btexture2D\s*\(/g,frag?'texture(':'sampleVertex(')
      .replace(/\bgl_FragColor\b/g,'pixelOut')
      .replace(/\bgl_FragCoord\.xy\b/g,'vec2(gl_FragCoord.x,outputSize.y-gl_FragCoord.y)')
      .replace(/void\s+main\s*\(\s*(?:void)?\s*\)/,'void materialMain()');
    if(frag) for(const key of ['mirror','tFrame']) {
      if(!textures.has(key)) continue;
      const pattern=new RegExp('\\btexture\\s*\\(\\s*'+key+'\\s*,','g');
      src='vec4 fetch_'+key+'(vec2 p){return texture('+key+',vec2(p.x,1.-p.y));}\n'+src.replace(pattern,'fetch_'+key+'(');
    }
    if(!frag) src='#define sampleVertex(x,y) textureLod(x,y,0.0)\n'+src;
    const end=frag?(source.depth?'pixelOut=vec4(gl_FragCoord.zzz,1.);':''):'gl_Position.z=(gl_Position.z+gl_Position.w)*.5;';
    return compile(header+(frag?'layout(location=0) out vec4 pixelOut;\n':'')+src+'\nvoid main(){materialMain();'+end+'}',frag);
  }
  return {vs:stage(vs,false),fs:stage(fs,true),attrs,fields:[...fields.values()],textures:[...textures],size:align(offset,64)*4};
}
