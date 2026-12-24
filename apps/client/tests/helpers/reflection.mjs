import * as THREE from 'three';

// A reflected spell flies back before it strikes. These rules are about what it
// does when it gets there, so take it to its caster at once - through the real
// projectile and the real landing. (Its flight has tests of its own.)
export function reflectionsLandAtOnce(combat) {
  combat.root ||= new THREE.Group(); combat.projectiles ||= [];
  const send = combat.reflectOntoEnemy;
  combat.reflectOntoEnemy = function (enemy, skill, options) {
    send.call(this, enemy, skill, options);
    for (const shot of this.projectiles.filter(p => p.owner === 'mirror' && !p.hit)) {
      shot.hit = true; shot.life = 0;
      this.reflectLands(shot.enemy, shot.enemy, shot.skill);
    }
    this.projectiles = this.projectiles.filter(p => p.life > 0);
  };
  return combat;
}
