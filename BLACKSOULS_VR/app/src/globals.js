// Shared runtime context (the $game_* globals of RPG Maker).
export const G = {
  state: null,     // GameState: switches, variables, party, actors
  map: null,       // GameMap: current map, events, interpreter
  player: null,    // Player (first-person)
  ui: null,        // UI (message, choices, HUD)
  audio: null,     // AudioManager
  screen: null,    // ScreenFx (tone, fade, flash)
  combat: null,    // CombatSystem
  input: null,     // Input
  three: null,     // { renderer, scene, camera, rig }
  settings: {
    snapTurn: true, snapAngle: 30, smoothTurnSpeed: 120,     // (moving: the original's own speed - player.js originalSpeed)
    vignette: true, difficulty: 1.0, showDamage: true, eyeHeight: 1.6, handedness: 'right',
    spectator: true,       // show the headset view on the PC monitor for people watching
    spectatorLevel: false, // keep the spectator horizon level (ignore head roll)
    spectatorSmooth: 0,    // 0 off, 1 light, 2 medium, 3 strong
    spectatorFov: 80,
    swingLevel: 2,           // how hard a VR swing must be to hit: 0 light, 1 normal, 2 strong, 3 very strong
    fxBrightness: 0.5,       // flashes, glows and animation sprites (0.25 .. 1)
    skillAnims: 'all',       // RPG Maker animation sprites: 'all' | 'skills' (not plain attacks) | 'off'
    enemyThroughWalls: true, // chasing enemies pass through walls and props instead of getting stuck
    respawn: 'map',          // defeated field enemies: 'map' (back after leaving the map) | 'slow' | 'original' (10 s)
    battleBgm: 'boss',       // battle music: 'boss' (only fights with their own BGM) | 'all' (every fight, like the original)
    breakRule: 'original',   // Break: 'original' (the enemy's rate; most open up only while charging / guarding) | 'easy'
    hitFlash: true,          // being hit: the edges of the view flush red
    hitShake: true,          // being hit: the view is knocked a little (it can make some people sick in a headset)
    // crosshair: false - (PC) no cross in the middle of the view while a weapon that shoots is held - a gun, a bow, 메리의 지팡이 (combat/gear.js updateCrosshair)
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

// Scene names that a script call may ask for; handled by the VR menu layer
export const SCENE_REQUESTS = [];
