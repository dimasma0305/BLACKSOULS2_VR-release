// Shader hooks stay shared with the WebGL path. Supply the named insertion
// points before lowering the finished GLSL programs to WebGPU.
import * as T from 'three';

const common=`
vec4 sRGBTransferOETF(vec4 v) {
  return vec4(mix(v.rgb*12.92,1.055*pow(max(v.rgb,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,v.rgb)),v.a);
}
vec4 sRGBTransferEOTF(vec4 v) {
  return vec4(mix(v.rgb/12.92,pow((v.rgb+.055)/1.055,vec3(2.4)),step(.04045,v.rgb)),v.a);
}
`;
const matrices='uniform mat4 modelMatrix,viewMatrix,modelViewMatrix,projectionMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform vec2 outputSize;';
const varying='varying vec3 vNormal,vViewPosition; varying vec2 vUv,vMapUv;';

export function materialSource(o,m,renderer,shadow) {
  const g=o.geometry, raw=m.isShaderMaterial, points=o.isPoints, sprite=o.isSprite;
  const rgba=m.vertexColors && g.attributes.color?.itemSize===4;
  const useColor=m.vertexColors||!!o.instanceColor;
  const inst=o.isInstancedMesh;
  const lit=!!(m.isMeshPhongMaterial||m.isMeshLambertMaterial||m.isMeshStandardMaterial);
  const defs={...m.defines};
  if(m.map) defs.USE_MAP='';
  if(m.fog) defs.USE_FOG='';
  if(inst) defs.USE_INSTANCING='';
  if(m.side===T.DoubleSide) defs.DOUBLE_SIDED='';
  const colorType=rgba?'vec4':'vec3';
  const colorV=useColor?'varying '+colorType+' vColor;':'';
  const input=(name,n)=>g.attributes[name]?'attribute vec'+n+' '+name+';':'const vec'+n+' '+name+'=vec'+n+'('+(name==='normal'?'0.,0.,1.':'0.')+');';
  let attrs=input('position',3)+input('normal',3)+input('uv',2);
  if (m.vertexColors && g.attributes.color) attrs+=input('color',rgba?4:3);
  if (inst) attrs+='attribute vec4 im0,im1,im2,im3;\n#define instanceMatrix mat4(im0,im1,im2,im3)\n';
  if (o.instanceColor) attrs+='attribute vec3 instanceColor;';
  const shader={uniforms:{...m.uniforms},vertexShader:raw?m.vertexShader:`
#include <common>
uniform mat3 mapTransform;
uniform vec4 spriteInfo;
${colorV} ${varying}
#include <fog_pars_vertex>
void main() {
  vUv=uv;
  vMapUv=(mapTransform*vec3(uv,1.)).xy;
  #include <color_vertex>
  #include <beginnormal_vertex>
  ${inst?'mat3 axes=mat3(instanceMatrix); objectNormal=axes*(objectNormal/max(vec3(.0000001),vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]))));':''}
  vNormal=normalize(normalMatrix*objectNormal);
  #include <begin_vertex>
  #include <project_vertex>
  vViewPosition=-mvPosition.xyz;
  #include <fog_vertex>
}`,fragmentShader:raw?m.fragmentShader:`
#include <common>
struct ReflectedLight {vec3 directDiffuse;vec3 indirectDiffuse;};
uniform vec3 diffuse,emissive,specular;
uniform float opacity,alphaTest,shininess;
uniform vec3 ambient,skyLight,groundLight,sunColor,sunDir;
uniform vec4 lamp,lampColor;
${lit?'uniform vec4 spotFrom[2],spotColor[2],spotDir[2]; uniform vec2 spotInner; uniform int spotCount;':''}
${m.isMeshStandardMaterial?'uniform float roughness,metalness;':''}
${m.map?'uniform sampler2D map;':''}
${m.alphaMap?'uniform sampler2D alphaMap;':''}
${shadow?'uniform mat4 lightFrom; uniform sampler2D shadeTex; uniform vec4 shadowInfo;':''}
${colorV} ${varying}
#include <fog_pars_fragment>
void main() {
  vec4 diffuseColor=vec4(diffuse,opacity);
  vec3 totalEmissiveRadiance=emissive;
  #include <map_fragment>
  #include <map_particle_fragment>
  #include <color_fragment>
  #include <alphatest_fragment>
  #include <specularmap_fragment>
  #include <normal_fragment_begin>
  #include <normal_fragment_maps>
  #include <emissivemap_fragment>
  vec3 outgoingLight=diffuseColor.rgb;
  ${lit?`
    vec3 nWorld=normal*mat3(viewMatrix);
    vec3 atWorld=cameraPosition-vViewPosition*mat3(viewMatrix);
    float visibility=1.;
    ${shadow?`
      vec4 sc=lightFrom*vec4(atWorld+nWorld*shadowInfo.y,1.);
      vec3 proj=sc.xyz/sc.w;
      if(dot(sunDir,nWorld)>0. && all(greaterThanEqual(proj,vec3(0)))&&all(lessThanEqual(proj,vec3(1)))) {
        float occ=0.;
        for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
          float z=textureLod(shadeTex,vec2(proj.x,1.-proj.y)+vec2(i,j)*shadowInfo.z,0.).r;
          if(proj.z+shadowInfo.x>z) occ+=1.;
        }
        visibility-=shadowInfo.w*occ/9.;
      }`:''}
    vec3 direct=sunColor*visibility*max(dot(sunDir,nWorld),0.);
    vec3 lighting=ambient+mix(groundLight,skyLight,nWorld.y*.5+.5)+direct;
    if(any(greaterThan(lampColor.rgb,vec3(0.)))){
    vec3 lightDelta=lamp.xyz-atWorld;
    float dLamp=max(.01,length(lightDelta));
    float attenuation=pow(max(0.,1.-pow(dLamp/max(.001,lamp.w),4.)),2.)/max(.01,pow(dLamp,lampColor.w));
    lighting+=lampColor.rgb*attenuation*max(dot(lightDelta/dLamp,nWorld),0.);
    }
    for(int i=0; i<spotCount; ++i) {
      vec3 delta=spotFrom[i].xyz-atWorld;
      float dist=max(length(delta),.01);
      vec3 dir=delta/dist;
      float cone=smoothstep(spotDir[i].w,spotInner[i],dot(dir,spotDir[i].xyz));
      float falloff=pow(max(0.,1.-pow(dist/spotFrom[i].w,4.)),2.)/max(.01,pow(dist,spotColor[i].w));
      lighting+=spotColor[i].rgb*cone*falloff*max(dot(dir,nWorld),0.);
    }
    ReflectedLight reflectedLight=ReflectedLight(diffuseColor.rgb*direct/3.14159265,diffuseColor.rgb*(lighting-direct)/3.14159265);
    outgoingLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+totalEmissiveRadiance;
    ${m.isMeshStandardMaterial?`
      vec3 eye=normalize(cameraPosition-atWorld);
      vec3 halfway=normalize(eye+sunDir);
      float nv=max(dot(nWorld,eye),.001);
      float nl=max(dot(sunDir,nWorld),0.);
      float nh=max(dot(halfway,nWorld),0.);
      float a2=pow(max(.0525,roughness),4.);
      float d=nh*nh*(a2-1.)+1.;
      vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalness);
      vec3 f=f0+(1.-f0)*pow(max(0.,1.-dot(eye,halfway)),5.);
      float vis=.5/max(.00001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
      outgoingLight=mix(outgoingLight,totalEmissiveRadiance,metalness)+direct*f*vis*a2/(3.14159265*d*d);
    `:m.isMeshLambertMaterial?'':'outgoingLight+=direct*specular*specularStrength*pow(max(0.,dot(normalize(sunDir+normalize(cameraPosition-atWorld)),nWorld)),max(1.,shininess));'}
  `:''}
  #include <opaque_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  ${m.premultipliedAlpha?'gl_FragColor.rgb*=gl_FragColor.a;':''}
}`};
  m.onBeforeCompile(shader,renderer);
  const chunks={
    common:'',begin_vertex:'vec3 transformed=position;',beginnormal_vertex:'vec3 objectNormal=normal;',
    project_vertex:sprite?`
      vec4 mvPosition=modelViewMatrix[3];
      vec2 scale=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
      vec2 delta=(position.xy+.5-spriteInfo.xy)*scale;
      mvPosition.xy+=mat2(spriteInfo.z,spriteInfo.w,-spriteInfo.w,spriteInfo.z)*delta;
      gl_Position=projectionMatrix*mvPosition;`:`
      vec4 mvPosition=modelViewMatrix*${inst?'instanceMatrix*':''}vec4(transformed,1.);
      gl_Position=projectionMatrix*mvPosition;
      ${points?`
        int v=int(gl_VertexIndex)%6;
        vMapUv=vec2(v==1||v==2||v==4?1.:0.,v==2||v==4||v==5?1.:0.);
        gl_Position.xy+=(vMapUv-.5)*2.*spriteInfo.x*gl_Position.w/outputSize*max(1.,spriteInfo.y/max(.01,-mvPosition.z));`:''}`,
    color_vertex:useColor?'vColor='+ (m.vertexColors&&g.attributes.color?'color':colorType+'(1.)')+';'+(o.instanceColor?'vColor.rgb*=instanceColor;':''):'',
    color_fragment:useColor?(rgba?'diffuseColor*=vColor;':'diffuseColor.rgb*=vColor;'):'',
    map_fragment:m.map?'vec4 sampledDiffuseColor=texture(map,vMapUv); diffuseColor*=sampledDiffuseColor;':'',map_particle_fragment:'',
    alphatest_fragment:(m.alphaMap?'diffuseColor.a*=texture(alphaMap,vMapUv).g;':'')+(m.alphaTest>0?'if(diffuseColor.a<alphaTest) discard;':''),
    specularmap_fragment:'float specularStrength=1.;',
    normal_fragment_begin:'vec3 normal=normalize(vNormal); if(!gl_FrontFacing) normal=-normal; vec3 nonPerturbedNormal=normal;',
    normal_fragment_maps:'',emissivemap_fragment:'',
    opaque_fragment:'gl_FragColor=vec4(outgoingLight,diffuseColor.a);',
    colorspace_fragment:'gl_FragColor=sRGBTransferOETF(gl_FragColor);',
  };
  const expand=s=>s.replace(/#include\s*<([\w_]+)>/g,(_,key)=>'\n'+(chunks[key]??T.ShaderChunk[key]??'')+'\n');
  const prefix=Object.entries(defs).filter(([,v])=>v!==false).map(([k,v])=>'#define '+k+' '+v+'\n').join('')+matrices+'\n'+common;
  return {uniforms:shader.uniforms, vertex:prefix+attrs+'\n'+expand(shader.vertexShader),
    fragment:prefix+expand(shader.fragmentShader)};
}
