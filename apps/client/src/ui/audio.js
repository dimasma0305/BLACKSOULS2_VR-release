// Audio: BGM/BGS as RGSS3 plays them (an Ogg's loop points by Web Audio, any other file streamed with <audio>), SE/ME
// decoded with Web Audio (SE optionally positional).
import { G } from '../core/globals.js';
import { $data } from '../data/data.js';
import { resolveAudio, gameUrl } from '../data/assets.js';

// ---- BGM / BGS as RGSS3 plays them ----
// An Ogg's LOOPSTART and LOOPLENGTH comments (sample positions) are its loop: played to LOOPSTART + LOOPLENGTH it goes
// back to LOOPSTART - what comes before is heard once, what follows the end never (RPG Maker VX Ace's help, Resources:
// OGG). Such a file is decoded and repeated by Web Audio at those points; any other streams through <audio>, repeated
// whole. The file's loop from its Vorbis comment header, in s: { start, end } - or null
export function oggLoopPoints(bytes) {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 65536));
  const id = head.indexOf('\x01vorbis'), at = id < 0 ? -1 : head.indexOf('\x03vorbis', id);
  if (at < 0 || bytes.length < id + 16) return null;
  const rate = new DataView(bytes.buffer, bytes.byteOffset + id + 12, 4).getUint32(0, true);
  const setup = head.indexOf('\x05vorbis', at), tags = head.slice(at, setup < 0 ? undefined : setup);
  const s = /LOOPSTART=(\d+)/.exec(tags), l = /LOOPLENGTH=(\d+)/.exec(tags);
  if (!rate || !s || !l || !(+l[1] > 0)) return null;
  return { start: +s[1] / rate, end: (+s[1] + +l[1]) / rate };
}
// (decoded music is large: the last few files with loop points stay decoded; which files have none is remembered.
// Only a file's start is read to know: one with none is let go there - its <audio> streams it at once - and one with
// them is read on to its end)
const DECODED = new Map(), NO_LOOP = new Set(), KEEP_DECODED = 3, HEAD_BYTES = 65536;
async function readLooped(url) {
  const r = await fetch(url);
  if (!r.ok || !r.body) return null;
  const reader = r.body.getReader(), parts = [];
  let size = 0, points;
  const bytes = () => { const b = new Uint8Array(size); let o = 0; for (const x of parts) { b.set(x, o); o += x.length; } return b; };
  for (;;) {
    const { done, value } = await reader.read();
    if (value) { parts.push(value); size += value.length; }
    if (points === undefined && (done || size >= HEAD_BYTES)) {
      points = oggLoopPoints(bytes());
      if (!points) { NO_LOOP.add(url); if (!done) reader.cancel().catch(() => {}); return null; }
    }
    if (done) return { bytes: bytes(), points };
  }
}
function loopOf(ctx, url) {
  if (NO_LOOP.has(url)) return Promise.resolve(null);
  let p = DECODED.get(url);
  if (p) DECODED.delete(url);
  else {
    const drop = () => { if (DECODED.get(url) === p) DECODED.delete(url); return null; };
    p = readLooped(url).then(f => (f ? ctx.decodeAudioData(f.bytes.buffer).then(buffer => ({ buffer, ...f.points })) : drop())).catch(drop);
  }
  DECODED.set(url, p);
  while (DECODED.size > KEEP_DECODED) DECODED.delete(DECODED.keys().next().value);
  return p;
}
// A BGM or BGS playing - the few things of <audio>'s the rest of this file uses (volume, playbackRate, currentTime,
// paused, play(), pause(), src = '' to let it go): played by Web Audio at the file's loop points (points) when it has
// them, by <audio> (el) otherwise. Until an Ogg's comments are read, what is asked of it is kept for then
class LoopTrack {
  constructor(mgr, url, ogg, volume, rate) {
    this.mgr = mgr; this._volume = volume; this._rate = rate; this._at = 0; this._paused = false; this.gone = false;
    this.el = null; this.points = null; this.node = null; this.gain = null; this.t0 = 0;
    if (!ogg) { this.useElement(url); return; }
    loopOf(mgr.ensure(), url).then(points => {
      if (this.gone) return;
      if (!points) { this.useElement(url); return; }
      this.points = points;
      if (!this._paused) this.startNode();
    });
  }
  useElement(url) {
    const el = this.el = new Audio(url);
    el.loop = true;
    el.preservesPitch = false;
    el.playbackRate = this._rate;
    el.volume = this._volume * (this.duck ?? 1);
    if (this._at > 0) el.currentTime = this._at;
    if (!this._paused) el.play().catch(() => {});
  }
  // (a place in the file, the loop's repeats folded back into it)
  wrap(t) {
    const p = this.points;
    const end = p ? Math.min(p.end, p.buffer.duration) : 0;
    return p && t >= end && end > p.start ? p.start + (t - p.start) % (end - p.start) : Math.max(0, t);
  }
  startNode() {
    const ctx = this.mgr.ensure(), p = this.points;
    if (!this.gain) { this.gain = ctx.createGain(); this.gain.connect(ctx.destination); }
    this.gain.gain.value = this._volume * (this.duck ?? 1);
    const n = this.node = ctx.createBufferSource();
    n.buffer = p.buffer;
    n.loop = true; n.loopStart = p.start; n.loopEnd = Math.min(p.end, p.buffer.duration);
    n.playbackRate.value = this._rate;
    n.connect(this.gain);
    this._at = this.wrap(this._at); this.t0 = ctx.currentTime;
    n.start(0, this._at);
  }
  stopNode() {
    if (!this.node) return;
    this._at = this.currentTime;
    try { this.node.stop(); } catch { /* */ }
    this.node.disconnect(); this.node = null;
  }
  get volume() { return this._volume; }
  set volume(v) {
    this._volume = v;
    const level = v * (this.duck ?? 1);
    if (this.el) this.el.volume = level;
    if (this.gain) this.gain.gain.value = level;
  }
  duckTo(level) { this.duck = level; this.volume = this._volume; }
  get playbackRate() { return this._rate; }
  set playbackRate(r) {
    if (this.node) { this._at = this.currentTime; this.t0 = this.mgr.ctx.currentTime; this.node.playbackRate.value = r; }
    this._rate = r;
    if (this.el) this.el.playbackRate = r;
  }
  get currentTime() {
    if (this.el) return this.el.currentTime;
    return this.node ? this.wrap(this._at + (this.mgr.ctx.currentTime - this.t0) * this._rate) : this._at;
  }
  set currentTime(t) {
    if (this.el) { this.el.currentTime = t; return; }
    const on = !!this.node;
    if (on) { try { this.node.stop(); } catch { /* */ } this.node.disconnect(); this.node = null; }
    this._at = Math.max(0, t);
    if (on) this.startNode();
  }
  get paused() { return this.el ? this.el.paused : this._paused; }
  play() {
    this._paused = false;
    if (this.el) return this.el.play();
    if (this.points && !this.node && !this.gone) this.startNode();
    return Promise.resolve();
  }
  pause() { this._paused = true; if (this.el) this.el.pause(); this.stopNode(); }
  get src() { return this.el ? this.el.src : ''; }
  set src(v) {
    if (v) return;
    this.gone = true;
    this.pause();
    if (this.el) this.el.src = '';
    this.gain?.disconnect();
    this.gain = null; this.points = null;
  }
}

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.bgm = null; this.bgs = null; this.savedBgm = null;
    // (?mute on the page's address: no sound at all - a developer's check in a browser pane beside other work. The tests'
    // own browsers are started muted)
    this.master = new URLSearchParams(location.search).has('mute') ? 0 : 0.9;
    this.seVoices = [];
  }
  ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.master;
      this.out.connect(this.ctx.destination);
      this.ambient = this.ctx.createBiquadFilter();
      this.ambient.type = 'lowpass';
      this.ambient.frequency.value = this.stoppedTime ? 650 : 22000;
      this.ambient.connect(this.out);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  // browsers block autoplay until a user gesture: retry paused loops then
  resumeAll() {
    this.ensure();
    for (const l of [this.bgm, this.bgs]) if (l && l.el.paused) l.el.play().catch(() => {});
  }

  fracture(on) {
    this.stoppedTime = on;
    this.bgs?.el.duckTo(on ? 0.18 : 1);
    this.bgm?.el.duckTo(on ? 0.45 : 1);
    this.ambient?.frequency.setTargetAtTime(on ? 650 : 22000, this.ctx.currentTime, 0.025);
  }

  // ---- streamed loops ----
  makeLoop(folder, audio) {
    const path = resolveAudio(folder, audio.name);
    if (!path || /\.mid$/i.test(path)) return null;
    const el = new LoopTrack(this, gameUrl(path), /\.ogg$/i.test(path), Math.min(1, (audio.volume ?? 100) / 100 * this.master), (audio.pitch || 100) / 100);
    if (this.stoppedTime) el.duckTo(folder === 'Audio/BGS' ? 0.18 : 0.45);
    return { name: audio.name, volume: audio.volume, pitch: audio.pitch, el };
  }
  // the same file asked for again (RGSS3's bgm_play / bgs_play; mkxp's audiostream.cpp the reference): at another
  // volume it plays on at that one, at another pitch it starts over (as another file would)
  sameLoop(l, audio) {
    if (!l || l.name !== audio.name || (l.pitch || 100) !== (audio.pitch || 100)) return false;
    this.stopRamp(l);
    l.el.volume = Math.min(1, (audio.volume ?? 100) / 100 * this.master);
    l.volume = audio.volume;
    return true;
  }
  release(l) { this.stopRamp(l); l.el.pause(); l.el.src = ''; }
  // a volume ramp on a streamed loop, run by a timer (a page's animation frames stop while its window is not
  // shown - with the headset on the desktop window often is not, and a fading loop would never finish)
  ramp(el, to, seconds, done) {
    if (el._ramp) clearInterval(el._ramp);
    const from = el.volume, t0 = performance.now();
    const tick = () => {
      const k = seconds > 0 ? Math.min(1, (performance.now() - t0) / (seconds * 1000)) : 1;
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(el._ramp); el._ramp = null; done?.(); }
    };
    el._ramp = setInterval(tick, 30);
    tick();
  }
  stopRamp(l) { if (l?.el._ramp) { clearInterval(l.el._ramp); l.el._ramp = null; } }
  fadeEl(el, seconds) { if (el) this.ramp(el, 0, seconds, () => { el.pause(); el.src = ''; }); }
  // Audioフェードイン (the A1 script: a comment right after Play BGM / BGS): the loop just started comes up from
  // silence to that volume over ms - a boss's next theme played at volume 0 and faded in (그랑・기뇰's last act,
  // 목을 사냥하는 비스트, 고문구의 여왕, 플로렌스, the child's room)
  fadeIn(kind, volume, ms) {
    const l = kind === 'bgs' ? this.bgs : this.bgm;
    if (!l) return;
    l.volume = volume;
    l.el.volume = 0;
    this.ramp(l.el, Math.min(1, volume / 100 * this.master), ms / 1000);
  }
  playBgm(audio) {
    if (!audio || !audio.name) { this.stopBgm(); return; }
    if (this.sameLoop(this.bgm, audio)) return;
    if (this.bgm) this.fadeEl(this.bgm.el, 0.4);
    this.bgm = this.makeLoop('Audio/BGM', audio);
  }
  stopBgm() { if (this.bgm) { this.release(this.bgm); this.bgm = null; } }
  fadeOutBgm(sec) { if (this.bgm) { this.fadeEl(this.bgm.el, sec); this.bgm = null; } }
  saveBgm() { this.savedBgm = this.bgm ? { name: this.bgm.name, volume: this.bgm.volume, pitch: this.bgm.pitch, pos: this.bgm.el.currentTime } : null; }
  replayBgm() {
    if (!this.savedBgm) return;
    this.playBgm(this.savedBgm);
    if (this.bgm) this.bgm.el.currentTime = this.savedBgm.pos || 0;
  }
  // what is playing now (BattleManager.save_bgm_and_bgs), and putting it back where it was
  snapshot() {
    return {
      bgm: this.bgm ? { name: this.bgm.name, volume: this.bgm.volume, pitch: this.bgm.pitch, pos: this.bgm.el.currentTime } : null,
      bgs: this.bgs ? { name: this.bgs.name, volume: this.bgs.volume, pitch: this.bgs.pitch } : null,
    };
  }
  restore(s) {
    if (!s) return;
    if (!s.bgm) this.fadeOutBgm(0.6);
    else if (this.bgm?.name !== s.bgm.name) { this.playBgm(s.bgm); if (this.bgm) this.bgm.el.currentTime = s.bgm.pos || 0; }
    if (!s.bgs) this.stopBgs();
    else if (this.bgs?.name !== s.bgs.name) this.playBgs(s.bgs);
  }
  playBgs(audio) {
    if (!audio || !audio.name) { this.stopBgs(); return; }
    if (this.sameLoop(this.bgs, audio)) return;
    if (this.bgs) this.fadeEl(this.bgs.el, 0.4);
    this.bgs = this.makeLoop('Audio/BGS', audio);
  }
  stopBgs() { if (this.bgs) { this.release(this.bgs); this.bgs = null; } }
  fadeOutBgs(sec) { if (this.bgs) { this.fadeEl(this.bgs.el, sec); this.bgs = null; } }
  autoplayMap(map) {
    if (map.autoplay_bgm) this.playBgm(map.bgm);
    if (map.autoplay_bgs) this.playBgs(map.bgs);
  }

  // ---- one-shots ----
  async buffer(folder, name) {
    const path = resolveAudio(folder, name);
    if (!path || /\.mid$/i.test(path)) return null;
    if (!this.buffers.has(path)) {
      this.buffers.set(path, fetch(gameUrl(path)).then(r => r.arrayBuffer())
        .then(b => this.ensure().decodeAudioData(b)).catch(() => null));
    }
    return this.buffers.get(path);
  }
  // position: THREE.Vector3 world position for 3D sound, or an event character; ref: how far off it is still heard
  // at full volume (m) - a crowd far off is loud
  async playOneShot(folder, audio, position, ref = 1.5) {
    if (!audio || !audio.name) return;
    const ctx = this.ensure();
    const buf = await this.buffer(folder, audio.name);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (audio.pitch || 100) / 100;
    const gain = ctx.createGain();
    gain.gain.value = (audio.volume ?? 100) / 100;
    let node = gain;
    // (a place that is not a number - something not yet standing anywhere - plays as a sound with no place)
    if (position && !(Number.isFinite(position.x) && Number.isFinite(position.z) && Number.isFinite(position.y ?? 1.2))) position = null;
    if (position) {
      const p = ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = ref; p.rolloffFactor = 1.2;
      p.positionX.value = position.x; p.positionY.value = position.y ?? 1.2; p.positionZ.value = position.z;
      gain.connect(p);
      node = p;
    }
    src.connect(gain);
    node.connect(position ? this.ambient : this.out);
    src.start(0, Math.max(0, audio.from || 0));         // (from: where in the file it starts, s - a silent lead-in left out)
    if (audio.len > 0) {
      const t = ctx.currentTime + audio.len;
      gain.gain.setValueAtTime(gain.gain.value, Math.max(ctx.currentTime, t - 0.08));
      gain.gain.linearRampToValueAtTime(0.0001, t);
      src.stop(t + 0.02);
    }
    this.seVoices.push(src);
    src.onended = () => { this.seVoices = this.seVoices.filter(s => s !== src); };
  }
  playSe(audio, where, opts) {
    let pos = null;
    if (where && where.isVector3) pos = where;
    else if (where && where.isEvent) pos = { x: (where.realX + 0.5) * 1.5, y: 1.2, z: (where.realY + 0.5) * 1.5 };
    this.playOneShot('Audio/SE', audio, pos, opts?.ref);
  }
  playMe(audio) {
    if (this.bgm) {
      const el = this.bgm.el, v = el.volume;
      el.volume = v * 0.25;
      setTimeout(() => { if (this.bgm?.el === el) el.volume = v; }, 4000);
    }
    this.playOneShot('Audio/ME', audio);
  }
  stopSe() { for (const s of this.seVoices) { try { s.stop(); } catch { /* */ } } this.seVoices = []; }
  playSystemSe(i) { const se = $data.system?.sounds?.[i]; if (se) this.playOneShot('Audio/SE', se); }

  // listener follows the head
  updateListener(camera) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const e = camera.matrixWorld.elements;
    const px = e[12], py = e[13], pz = e[14];
    const fx = -e[8], fy = -e[9], fz = -e[10];
    const ux = e[4], uy = e[5], uz = e[6];
    // a broken pose for one frame must not throw out of the XR frame loop
    if (!Number.isFinite(px + py + pz + fx + fy + fz + ux + uy + uz)) return;
    if (l.positionX) {
      l.positionX.value = px; l.positionY.value = py; l.positionZ.value = pz;
      l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz;
      l.upX.value = ux; l.upY.value = uy; l.upZ.value = uz;
    } else {
      l.setPosition(px, py, pz);
      l.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }
}

// what raising the shield sounds like (menu 전투·화면 설정 → 방패 드는 소리 - none unless one is chosen): the
// game's own metal and cloth sounds, cut short
// the shield coming up: a buckle's clink (RTP Equip3, cut short)
export const SHIELD_SOUND = [{ name: 'Equip3', volume: 80, pitch: 100, len: 0.35 }];
export function seAt(name, volume = 90, pitch = 100) { return { name, volume, pitch }; }
G.seAt = seAt;
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => G.audio?.resumeAll(), { passive: true });
