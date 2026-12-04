// Global tuning for Mega Chad Chaos. Every gameplay number lives here.

export const W = 960;
export const H = 540;
export const GROUND_Y = 468;
export const GRAVITY = 1900;

export const FONT_TITLE = '"Press Start 2P", monospace';
export const FONT_BODY = '"Pixelify Sans", "Press Start 2P", monospace';

export type EnemyKind = 'tentacle-alien' | 'horse-knight' | 'cyclops' | 'dragon-man';
export const ENEMY_KINDS: EnemyKind[] = ['tentacle-alien', 'horse-knight', 'cyclops', 'dragon-man'];

/** Chad's numbers. Damage values are percent of the target's max health. */
export const HERO = {
  walkSpeed: 230,
  sprintSpeed: 400,
  jumpVelocity: 760,
  legDayVelocity: 1050,
  holdMs: 380,
  legDayHoldMs: 300,
  invulnMs: 900,
  // Power comes back slowly; rice and bananas are the real refill.
  staminaRegen: 1.2,
  staminaRegenIdle: 2.5,
  sprintDrain: 14,
  idleFlexMs: 5200,
  damage: {
    punch: 3,
    kick: 7,
    jumpKick: 7,
    powerPunch: 10,
    powerKick: 15,
    comboPunchShot: 10,
    comboKickShot: 15,
    legDayEnemy: 50,
    legDayBoss: 25,
    crate: 20,
  },
  // Power cost per move, scaled to how strong the move is.
  cost: {
    punch: 1.5,
    kick: 3,
    jumpKick: 4,
    comboShot: 12,
    powerPunch: 25,
    powerKick: 30,
    legDay: 40,
    flex: 20,
  },
  legDayRadius: 560,
  flexStunMs: 3200,
  flexCooldownMs: 3500,
};

/**
 * Basic punches and kicks are multiplied by this on regular enemies, so weak
 * enemies fold fast while the spec numbers (3% / 7%) still hold for the boss.
 */
export type EnemyStat = {
  name: string;
  toughness: number;
  speed: number;
  attackRange: number;
  minRange: number;
  attackDamage: number;
  cooldownMs: number;
  score: number;
  bodyW: number;
  bodyH: number;
  heartY: number;
};

export const ENEMY: Record<EnemyKind, EnemyStat> = {
  'tentacle-alien': { name: 'Tentacle', toughness: 3.2, speed: 120, attackRange: 112, minRange: 50, attackDamage: 6, cooldownMs: 1900, score: 100, bodyW: 56, bodyH: 104, heartY: 150 },
  'horse-knight': { name: 'Horse Knight', toughness: 2.2, speed: 150, attackRange: 170, minRange: 70, attackDamage: 9, cooldownMs: 2300, score: 200, bodyW: 70, bodyH: 120, heartY: 160 },
  cyclops: { name: 'Cyclops', toughness: 1.6, speed: 95, attackRange: 240, minRange: 120, attackDamage: 12, cooldownMs: 2600, score: 350, bodyW: 78, bodyH: 130, heartY: 172 },
  'dragon-man': { name: 'Dragon Man', toughness: 1.25, speed: 110, attackRange: 250, minRange: 110, attackDamage: 15, cooldownMs: 3300, score: 500, bodyW: 70, bodyH: 132, heartY: 172 },
};

export const BOSS = {
  meleeScale: 0.5, // punch/kick do half their spec damage to the boss
  stompDamage: 50,
  scale: 1.4,
  walkSpeed: 70,
  stompRange: 430,
  summonEveryMs: 16000,
  maxReinforcements: 5,
};

export type SpawnGroup = { at: number; kinds: EnemyKind[]; side?: 'left' | 'right' | 'both' };

export type PhaseDef = {
  id: number;
  name: string;
  subtitle: string;
  env: 'least-jungle' | 'medium-jungle' | 'deep-jungle';
  difficulty: string;
  length: number;
  dmgScale: number;
  speedScale: number;
  cooldownScale: number;
  maxAlive: number;
  groups: SpawnGroup[];
  finalWave: EnemyKind[];
  tint: number;
  music: number;
};

const T: EnemyKind = 'tentacle-alien';
const K: EnemyKind = 'horse-knight';
const C: EnemyKind = 'cyclops';
const D: EnemyKind = 'dragon-man';

export const PHASES: PhaseDef[] = [
  {
    id: 1,
    name: 'PEACEFUL FOREST',
    subtitle: 'Medium. The locals think you are a myth.',
    env: 'least-jungle',
    difficulty: 'MEDIUM',
    length: 6400,
    dmgScale: 1,
    speedScale: 1,
    cooldownScale: 1.15,
    maxAlive: 4,
    groups: [
      { at: 1000, kinds: [T, T] },
      { at: 1900, kinds: [T, T, T], side: 'both' },
      { at: 2900, kinds: [K, T] },
      { at: 3800, kinds: [T, T, T, T], side: 'both' },
      { at: 4700, kinds: [T, T, K] },
    ],
    finalWave: [T, T, T, T, K, T],
    tint: 0xffffff,
    music: 0,
  },
  {
    id: 2,
    name: 'MEDIUM FOREST',
    subtitle: 'Hard. The knights brought shields. Cute.',
    env: 'medium-jungle',
    difficulty: 'HARD',
    length: 7200,
    dmgScale: 1.25,
    speedScale: 1.12,
    cooldownScale: 0.95,
    maxAlive: 5,
    groups: [
      { at: 900, kinds: [K, K] },
      { at: 1800, kinds: [T, T, K], side: 'both' },
      { at: 2800, kinds: [K, K, T] },
      { at: 3800, kinds: [C, T, T] },
      { at: 4700, kinds: [K, K, K], side: 'both' },
      { at: 5600, kinds: [T, T, K, K] },
    ],
    finalWave: [K, K, T, T, K, C, T],
    tint: 0xf2fff2,
    music: 1,
  },
  {
    id: 3,
    name: 'DEEP FOREST',
    subtitle: 'Very hard. Something huge skipped zero leg days.',
    env: 'deep-jungle',
    difficulty: 'VERY HARD',
    length: 8000,
    dmgScale: 1.5,
    speedScale: 1.2,
    cooldownScale: 0.8,
    maxAlive: 6,
    groups: [
      { at: 900, kinds: [T, T, K] },
      { at: 1800, kinds: [C, K], side: 'both' },
      { at: 2800, kinds: [D, T, T] },
      { at: 3800, kinds: [C, C, K] },
      { at: 4800, kinds: [D, K, K], side: 'both' },
      { at: 5800, kinds: [C, D, T, T] },
    ],
    finalWave: [T, T, K, K, C, C, D, D],
    tint: 0xdde6ff,
    music: 2,
  },
];

export const PICKUP = {
  riceHp: 50,
  riceStamina: 25,
  bananaStamina: 50,
  bananaHp: 25,
  cashScore: 50,
  dumbbellScore: 250,
};
