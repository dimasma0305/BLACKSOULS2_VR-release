// figure.js away from the game's own thread: a body takes some hundredths of a second, longer than a frame may take in a headset.
import { figureOf } from './figure.js';
import { sculptFigure } from './painted-profiles.js';

self.onmessage = ({ data: { id, views, options } }) => {
  let body = null;
  try {
    const m = options.profile ? sculptFigure(views.front, options.profile, options.lead, views.back) : figureOf(views, options);
    if (m) body = { position: Float32Array.from(m.position), normal: Float32Array.from(m.normal), uv: Float32Array.from(m.uv), index: Uint32Array.from(m.index), skin: m.skin };
  } catch (e) { self.postMessage({ id, error: String(e) }); return; }
  self.postMessage({ id, body }, body ? [body.position.buffer, body.normal.buffer, body.uv.buffer, body.index.buffer, body.skin.px.buffer] : []);
};
