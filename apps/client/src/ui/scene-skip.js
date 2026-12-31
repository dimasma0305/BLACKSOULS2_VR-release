import { G } from '../core/globals.js';
import { anchorDesktopPanel, desktopViewport } from './desktop-layout.js';
import { tr } from './i18n.js';
import { FONT } from './fonts.js';
import { gold, ivory } from './gilded.js';

// Advance presentation only. The original interpreter still executes every
// command, including common events, branches, rewards and transfers.
export class SceneSkip {
  constructor(panel) {
    this.panel = panel;
    panel.mesh.renderOrder = 3110;
  }
  reset() {
    this.active = false;
    this.map = this.owner = null;
    this.panel.mesh.visible = false;
  }
  update(ui) {
    const map = G.map, owner = map?.interpreter, input = G.input, msg = ui.msg;
    if (!owner?.running?.() || map.transferring || owner.mapId !== map.mapId ||
        G.coop?.active || G.xrAway || G.combat?.playerDead || G.movies?.busy?.() ||
        input.pageFocused === false || G.chat?.typing || ui.sceneBusy() || ui.keyboard.visible ||
        ui.prompt?.shown || ui.remote?.shown || ui.banner?.blocking ||
        msg?.choices || msg?.number || msg?.noFast || (msg && ui.dialogue?.owner !== owner)) {
      this.reset();
      return false;
    }
    let source = owner;
    while (source.child) source = source.child;
    const last = source.list?.[source.index - 1];
    const waiting = source.waitCount > 0;
    // A picture alone may be a puzzle, a persistent overlay or a parallel
    // event. Only offer skip during this execution's own timed presentation.
    const picture = waiting && owner.scenePicture && G.pictures?.pics.get(owner.scenePicture.id) === owner.scenePicture.pic;
    if ((!ui.dialogueContinuing() && !picture) ||
        ['scene', 'save', 'battle', 'transfer', 'movie'].includes(source.waitMode)) {
      this.reset();
      return false;
    }
    const same = this.owner === owner && this.execution === owner.executionId && this.map === map;
    if (!same) {
      this.reset();
      this.owner = owner;
      this.execution = owner.executionId;
      this.map = map;
    }
    const mesh = this.panel.mesh;
    mesh.visible = true;
    const parent = G.vr ? ui.root : ui.camera;
    if (mesh.parent !== parent) parent.add(mesh);
    const below = msg?.position === 0;
    if (G.vr) {
      mesh.scale.setScalar(1);
      mesh.position.set(0.46, below ? -0.26 : 0.36, 0.02);
    } else {
      const viewport = desktopViewport(input, G.three?.renderer);
      anchorDesktopPanel(this.panel, ui.camera, viewport,
        { width: Math.min(172, viewport.width * 0.44), x: 'right', y: below ? 'bottom' : 'top' });
    }
    mesh.updateWorldMatrix(true, false);
    const ray = ui.pointerRay(), hover = !!ray && !!this.panel.hit(ray);
    const click = same && hover && (G.vr ? input.xrPressed('right', 0) : input.mousePressed(0));
    const toggle = click || !G.vr && (input.keyPressed?.('ControlLeft') || input.keyPressed?.('ControlRight'));
    const cancel = this.active && input.cancel?.();
    if (toggle || cancel) {
      this.active = !cancel && !this.active;
      input.consumeActionEdges?.();
      ui.consumedConfirm = true;
    }
    this.draw(hover);
    if (!this.active) return !!(toggle || cancel);

    ui.consumedConfirm = true;
    if (msg) ui.closeMessage();
    // Keep route, fade, transfer, battle and timed gameplay waits intact.
    // Leave one frame for the original picture interpolator to reach its end.
    if (waiting && !map.anyForcedRoute()) {
      if (last?.code === 230 && [101, 105, 231, 232, 235].includes(source.current()?.code)) {
        source.waitCount = 0;
      } else if (last?.code === 232 && picture && last.parameters[0] === owner.scenePicture.id) {
        if (owner.scenePicture.pic.d > 0) owner.scenePicture.pic.d = 1;
        source.waitCount = 1;
      }
    }
    return true;
  }
  draw(hover) {
    const label = this.active ? tr('건너뛰기 중지') : tr('장면 건너뛰기');
    const key = label + hover + G.vr;
    if (key === this.painted) return;
    this.painted = key;
    const p = this.panel, ctx = p.ctx;
    p.clear();
    ctx.fillStyle = hover ? '#53432e' : 'rgba(15,13,13,0.91)';
    ctx.fillRect(1, 1, 342, 82);
    ctx.strokeStyle = hover ? ivory : gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, 338, 78);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = gold;
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText(this.active ? '■' : '▶▶', 44, 42);
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillStyle = ivory;
    ctx.fillText(label, G.vr ? 198 : 164, 43, G.vr ? 248 : 178);
    if (!G.vr) {
      ctx.font = '24px sans-serif';
      ctx.fillStyle = gold;
      ctx.fillText('Ctrl', 295, 43);
    }
    p.commit();
  }
}
