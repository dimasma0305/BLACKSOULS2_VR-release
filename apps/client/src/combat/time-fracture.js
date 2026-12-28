// A single local combat window. Spend the bank up front, so waiting until
// the last instant or ending early can never buy the same seconds twice.
import { G } from '../core/globals.js';
import { FractureView } from '../ui/fracture-view.js';

export const MAX_CHARGES = 4;
export class TimeFracture {
  constructor(combat, view = new FractureView()) {
    this.combat = combat;
    this.view = view;
    this.active = false;
    this.queue = [];
  }
  get supported() { return !G.coop?.active && !G.coop?.phantom && !G.terrain?.set; }
  status() { return this.left ? { count: this.left, icon: this.icon } : null; }
  start() {
    const c = this.combat;
    if (this.active || !this.supported || c.bonusPaused() || c.paused() || c.cheat?.still || c.cheat?.act
        || c.gripAdjust || c.restrained || c.manualConfusionBlocked() || c.menuSkillChain?.released || !c.bonusStatus()) return false;
    const bank = c.bonusManager();
    this.icon = bank.icons[0];
    this.left = bank.icons.splice(0, MAX_CHARGES).length;
    this.epoch = bank.epoch;
    this.duration = this.seconds = 2 * this.left;
    this.startedAt = G.time;
    c.dodgeStep = null;
    this.active = true;
    this.view.start();
    this.view.draw(this);
    return true;
  }
  spend() {
    if (!this.active || !this.left) return false;
    this.left--;
    return true;
  }
  defer(run) {
    if (!this.active) return false;
    this.queue.push(run);
    return true;
  }
  finish(resolve = true) {
    if (!this.active) return;
    this.active = false;
    this.left = this.seconds = 0;
    this.combat.menuSkillChain = null;
    this.view.end(resolve);
    const queue = this.queue;
    this.queue = [];
    if (!resolve) return;
    const c = this.combat, context = c.bonusContext(), gen = c.gen;
    for (const run of queue) {
      if (c.gen !== gen || G.map !== context.map || G.state !== context.state || c.bonusInvalid(context)) break;
      run();
    }
  }
  update(dt, paused) {
    const c = this.combat;
    if (this.active && (!this.supported || this.epoch !== c.bonusManager().epoch || !c.bonusFighting())) {
      this.finish(false);
      return;
    }
    // A scripted event started by a player interaction needs the map clock.
    if (this.active && G.map.interpreter?.running?.() && G.map.interpreter.waitMode !== 'battle') {
      this.finish();
      return;
    }
    if (paused) return;
    const pressed = G.input?.fracturePressed?.();
    if (!this.active) {
      this.view.fade(dt);
      if (pressed && !this.start()) G.audio?.playSystemSe?.(3);
      return;
    }
    const before = Math.ceil(this.seconds);
    this.seconds -= dt;
    if (pressed || this.seconds <= 1e-8) { this.finish(); return; }
    if (Math.ceil(this.seconds) < before) this.view.tick();
    this.view.draw(this);
  }
}
