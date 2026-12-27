// Shared runtime context (the $game_* globals of RPG Maker).
export const G = {
  state: null,     // GameState: switches, variables, party, actors
  map: null,       // GameMap: current map, events, interpreter
  player: null,    // Player (first-person)
  ui: null,        // UI (message, choices, HUD)
  audio: null,     // AudioManager
  screen: null,    // ScreenFx (tone, fade, flash)
  movies: null,    // Original event-movie playback (PC and VR)
  combat: null,    // CombatSystem
  sandbox: null,   // Sandbox: a place apart from the story to play with magic in
  input: null,     // Input
  three: null,     // { renderer, scene, camera, rig }
  settings: {
    minimap: true,
    snapTurn: true, snapAngle: 30, smoothTurnSpeed: 120, moveSpeed: 3.2, runMultiplier: 1.7,
    vignette: true, difficulty: 1.0, showDamage: true, eyeHeight: 1.6, handedness: 'right',
    spectator: true,       // show the headset view on the PC monitor for people watching
    spectatorLevel: false, // keep the spectator horizon level (ignore head roll)
    spectatorSmooth: 0,    // 0 off, 1 light, 2 medium, 3 strong
    spectatorFov: 80,
    swingLevel: 2,           // how hard a VR swing must be to hit: 0 light, 1 normal, 2 strong, 3 very strong
    weaponWeight: 2,         // VR blade follow-through: 0 off, 1 light, 2 normal, 3 heavy
    fxBrightness: 0.5,       // flashes, glows and animation sprites (0.25 .. 1)
    skillAnims: 'all',       // RPG Maker animation sprites: 'all' | 'skills' (not plain attacks) | 'off'
    battleBgm: 'boss',       // battle music: 'boss' (only fights with their own BGM) | 'all' (every fight, like the original)
    scenery: true,           // the richer scenery: grass, a moving sky, sunlight and shadows, water, land past the map's edge (world/scenery.js)
    solidArt: true,          // remote players, trees and objects have bodies made of their drawings (entities/solid-bodies.js)
    spellArt: true,          // each skill's own lights and circle of signs (combat/spellart.js)
    breakWalls: true,       // strong blows, spells and explosions break holes through walls (combat/breach.js)
    swimming: true,          // deep water can be swum in; out of it one climbs only where one could walk to (world/swim.js)
    groundMagic: true,      // elemental magic acts on the ground - fire, ice, water, lightning (combat/ground-magic.js)
    greatSpells: true,       // the game's own spells in their great forms: a black hole, a storm, a healing garden (combat/great-spells.js)
    breakables: true,        // trees fall and burn; crates, chairs, pots and other small things of the map break (combat/breakables.js)
    hitFlash: true,          // being hit: the edges of the view flush red
    hitShake: true,          // being hit: the view is knocked a little (it can make some people sick in a headset)
    // (No settings that change how the game plays - the user, 2026-12-11. Gone, each fixed at one value and whatever a
    // settings file still says of it ignored: difficulty, held-item size, stageSets; swingLevel (the '강하게' swing),
    // weaponWeight (as it is), crosshair (shown), enemyThroughWalls (through), respawn (the original's: by the enemy's own event),
    // breakRule (the original's), hitKnockback (knocked away), restrainStates (no state holds the player))
    // (bladefx.js: on unless turned off) bladeTrail: the afterimage a cutting blade leaves; wallSparks: sparks where it meets a wall or the ground
    // wallSound: 0 - no sound at the sprays of sparks off a wall (anything else: bladefx.js WALL_SOUND is heard at every one);
    // wallVolume: how loud, of that sound's own volume (0.2 .. 1; not set: 0.4)
    // (the original's screen effects - atmosphere.js: on unless turned off) fxFog: the maps' fog pictures (not the 'darkness'
    // ones: those shade the original's screen rim only) and the drifting mist; fxWeather: rain, storm, snow; fxNoise: the film noise and the flash of noise.
    // noiseView: 'follow' - a headset's view goes on following the head while the flash of noise holds the game still
    // (not set: the picture stands still with it, as the original's screen)
  },
  frame: 0,          // logic frame counter (60 Hz)
  time: 0,           // seconds since start
  vr: false,         // in an immersive XR session
  scripts: {},       // data extracted from the game's RGSS scripts
  log: (...a) => console.log('[game]', ...a),
};

// Both browser and server settings can still contain the retired Chaos switch.
export function applySettings(saved) {
  Object.assign(G.settings, saved);
  delete G.settings.chaos;
}

// the magic that changes the world (settings breakWalls, groundMagic, greatSpells, breakables): on by its setting - in the
// sandbox (game/sandbox.js), always
export const magicOn = key => G.settings[key] === true || !!G.sandbox?.active;

// Scene names that a script call may ask for; handled by the VR menu layer
export const SCENE_REQUESTS = [];
