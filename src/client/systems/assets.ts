import * as Phaser from 'phaser';
import { ENEMY_KINDS } from '../config';

const CHAD_SHEETS = [
  'idle', 'walk', 'run', 'jump', 'land', 'punch', 'kick', 'high-jump-kick', 'medium-kick',
  'lower-kick', 'lift', 'throw', 'flex', 'reveal', 'leg-day', 'power-punch', 'power-kick',
  'hit', 'death',
];
const ENEMY_ACTIONS = ['idle', 'walk', 'jump', 'fly', 'fall', 'stand', 'hit', 'death', 'attack'];
const ZONES = ['least-jungle', 'medium-jungle', 'deep-jungle', 'mid-mountain', 'snowy-summit'];
// Painted backgrounds stored as WebP by tools/optimize_pngs.py (keep in sync with WEBP_BACKGROUNDS there).
const WEBP_BG = new Set(['mid-mountain', 'snowy-summit']);
const PROFILES = [
  'chad-revealed', 'tentacle-alien', 'horse-knight', 'cyclops', 'dragon-man', 'dark-giga-chad',
  'hunter', 'mountain-goat', 'guardian-crow',
];
// Level 2 boss sheets (boss/level-2-boss), built by tools/prep_level2.py.
const HUNTER_SHEETS = ['idle', 'axe', 'kick', 'hit', 'death', 'jump', 'leap'];

type SheetDef = [key: string, path: string, w: number, h: number];

const SHEETS: SheetDef[] = [
  ['chad/leg-day-wave', 'chad/leg-day-wave.png', 320, 24],
  ['chad/power-punch-energy', 'chad/power-punch-energy.png', 80, 64],
  ['chad/power-kick-energy', 'chad/power-kick-energy.png', 80, 64],
  ['enemy/flame-stream', 'enemies/dragon-man/flame-stream.png', 192, 48],
  ['boss/body', 'boss/level-1-boss/dark-giga-chad.png', 288, 320],
  ['boss/aura', 'boss/level-1-boss/dark-aura.png', 288, 320],
  ['boss/hit', 'boss/level-1-boss/hit.png', 288, 320],
  ['boss/hit-aura', 'boss/level-1-boss/hit-aura.png', 288, 320],
  ['boss/death', 'boss/level-1-boss/death.png', 288, 320],
  ['boss/death-aura', 'boss/level-1-boss/death-aura.png', 288, 320],
  ['obj/banana', 'objects/banana.png', 32, 32],
  ['obj/butterfly', 'objects/butterfly.png', 32, 32],
  ['obj/cash', 'objects/cash.png', 32, 32],
  ['obj/fern', 'objects/fern.png', 32, 32],
  ['obj/lantern', 'objects/lantern.png', 32, 32],
  ['obj/rice', 'objects/rice.png', 32, 32],
  ['obj/dumbbell', 'objects/golden-dumbbell.png', 32, 32],
  ['obj/crate', 'objects/throwable-crate.png', 48, 48],
  ['obj/spring', 'objects/jungle-spring.png', 48, 48],
  ['obj/stone', 'objects/cracked-stone.png', 48, 48],
  ['obj/door', 'objects/red-door.png', 128, 192],
  ['obj/heart', 'objects/heart.png', 16, 16],
  ['obj/thorns', 'objects/thorn-spikes.png', 64, 32],
  ['obj/bushes', 'objects/bushes.png', 96, 48],
  ['obj/ice-spikes', 'objects/ice-spikes.png', 64, 32],
  ['obj/pines', 'objects/pine-trees.png', 64, 112],
  ['obj/flag', 'objects/summit-flag.png', 48, 80],
  ['obj/meat', 'objects/mountain-meat.png', 32, 32],
  ['fx/vapor', 'effects/vapor.png', 96, 96],
  ['fx/spark', 'effects/hit-spark.png', 48, 48],
  ['fx/dust', 'effects/dust-puff.png', 48, 24],
  ['fx/stun', 'effects/stun-stars.png', 56, 24],
  ['fx/shockwave', 'effects/boss-shockwave.png', 320, 40],
];

const IMAGES: [string, string][] = [
  ['enemy/stone', 'enemies/cyclops/stone.png'],
  ['obj/dialogue-box', 'objects/dialogue-box.png'],
  ['obj/log', 'objects/mossy-log.png'],
  ['obj/platform', 'objects/floating-platform.png'],
  ['obj/boulder', 'objects/boulder.png'],
  ['obj/signpost', 'objects/signpost.png'],
  ['obj/vine', 'objects/hanging-vine.png'],
  ['obj/no-mushroom', 'objects/no-mushroom-sign.png'],
  ['obj/rock-ledge', 'objects/rock-ledge.png'],
  ['obj/snow-ledge', 'objects/snow-ledge.png'],
  ['obj/snow-boulder', 'objects/snow-boulder.png'],
  ['obj/snowflake', 'objects/snowflake.png'],
];

export function preloadAll(scene: Phaser.Scene): void {
  const load = scene.load;
  load.setPath('assets/');
  for (const name of CHAD_SHEETS) {
    load.spritesheet('chad/' + name, `chad/${name}.png`, { frameWidth: 160, frameHeight: 160 });
  }
  for (const kind of ENEMY_KINDS) {
    for (const action of ENEMY_ACTIONS) {
      // Each enemy has its own folder: enemies/<kind>/<action>.png
      load.spritesheet(`enemy/${kind}-${action}`, `enemies/${kind}/${action}.png`, {
        frameWidth: 256,
        frameHeight: 192,
      });
    }
  }
  for (const [key, path, w, h] of SHEETS) {
    load.spritesheet(key, path, { frameWidth: w, frameHeight: h });
  }
  for (const [key, path] of IMAGES) load.image(key, path);
  for (const zone of ZONES) {
    load.image(`env/${zone}/bg`, `env/${zone}/background.${WEBP_BG.has(zone) ? 'webp' : 'png'}`);
    load.image(`env/${zone}/block`, `env/${zone}/block.png`);
  }
  for (const id of PROFILES) load.image('profile/' + id, `profiles/${id}.png`);
  for (const name of HUNTER_SHEETS) {
    load.spritesheet('hunter/' + name, `boss/level-2-boss/${name}.png`, { frameWidth: 400, frameHeight: 400 });
  }
}

type AnimDef = {
  key: string;
  sheet: string;
  fps: number;
  repeat?: number;
  start?: number;
  end?: number;
  frames?: number[];
};

const ANIMS: AnimDef[] = [
  { key: 'chad-idle', sheet: 'chad/idle', fps: 6, repeat: -1 },
  { key: 'chad-walk', sheet: 'chad/walk', fps: 9, repeat: -1 },
  { key: 'chad-run', sheet: 'chad/run', fps: 14, repeat: -1 },
  { key: 'chad-jump', sheet: 'chad/jump', fps: 9 },
  { key: 'chad-land', sheet: 'chad/land', fps: 16 },
  { key: 'chad-jab', sheet: 'chad/punch', fps: 18, start: 0, end: 3 },
  { key: 'chad-cross', sheet: 'chad/punch', fps: 18, start: 4, end: 7 },
  { key: 'chad-lead-kick', sheet: 'chad/kick', fps: 15, start: 0, end: 5 },
  { key: 'chad-rear-kick', sheet: 'chad/kick', fps: 15, start: 6, end: 11 },
  { key: 'chad-jump-kick', sheet: 'chad/high-jump-kick', fps: 16, start: 2, end: 9 },
  { key: 'chad-medium-kick', sheet: 'chad/medium-kick', fps: 12 },
  { key: 'chad-lift', sheet: 'chad/lift', fps: 10 },
  { key: 'chad-throw', sheet: 'chad/throw', fps: 14 },
  { key: 'chad-flex', sheet: 'chad/flex', fps: 8 },
  { key: 'chad-reveal', sheet: 'chad/reveal', fps: 10 },
  { key: 'chad-power-punch', sheet: 'chad/power-punch', fps: 9 },
  { key: 'chad-power-kick', sheet: 'chad/power-kick', fps: 9 },
  { key: 'chad-hit', sheet: 'chad/hit', fps: 15 },
  { key: 'chad-death', sheet: 'chad/death', fps: 9 },
  { key: 'chad-legday-land', sheet: 'chad/leg-day', fps: 14, start: 28, end: 39 },
  { key: 'chad-ppe', sheet: 'chad/power-punch-energy', fps: 10, repeat: -1 },
  { key: 'chad-pke', sheet: 'chad/power-kick-energy', fps: 10, repeat: -1 },
  { key: 'chad-legday-wave', sheet: 'chad/leg-day-wave', fps: 16 },
  { key: 'flame-stream', sheet: 'enemy/flame-stream', fps: 16, repeat: -1 },
  { key: 'obj-banana', sheet: 'obj/banana', fps: 8, repeat: -1 },
  { key: 'obj-cash', sheet: 'obj/cash', fps: 8, repeat: -1 },
  { key: 'obj-rice', sheet: 'obj/rice', fps: 8, repeat: -1 },
  { key: 'obj-dumbbell', sheet: 'obj/dumbbell', fps: 10, repeat: -1 },
  { key: 'obj-butterfly', sheet: 'obj/butterfly', fps: 12, repeat: -1 },
  { key: 'obj-fern', sheet: 'obj/fern', fps: 5, repeat: -1 },
  { key: 'obj-lantern', sheet: 'obj/lantern', fps: 8, repeat: -1 },
  { key: 'obj-thorns', sheet: 'obj/thorns', fps: 5, repeat: -1 },
  { key: 'obj-ice-spikes', sheet: 'obj/ice-spikes', fps: 6, repeat: -1 },
  { key: 'obj-flag', sheet: 'obj/flag', fps: 7, repeat: -1 },
  { key: 'obj-meat', sheet: 'obj/meat', fps: 6, repeat: -1 },
  { key: 'obj-crate-spin', sheet: 'obj/crate', fps: 16, repeat: -1 },
  { key: 'obj-spring', sheet: 'obj/spring', fps: 24, frames: [1, 2, 3, 4, 5, 6, 7, 0] },
  { key: 'obj-stone-break', sheet: 'obj/stone', fps: 16, start: 4, end: 7 },
  { key: 'obj-door-open', sheet: 'obj/door', fps: 10 },
  { key: 'fx-vapor', sheet: 'fx/vapor', fps: 12 },
  { key: 'fx-spark', sheet: 'fx/spark', fps: 26 },
  { key: 'fx-dust', sheet: 'fx/dust', fps: 18 },
  { key: 'fx-stun', sheet: 'fx/stun', fps: 12, repeat: -1 },
  { key: 'fx-shockwave', sheet: 'fx/shockwave', fps: 14 },
];

const ENEMY_ANIMS: [action: string, fps: number, repeat: number][] = [
  ['idle', 5, -1],
  ['walk', 8, -1],
  ['hit', 15, 0],
  ['death', 9, 0],
  ['fly', 10, 0],
  ['fall', 10, 0],
  ['stand', 9, 0],
  ['jump', 9, 0],
];

export function createAnims(scene: Phaser.Scene): void {
  const anims = scene.anims;
  const make = (def: AnimDef) => {
    if (anims.exists(def.key)) return;
    const frames = def.frames
      ? anims.generateFrameNumbers(def.sheet, { frames: def.frames })
      : anims.generateFrameNumbers(def.sheet, {
          ...(def.start !== undefined ? { start: def.start } : {}),
          ...(def.end !== undefined ? { end: def.end } : {}),
        });
    anims.create({ key: def.key, frames, frameRate: def.fps, repeat: def.repeat ?? 0 });
  };
  ANIMS.forEach(make);
  for (const kind of ENEMY_KINDS) {
    for (const [action, fps, repeat] of ENEMY_ANIMS) {
      make({ key: `${kind}-${action}`, sheet: `enemy/${kind}-${action}`, fps, repeat });
    }
  }
  makePixelTextures(scene);
}

/** Tiny runtime textures for particles. */
function makePixelTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('px')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff).fillRect(0, 0, 4, 4);
  g.generateTexture('px', 4, 4);
  g.clear();
  g.fillStyle(0xffffff, 0.25).fillCircle(8, 8, 8);
  g.fillStyle(0xffffff, 0.6).fillCircle(8, 8, 4);
  g.fillStyle(0xffffff, 1).fillRect(6, 6, 4, 4);
  g.generateTexture('glow', 16, 16);
  g.clear();
  // soft vertical light ray
  for (let i = 0; i < 64; i++) {
    g.fillStyle(0xffffff, 0.05 * Math.sin((i / 64) * Math.PI));
    g.fillRect(i, 0, 1, 256);
  }
  g.generateTexture('ray', 64, 256);
  g.destroy();
}
