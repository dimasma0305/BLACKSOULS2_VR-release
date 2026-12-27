import * as THREE from 'three';
import { G } from '../core/globals.js';

// A transparent dial at a comfortable stereo distance. Keep the centre
// clear for targeting and change only the world tone underneath the HUD.
export class FractureView {
  start() {
    G.audio?.fracture?.(true);
    this.tick();
    if (!G.three?.camera || typeof document === 'undefined') return;
    if (!this.mesh) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 768;
      this.ctx = canvas.getContext('2d');
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
        map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
      }));
      this.mesh.position.z = -1.6;
      this.mesh.renderOrder = 2992;
    }
    G.three.camera.add(this.mesh);
    const camera = G.three.camera;
    this.size = G.vr ? 2.15 : 3.2 * Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect);
    this.mesh.scale.setScalar(this.size);
    this.mesh.visible = true;
    this.mesh.material.opacity = 1;
    this.key = null;
  }
  tick() {
    G.audio?.playSe?.(G.seAt('Bell3', 65, 60));
    G.input?.haptic?.('left', 0.32, 45);
  }
  draw({ seconds, duration, left }) {
    const t = Math.ceil(seconds * 10), key = t + '/' + left;
    if (!this.mesh || key === this.key) return;
    this.key = key;
    const ctx = this.ctx, tau = Math.PI * 2;
    ctx.clearRect(0, 0, 768, 768);
    ctx.save();
    ctx.translate(384, 384);
    ctx.strokeStyle = '#bdeaff';
    ctx.shadowColor = '#061324';
    ctx.shadowBlur = 5;
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = i / 60 < seconds / duration ? 0.82 : 0.17;
      ctx.lineWidth = i % 5 ? 1.5 : 4;
      ctx.beginPath();
      ctx.moveTo(0, -340);
      ctx.lineTo(0, i % 5 ? -332 : -316);
      ctx.stroke();
      if (i % 5 === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, 348 + i % 7, -tau / 4 + 0.02, -tau / 4 + tau / 12 - 0.03);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(5, -374); ctx.lineTo(-5, -347); ctx.lineTo(4, -331); ctx.lineTo(-8, -306 + i % 19);
        ctx.stroke();
      }
      ctx.rotate(tau / 60);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#edfaff';
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'center';
    ctx.fillText((t / 10).toFixed(1) + 's   ×' + left, 0, -266);
    ctx.restore();
    this.mesh.material.map.needsUpdate = true;
  }
  end(resolve) {
    G.audio?.fracture?.(false);
    if (this.mesh) this.mesh.visible = resolve;
    if (!resolve) return;
    G.audio?.playSe?.(G.seAt('Blow8', 90, 65));
    G.input?.haptic?.('right', 0.7, 85);
    G.screen?.startFlash?.({ red: 181, green: 224, blue: 255, alpha: 55 }, 9);
    G.scenery?.gust?.(G.player.headWorld(new THREE.Vector3()), 6);
  }
  fade(dt) {
    if (!this.mesh?.visible) return;
    const alpha = this.mesh.material.opacity = Math.max(0, this.mesh.material.opacity - dt * 4);
    this.mesh.scale.setScalar(this.size * (2 - alpha));
    if (!alpha) this.mesh.visible = false;
  }
}
