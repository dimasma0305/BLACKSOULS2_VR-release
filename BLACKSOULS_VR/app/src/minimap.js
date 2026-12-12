// The map in a corner (setting 지도 - on until the player turns it off): in 3D where one is is hard to tell, so the
// original's own tiles round the player, with an arrow where the player stands and looks, in the original's window
// (rmwindow.js) - round (as it starts), or square. Turned with the view (as it starts), the player stays in its middle; north up it
// goes as the original's screen: it follows the player, but stops at the map's edges, where the player alone moves on
// (Game_Map#set_display_pos; a map smaller than it stays in its middle; a looping map goes on round). PC: a corner of
// the screen; VR: just over the right hand, turned to the eyes (as it starts - as the status panel over the left), or
// a corner of the view, in front of everything. Its shape, turning, place, size, opacity and how much it shows are the
// player's (menu → 설정 → 지도). Hidden while an event, a message or a menu holds the player - but in its own menu,
// where it shows what the settings do.
// On the tiles, the events in sight now, as the original's screen draws them (Sprite_Character): each one's picture as
// it is now - the frame of its character sheet it faces and steps with, or its tile -, where it is now, as see-through
// as it is; none that is out of sight (no page, erased, made unseen: what the world's sprites go by - sprites.js
// characterHidden). In the screen's order: the tiles drawn under characters, the events below / as / above characters
// (the lower on the screen in front), the tiles drawn over characters (☆) between the last two. A roaming monster
// shown as its body: its event's picture where the body is (symbols.js bodiesForEvents). Not events, so not drawn: the
// enemies of a fight, companions, other players.
import * as THREE from 'three';
import { G } from './globals.js';
import { render2D, loadTilesetImages } from './mapmesh.js';
import { loadImage, loadCanvas } from './assets.js';
import { TS, TileDrawer } from './tiles.js';
import { drawWindow } from './rmwindow.js';
import { characterHidden, sheetInfo } from './sprites.js';

const PX = 320;                            // its canvas, square
const S = PX / 160;                        // canvas pixels per original pixel (a window of 160 x 160)
const INSET = 10;                          // the map inside the window's frame (original pixels)
export const MINIMAP_ZOOMS = [9, 13, 17, 25];     // tiles across (the original's screen showed 17 x 13)
export const MINIMAP_DEFAULTS = { size: 0.25, x: 1, y: 1, zoom: 2, opacity: 1, shape: 'round', rotate: true, hand: true };
const REFRESH = 1 / 20;                    // s between redraws
const HAND_SIZE = 0.6;                     // m across at size 1, on the hand (0.15 m as it starts)
const HAND_UP = 0.07, HAND_BACK = 0.04;    // m: its foot over the hand, and back from the fist toward the wrist (off the blade)
const _m = new THREE.Matrix4(), _back = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export function minimapPlace() {
  const p = { ...MINIMAP_DEFAULTS, ...(G.settings.minimapPlace || {}) };
  const clamp = THREE.MathUtils.clamp;
  p.size = clamp(+p.size || MINIMAP_DEFAULTS.size, 0.15, 0.6);
  p.x = clamp(+p.x, -1, 1); p.y = clamp(+p.y, -1, 1);
  p.zoom = clamp(p.zoom | 0, 0, MINIMAP_ZOOMS.length - 1);
  p.opacity = clamp(+p.opacity || MINIMAP_DEFAULTS.opacity, 0.2, 1);
  p.shape = p.shape === 'square' ? 'square' : 'round';
  p.rotate = p.rotate !== false;
  p.hand = p.hand !== false;               // (VR: over the right hand; else a corner of the view)
  return p;
}

export class Minimap {
  constructor(camera) {
    this.camera = camera;
    const c = this.canvas = document.createElement('canvas');
    c.width = c.height = PX;
    this.ctx = c.getContext('2d');
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    this.mesh.renderOrder = 3000;          // (over the world and the screen's tone, under the menus' panels: 3100)
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    camera.add(this.mesh);
    this.mapId = -1; this.picture = null; this.over = null; this.drawer = null; this.scale = 0.5; this.token = 0;
    this.sheets = new Map();               // (the events' character sheets: name -> { canvas, info }; null: not read yet, or none)
    this.bush = new WeakMap();             // (how deep each event stands in a bush - bushDepth)
    this.wait = 0;
    this.preview = false;                  // (its menu is open: shown over the menu)
  }
  hide() { this.mesh.visible = false; }
  // the map's own picture: its tiles at 16 pixels a tile (8 on a big map), over its floor picture (遠景床: tiled from the
  // corner, as the game lays it) or a picture that loops under it (the sea round a ship). In two: what the original's
  // screen draws under its characters, and (over) the tiles it draws over them - the events go between
  async build() {
    const m = G.map, grid = m.grid, map = m.map;
    const token = ++this.token;
    this.mapId = m.mapId; this.picture = null; this.over = null; this.drawer = null;
    const scale = Math.max(8, Math.min(16, Math.floor(2048 / Math.max(grid.w, grid.h)))) / TS;
    const tiles = await render2D(grid, scale, 'under'), over = await render2D(grid, scale, 'over');
    const name = map.parallax_show ? map.parallax_name || '' : '';
    const under = name && (/^yuka/i.test(name) || map.parallax_loop_x || map.parallax_loop_y) ? await loadImage('Graphics/Parallaxes', name).catch(() => null) : null;
    const drawer = new TileDrawer(await loadTilesetImages(grid.tileset), grid.flags);
    if (token !== this.token) return;
    const c = document.createElement('canvas');
    c.width = tiles.width; c.height = tiles.height;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    if (under) {
      const w = under.width * scale, h = under.height * scale;
      for (let y = 0; y < c.height; y += h) for (let x = 0; x < c.width; x += w) g.drawImage(under, x, y, w, h);
    }
    g.drawImage(tiles, 0, 0);
    this.picture = c; this.over = over; this.drawer = drawer; this.scale = scale;
    this.wait = 0;
  }
  // a character sheet of the events' pictures (the canvases the world's sprites are cut from - assets.js keeps them):
  // null until it is read - the map is drawn again then -, and when there is none
  sheet(name) {
    const s = this.sheets.get(name);
    if (s !== undefined) return s;
    this.sheets.set(name, null);
    loadCanvas('Graphics/Characters', name).then(c => { if (c) { this.sheets.set(name, { canvas: c, info: sheetInfo(name, c) }); this.wait = 0; } }).catch(() => {});
    return null;
  }
  // how many pixels of a character's feet a bush hides (Game_CharacterBase#update_bush_depth): 8, standing as characters
  // do (not below or above them) on a bush tile, not an object, not in a jump; walking, as it was until it arrives
  bushDepth(ev, object, body) {
    const m = G.map, cx = body ? m.wrapX(Math.round(body.fx)) : ev.x, cy = body ? m.wrapY(Math.round(body.fy)) : ev.y;
    if (ev.priorityType !== 1 || object || (!body && ev.jumping()) || !m.grid.isBush(cx, cy)) { this.bush.delete(ev); return 0; }
    if (body || !ev.moving()) this.bush.set(ev, 8);
    return this.bush.get(ev) || 0;
  }
  // the events in sight now, each as the original's screen draws it (Sprite_Character, Game_CharacterBase#screen_x / y / z):
  // a 32 x 32 tile on its cell, or a frame of its character sheet - the one it faces and steps with -, its foot's middle
  // on the cell's bottom edge (a person's 4 pixels higher - shift_y; a jump higher). x, y: its cell's corner from the
  // map's middle here, in tiles. Out of sight (the world's rule - sprites.js characterHidden): none - but a roaming
  // monster shown as its body, whose event's picture goes where the body is (symbols.js bodiesForEvents). In the
  // screen's order: by depth (below / as / above characters: 0 / 100 / 200), the lower on the screen in front, then the
  // later event
  eventsInSight(vx, vy, reach) {
    const m = G.map, out = [], bodies = G.combat?.bodiesForEvents?.() || null;
    for (const ev of m.eventList) {
      const tile = ev.tileId > 0, name = tile ? '' : ev.characterName;
      if (!tile && !name) continue;
      const body = bodies?.get(ev) || null;
      const x = m.nearX(body ? body.fx : ev.realX, vx - 0.5) - vx, y = m.nearY(body ? body.fy : ev.realY, vy - 0.5) - vy;
      if (Math.abs(x) > reach + 8 || Math.abs(y) > reach + 8) continue;
      if (!body && characterHidden(ev)) continue;
      const sheet = tile ? null : this.sheet(name);
      if (!tile && !sheet) continue;
      const fw = tile ? TS : sheet.info.fw, fh = tile ? TS : sheet.info.fh;
      // (the original's object_character?: a tile, or a sheet whose name begins with !)
      const object = tile || name[0] === '!';
      const up = (object ? 0 : 4) + (!body && ev.jumping() ? ev.jumpHeight() : 0);
      const left = x + 0.5 - fw / TS / 2, bottom = y + 1 - up / TS;
      if (left > reach || left + fw / TS < -reach || bottom < -reach || bottom - fh / TS > reach) continue;
      const e = { ev, tile, z: ev.priorityType * 100, left, bottom, fw, fh, alpha: Math.max(0, Math.min(255, ev.opacity ?? 255)) / 255, add: ev.blendType === 1 };
      if (!tile) {
        const dir = body ? body.dir : ev.direction, pattern = body ? body.pattern : ev.pattern, i = sheet.info.single ? 0 : ev.characterIndex;
        e.canvas = sheet.canvas;
        e.sx = ((i % 4) * 3 + (pattern >= 0 && pattern < 3 ? pattern : 1)) * fw;
        e.sy = (Math.floor(i / 4) * 4 + ([2, 4, 6, 8].includes(dir) ? (dir - 2) / 2 : 0)) * fh;
        e.bush = Math.min(fh, this.bushDepth(ev, object, body));
      }
      if (e.alpha > 0) out.push(e);
    }
    return out.sort((a, b) => a.z - b.z || a.bottom - b.bottom || a.ev.id - b.ev.id);
  }
  drawEvent(ctx, e, ppt) {
    ctx.save();
    ctx.translate(e.left * ppt, (e.bottom - e.fh / TS) * ppt);
    ctx.scale(ppt / TS, ppt / TS);
    ctx.globalAlpha = e.alpha;
    if (e.add) ctx.globalCompositeOperation = 'lighter';
    if (e.tile) this.drawer.draw(ctx, e.ev.tileId, 0, 0);
    else {
      const top = e.fh - e.bush;
      if (top > 0) ctx.drawImage(e.canvas, e.sx, e.sy, e.fw, top, 0, 0, e.fw, top);
      // (the feet in a bush: half as plain - the sprite's bush_opacity, 128)
      if (e.bush > 0) { ctx.globalAlpha = e.alpha * 128 / 255; ctx.drawImage(e.canvas, e.sx, e.sy + top, e.fw, e.bush, 0, top, e.fw, e.bush); }
    }
    ctx.restore();
  }
  // whether it shows now: turned on, in the game, the player free to move (or its own menu open)
  wanted() {
    const m = G.map, ui = G.ui;
    if (G.settings.minimap === false || !G.state || !m?.grid) return false;
    if (this.preview) return true;
    if (m.transferring || ui.messageBusy() || ui.menuOpen || ui.sceneOpen || ui.prompt?.shown) return false;
    if (m.playerChar.moveRouteForcing || G.combat?.playerDead) return false;
    if (m.interpreter.running() && m.interpreter.waitMode !== 'battle') return false;
    return true;
  }
  update(dt, inGame) {
    if (!inGame || !this.wanted()) { this.hide(); return; }
    const m = G.map;
    if (m.mapId !== this.mapId) this.build().catch(e => console.warn('[minimap]', e));
    if (!this.picture) { this.hide(); return; }
    const p = minimapPlace();
    this.place(p);
    this.mesh.material.opacity = p.opacity;
    this.mesh.visible = true;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = REFRESH;
    this.draw(p);
  }
  // PC: in the screen's corner (a share of its height, its x / y from -1 left / bottom to 1 right / top); VR: just over
  // the right hand, turned to the eyes - in the player's own space (the rig's) as the hand is, so it goes with the hand
  // however one moves; over what the hand holds -, or as far to the side as a share of the view, a metre off, turned to
  // the eyes
  place(p) {
    const mesh = this.mesh, cam = this.camera;
    const grip = G.vr && p.hand ? G.input?.controllers?.right?.grip : null;
    const parent = grip && grip.parent === cam.parent ? grip.parent : cam;
    if (mesh.parent !== parent) parent.add(mesh);
    if (parent !== cam) {
      const size = p.size * HAND_SIZE;
      mesh.scale.setScalar(size);
      _back.set(0, 0, 1).applyQuaternion(grip.quaternion).setY(0);
      if (_back.lengthSq() > 1e-6) _back.setLength(HAND_BACK);
      mesh.position.copy(grip.position).add(_back);
      mesh.position.y += HAND_UP + size / 2;
      mesh.quaternion.setFromRotationMatrix(_m.lookAt(cam.position, mesh.position, UP));
    } else if (!G.vr) {
      const d = 0.5;
      const h = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * d, w = h * cam.aspect, size = p.size * h, gap = 0.025 * h;
      mesh.scale.setScalar(size);
      mesh.position.set(p.x * (w / 2 - size / 2 - gap), p.y * (h / 2 - size / 2 - gap), -d);
      mesh.quaternion.identity();
    } else {
      const d = 1.0, size = p.size * 0.6;
      mesh.scale.setScalar(size);
      mesh.position.set(d * Math.tan(THREE.MathUtils.degToRad(p.x * 30)), d * Math.tan(THREE.MathUtils.degToRad(p.y * 24)), -d);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), mesh.position.clone().negate().normalize());
    }
  }
  // where on the map its middle is (in tiles): the player - or, north up, the original's screen's way at the edges
  centre(p, across, cx, cy) {
    const m = G.map, half = across / 2;
    if (p.rotate) return [cx, cy];
    const axis = (c, size, loop) => (loop ? c : size <= across ? size / 2 : THREE.MathUtils.clamp(c, half, size - half));
    return [axis(cx, m.grid.w, m.loopX), axis(cy, m.grid.h, m.loopY)];
  }
  draw(p = minimapPlace()) {
    const { ctx } = this, m = G.map, pc = m.playerChar;
    const round = p.shape === 'round', mid = PX / 2, inner = 80 - INSET;
    ctx.clearRect(0, 0, PX, PX);
    // the window: square as the original's, or round (its background inside a ring)
    if (round) {
      ctx.save();
      ctx.beginPath(); ctx.arc(mid, mid, mid - 1, 0, Math.PI * 2); ctx.clip();
      drawWindow(ctx, S, -16, -16, 192, 192);
      ctx.restore();
    } else drawWindow(ctx, S, 0, 0, 160, 160);
    const across = MINIMAP_ZOOMS[p.zoom], ppt = inner * 2 * S / across, src = TS * this.scale;
    // the player's continuous place (the middle of a cell is a whole number); the view's middle
    const cx = pc.fx + 0.5, cy = pc.fy + 0.5;
    const [vx, vy] = this.centre(p, across, cx, cy);
    const f = G.player?.forward2D?.() || { x: 0, z: 1 };
    const look = Math.atan2(f.z, f.x);
    ctx.save();
    ctx.beginPath();
    if (round) ctx.arc(mid, mid, inner * S, 0, Math.PI * 2);
    else ctx.rect(mid - inner * S, mid - inner * S, inner * 2 * S, inner * 2 * S);
    ctx.clip();
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.translate(mid, mid);
    if (p.rotate) ctx.rotate(-Math.PI / 2 - look);      // (where the view looks: up)
    const mw = m.grid.w, mh = m.grid.h;
    // (a looping map goes on round its edges - drawn about the copy of it the view's middle is over: the player walks on
    // past the edge, their place keeps counting)
    const tiles = picture => {
      ctx.imageSmoothingEnabled = ppt < src;
      const kx = m.loopX ? Math.floor(vx / mw) : 0, ky = m.loopY ? Math.floor(vy / mh) : 0;
      for (const i of m.loopX ? [-1, 0, 1] : [0]) for (const j of m.loopY ? [-1, 0, 1] : [0]) {
        ctx.drawImage(picture, ((kx + i) * mw - vx) * ppt, ((ky + j) * mh - vy) * ppt, mw * ppt, mh * ppt);
      }
    };
    tiles(this.picture);
    // a stage set lying over the map (stageset.js - a play's act in another room): that room's own picture on its side
    // of the circle, within the map's edges (moved with it - ground.box); a set that goes round: on round its edges, as
    // far as its own map goes the other way
    const ground = G.terrain, set = ground?.set;
    const setPart = picture => {
      if (!set || !picture) return;
      const round = set.loopX || set.loopY, far = 1e5;
      const R = (Number.isFinite(ground.r) ? ground.r : 1e4) * ppt;
      const [x0, y0, w0, h0] = round ? [-far, -far, far * 2, far * 2] : [(ground.box[0] - vx) * ppt, (ground.box[1] - vy) * ppt, ground.box[2] * ppt, ground.box[3] * ppt];
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, y0, w0, h0); ctx.clip();
      ctx.beginPath();
      if (ground.dir < 0) ctx.rect(x0, y0, w0, h0);
      ctx.arc((ground.cx + 0.5 - vx) * ppt, (ground.cy + 0.5 - vy) * ppt, R, 0, Math.PI * 2);
      ctx.clip(ground.dir < 0 ? 'evenodd' : 'nonzero');
      if (picture === set.picture) { ctx.fillStyle = '#000'; ctx.fillRect(x0, y0, w0, h0); }
      ctx.imageSmoothingEnabled = ppt < TS * set.scale;
      const sw = set.grid.w, sh = set.grid.h;
      // (drawn in its own axes, turned as it lies - about the middle of its first cell, which is on the map's cell (ox, oy))
      ctx.translate((set.ox + 0.5 - vx) * ppt, (set.oy + 0.5 - vy) * ppt);
      ctx.rotate((set.rot || 0) * Math.PI / 2);
      ctx.translate(-0.5 * ppt, -0.5 * ppt);
      // (going round: the copy of it the view's middle is over and one more each way, counted along its own axes)
      const [lx, ly] = set.loc(vx - 0.5, vy - 0.5, false);
      const kx = set.loopX ? Math.floor((lx + 0.5) / sw) : 0, ky = set.loopY ? Math.floor((ly + 0.5) / sh) : 0;
      // (going round, its floor picture runs on from copy to copy, as on its ground - stageset.js roll: laid from its
      // first copy's corner at the picture's own size, its tiles over that copy by copy)
      if (round && picture === set.picture && set.back && set.tiles) {
        const pattern = ctx.createPattern(set.back, 'repeat');
        pattern.setTransform(new DOMMatrix().scale(ppt / TS));
        ctx.fillStyle = pattern;
        ctx.fillRect((set.loopX ? kx - 1 : 0) * sw * ppt, (set.loopY ? ky - 1 : 0) * sh * ppt, (set.loopX ? 3 : 1) * sw * ppt, (set.loopY ? 3 : 1) * sh * ppt);
        picture = set.tiles;
      }
      for (const i of set.loopX ? [-1, 0, 1] : [0]) for (const j of set.loopY ? [-1, 0, 1] : [0]) {
        ctx.drawImage(picture, (kx + i) * sw * ppt, (ky + j) * sh * ppt, sw * ppt, sh * ppt);
      }
      ctx.restore();
    };
    setPart(set?.picture);
    // the events in sight (eventsInSight), in the screen's order: those below and as characters, the tiles drawn over
    // characters, those above characters
    const events = this.eventsInSight(vx, vy, across * 0.75 + 1);
    ctx.imageSmoothingEnabled = ppt < TS;
    let k = 0;
    for (; k < events.length && events[k].z < 200; k++) this.drawEvent(ctx, events[k], ppt);
    // (the map's own tiles drawn over characters: not where a set has wholly covered it)
    if (this.over && !(set && !ground.moving && ground.dir > 0)) tiles(this.over);
    setPart(set?.over);
    ctx.imageSmoothingEnabled = ppt < TS;
    for (; k < events.length; k++) this.drawEvent(ctx, events[k], ppt);
    // the player: an arrow where the view looks (turned with the map, it points up)
    const r = Math.max(7, ppt * 0.55);
    ctx.translate((cx - vx) * ppt, (cy - vy) * ppt);
    ctx.rotate(look);
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, r * 0.65); ctx.lineTo(-r * 0.35, 0); ctx.lineTo(-r * 0.7, -r * 0.65); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.stroke();
    ctx.restore();
    // a round one's rim: the frame's colours as a ring
    if (round) {
      ctx.save();
      ctx.beginPath(); ctx.arc(mid, mid, inner * S + 3, 0, Math.PI * 2);
      ctx.lineWidth = 6; ctx.strokeStyle = this.rimColour(); ctx.stroke();
      ctx.beginPath(); ctx.arc(mid, mid, inner * S, 0, Math.PI * 2);
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
      ctx.restore();
    }
    this.tex.needsUpdate = true;
  }
  // the window skin's frame colour - the brightest down the middle of its top edge -, for a round map's rim
  rimColour() {
    if (this.rim) return this.rim;
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const g = c.getContext('2d', { willReadFrequently: true });
    drawWindow(g, 1, 0, 0, 160, 160, { backOpacity: 0 });
    const d = g.getImageData(80, 0, 1, 16).data;
    let best = null, lum = -1;
    for (let k = 0; k < d.length; k += 4) {
      const l = d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114;
      if (d[k + 3] > 200 && l > lum) { lum = l; best = `rgb(${d[k]},${d[k + 1]},${d[k + 2]})`; }
    }
    this.rim = best || 'rgb(200,120,170)';
    return this.rim;
  }
}
