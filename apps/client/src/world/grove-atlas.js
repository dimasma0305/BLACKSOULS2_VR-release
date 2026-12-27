import * as T from 'three';
import { worldFx } from './worldfx.js';

// Reuse the tree silhouettes already decoded at map load. Only self-shade
// belongs here: neighbouring trees and the floor can disappear at any time.
const CELL = 128, PAD = 6, SIDE = CELL - 2 * PAD;
export function groveAtlas(list) {
  const images = new Map();
  for (const { look } of list) if (look.card) images.set(look, look.card);
  if (!images.size || images.size > 256) return;
  const cols = Math.ceil(Math.sqrt(images.size)), width = cols * CELL;
  const height = Math.ceil(images.size / cols) * CELL;
  const pixels = new Uint8Array(width * height * 4), rects = new Map();
  for (const [look, { px, w, top, end, foot, span }] of images) {
    const x0 = rects.size % cols * CELL + PAD, y0 = Math.floor(rects.size / cols) * CELL + PAD;
    rects.set(look, [x0 / width, y0 / height, (x0 + SIDE) / width, (y0 + SIDE) / height]);
    for (let j = 0; j < SIDE; j++) {
      const y = end - 1 - Math.floor((j + 0.5) / SIDE * (end - top));
      for (let i = 0; i < SIDE; i++) {
        const x = Math.floor(foot + ((i + 0.5) * 2 / SIDE - 1) * span);
        if (x < 0 || x >= w) continue;
        const s = (x + y * w) * 4, d = (x0 + i + (y0 + j) * width) * 4;
        if (px[s + 3] < 128) continue;
        let cover = 0;
        for (const step of [2, 5, 10, 18]) {
          if (y - step >= top && px[s + 3 - w * step * 4] >= 128) cover++;
        }
        const shade = 1 - 0.028 * cover;
        for (let k = 0; k < 3; k++) pixels[d + k] = Math.round(px[s + k] * shade);
        pixels[d + 3] = 255;
      }
    }
  }
  const map = new T.DataTexture(pixels, width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  const material = new T.MeshLambertMaterial({ map, alphaTest: 0.32, side: T.DoubleSide });
  material.userData.billboard = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 center;')
      .replace('#include <begin_vertex>', `
        vec2 face = cameraPosition.xz - (modelMatrix * vec4(center, 1.)).xz;
        face = normalize(face + vec2(0.00001, 0.));
        vec3 transformed = center + vec3(face.y * position.x, position.y, -face.x * position.x);`);
  };
  material.customProgramCacheKey = () => 'grove-atlas';
  return { rects, material: worldFx(material, 'map') };
}

// One draw for a patch. All loop copies share the same geometry, so the
// ordinary breakable index journal hides and restores every copy together.
export function distantGrove(trees, mid, at, atlas) {
  const geometry = new T.BufferGeometry(), positions = [], centers = [], uv = [], normal = [], idx = [];
  const box = new T.Box3(), p = new T.Vector3();
  for (const { look, x, y, z } of trees) {
    const tree = at.get(x + ',' + z), [u, v, r, b] = atlas.rects.get(look);
    const half = look.wide * tree.size, h = look.high * tree.size, first = positions.length / 3;
    const dx = x - mid.x, dy = y - mid.y, dz = z - mid.z;
    box.expandByPoint(p.set(dx - half, dy, dz - half));
    box.expandByPoint(p.set(dx + half, dy + h, dz + half));
    positions.push(-half,0,0, half,0,0, half,h,0, -half,h,0);
    uv.push(u,v, r,v, r,b, u,b);
    for (let i = 0; i < 4; i++) {
      centers.push(dx,dy,dz);
      normal.push(0,1,0);
    }
    tree.parts.push({ geometry, start: idx.length, count: 6 });
    idx.push(first,first+1,first+2,first,first+2,first+3);
  }
  geometry.setIndex(idx);
  for (const [name, a] of Object.entries({ position: positions, center: centers, uv, normal })) {
    geometry.setAttribute(name, new T.Float32BufferAttribute(a, name === 'uv' ? 2 : 3));
  }
  geometry.boundingBox = box;
  geometry.boundingSphere = box.getBoundingSphere(new T.Sphere());
  const mesh = new T.Mesh(geometry, atlas.material);
  mesh.name = 'distant-grove';
  return mesh;
}
