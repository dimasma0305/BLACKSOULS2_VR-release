import { masonryAtlas } from '../../client/src/world/masonry.js';

// One depth-tested material for ground and masonry. Keep the source UVs,
// normals, vertex colours and atlas layers of intact, torn and cracked walls.
const shader = /* wgsl */ `
struct Vertex {
  @builtin(position) clip: vec4f,
  @location(0) color: vec3f,
  @location(1) tile: vec3f,
}
@group(0) @binding(0) var<storage,read> atlas: array<u32>;
@group(0) @binding(1) var<uniform> camera: vec4f;

@vertex fn vertex(@location(0) p: vec3f, @location(1) normal: vec3f,
                  @location(2) color: vec3f, @location(3) tile: vec3f) -> Vertex {
  let forward = normalize(vec3f(45.0, 3.0, 24.0) - camera.xyz);
  let right = normalize(cross(forward, vec3f(0, 1, 0)));
  let up = cross(right, forward);
  let d = p - camera.xyz;
  let z = dot(d, forward);
  var v: Vertex;
  v.clip = vec4f(dot(d, right) * 1.82 / camera.w, dot(d, up) * 1.82, z * 1.001 - 0.2, z);
  let sun = max(0.0, dot(normalize(normal), normalize(vec3f(-0.5, 0.7, 0.3))));
  v.color = color * (vec3f(0.38, 0.41, 0.51) + sun * vec3f(1.08, 0.97, 0.83));
  v.tile = tile;
  return v;
}

@fragment fn fragment(v: Vertex) -> @location(0) vec4f {
  var rgb = v.color;
  if (v.tile.z >= 0.0) {
    let coord = vec2u(fract(v.tile.xy) * 128.0);
    let index = (u32(round(v.tile.z)) * 128u + coord.y) * 128u + coord.x;
    let texel = f32(atlas[index] & 255u) / 255.0;
    rgb *= pow(texel, 2.2);
  }
  let haze = smoothstep(25.0, 110.0, 1.0 / v.clip.w);
  return vec4f(mix(sqrt(rgb), vec3f(0.73, 0.79, 0.84), haze), 1.0);
}`;

export function createRenderer(device, context, format, width, height) {
  const depth = device.createTexture({
    size: { width, height }, format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT,
  });
  const depthView = depth.createView();
  const module = device.createShaderModule({ code: shader });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: {
      module, entryPoint: 'vertex',
      buffers: [{ arrayStride: 48, stepMode: 'vertex',
        attributes: [0, 1, 2, 3].map(shaderLocation => ({ shaderLocation, offset: shaderLocation * 12, format: 'float32x3' })) }],
    },
    fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  });
  const resources = [];
  function upload(data, usage) {
    const buffer = device.createBuffer({ size: data.byteLength, usage: usage | GPUBufferUsage.COPY_DST });
    resources.push(buffer);
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  }
  const image = masonryAtlas().image;
  if (image.width !== 128 || image.height !== 128) throw new Error('Unexpected masonry atlas size');
  const atlas = upload(image.data, GPUBufferUsage.STORAGE);
  const eye = new Float32Array([65, 22, 56, width / height]);
  const camera = upload(eye, GPUBufferUsage.UNIFORM);
  const group = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [atlas, camera].map((buffer, binding) => ({ binding, resource: { buffer } })),
  });
  const loaded = new Map();
  return {
    prepare(meshes) {
      return meshes.map(vertices => {
        if (!loaded.has(vertices)) loaded.set(vertices, upload(vertices, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_SRC));
        return [loaded.get(vertices), vertices.length / 12];
      });
    },
    camera,
    draw(batches, angle, effects = null, rewind = null, offscreen = null) {
      eye[0] = 45 + 32 * Math.sin(angle);
      eye[2] = 24 + 32 * Math.cos(angle);
      device.queue.writeBuffer(camera, 0, eye);
      const cmd = device.createCommandEncoder();
      effects?.simulate(cmd, rewind);
      const pass = cmd.beginRenderPass({
        colorAttachments: [{
          view: offscreen ?? context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store',
          clearValue: { r: 0.73, g: 0.79, b: 0.84, a: 1 },
        }],
        depthStencilAttachment: { view: depthView, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' },
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      for (const [buffer, count] of batches) {
        pass.setVertexBuffer(0, buffer);
        pass.draw(count);
      }
      effects?.draw(pass);
      pass.end();
      device.queue.submit([cmd.finish()]);
      if (!offscreen) context.present?.();
    },
    dispose() {
      for (const buffer of resources) buffer.destroy();
      loaded.clear();
      depth.destroy();
    },
  };
}
