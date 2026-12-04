import * as Phaser from 'phaser';
import {
  BOSS, ENEMY, GRAVITY, GROUND_Y, H, HERO, PHASES, PICKUP, W,
  type EnemyKind, type PhaseDef,
} from '../config';
import { Hero } from '../entities/Hero';
import { Enemy } from '../entities/Enemy';
import { Boss } from '../entities/Boss';
import { Controls } from '../systems/controls';
import { Fx } from '../systems/fx';
import { sfx } from '../systems/sfx';
import { createRoastPicker, type RoastEvent } from '../systems/roasts';
import {
  BOSS_DEFEAT, BOSS_INTRO, BOSS_STOMP_HIT, BOSS_STOMP_MISS, BOSS_SUMMON_LINES, BOSS_TAUNTS,
  CHAD_HURT, CHAD_LOW_HP, PHASE_CLEAR, PHASE_INTRO, type ScriptLine, type Speaker,
} from '../data/script';
import { markReached } from './Title';
import {
  ALL_OF_ONE_MULT, CHEAT_HINTS, CHEAT_OFF_LINES, CHEAT_ON_LINES, type CheatId, type CheatState,
} from '../systems/cheats';

export type PlayData = {
  phase: number;
  score: number;
  kills: number;
  cash: number;
  elapsedMs: number;
};

type Mode = 'play' | 'wave' | 'cleared' | 'boss-enter' | 'boss-intro' | 'boss' | 'boss-dead' | 'victory' | 'dead' | 'transition';
type PickupKind = 'rice' | 'banana' | 'cash' | 'dumbbell';
type Pickup = { sprite: Phaser.GameObjects.Sprite; kind: PickupKind };
type Projectile = {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  pct: number;
  pierce: boolean;
  launch: boolean;
  heavy: boolean;
  life: number;
  hits: Set<unknown>;
  trail: Phaser.GameObjects.Particles.ParticleEmitter;
};
type Thrown = { sprite: Phaser.GameObjects.Sprite; vx: number; vy: number; hits: Set<unknown> };
type Breakable = { sprite: Phaser.Physics.Arcade.Sprite; hp: number };
type StompWave = { x: number; r: number; hit: boolean; lastDust: number };

const T = 'tentacle-alien' as const;
const K = 'horse-knight' as const;
const C = 'cyclops' as const;
const D = 'dragon-man' as const;

export class PlayScene extends Phaser.Scene {
  phaseIndex = 0;
  phaseDef: PhaseDef = PHASES[0]!;
  hero!: Hero;
  boss: Boss | null = null;
  enemies: Enemy[] = [];
  controls!: Controls;
  fx!: Fx;
  mode: Mode = 'play';
  score = 0;
  kills = 0;
  cash = 0;
  elapsedMs = 0;
  combo = 0;
  comboUntil = 0;
  arenaLeft = 0;
  arenaRight = 0;
  bossHp = 100;
  doorOpen = false;

  enemyGroup!: Phaser.Physics.Arcade.Group;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private oneWay!: Phaser.Physics.Arcade.StaticGroup;
  private bg!: Phaser.GameObjects.TileSprite;
  private crates: Phaser.GameObjects.Sprite[] = [];
  private thrown: Thrown[] = [];
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private thorns: Phaser.GameObjects.Sprite[] = [];
  private springs: Phaser.GameObjects.Sprite[] = [];
  private breakables: Breakable[] = [];
  private door!: Phaser.GameObjects.Sprite;
  private doorGlow!: Phaser.GameObjects.Image;
  private spawnQueue: { kind: EnemyKind; side: 'left' | 'right' | 'sky'; reinforcement?: boolean }[] = [];
  private nextSpawnAt = 0;
  private groupIndex = 0;
  private stompWave: StompWave | null = null;
  private taunted = new Set<number>();
  private pickRoast = createRoastPicker(9000);
  private startData!: PlayData;
  private lowHpWarned = false;
  private gagSaid = false;
  private camOffset = 0;
  private cheatAura!: Phaser.GameObjects.Image;

  constructor() {
    super('Play');
  }

  init(data: Partial<PlayData>): void {
    this.phaseIndex = Phaser.Math.Clamp(data.phase ?? 0, 0, PHASES.length - 1);
    this.phaseDef = PHASES[this.phaseIndex]!;
    this.score = data.score ?? 0;
    this.kills = data.kills ?? 0;
    this.cash = data.cash ?? 0;
    this.elapsedMs = data.elapsedMs ?? 0;
    this.startData = { phase: this.phaseIndex, score: this.score, kills: this.kills, cash: this.cash, elapsedMs: this.elapsedMs };
    this.enemies = [];
    this.crates = [];
    this.thrown = [];
    this.projectiles = [];
    this.pickups = [];
    this.thorns = [];
    this.springs = [];
    this.breakables = [];
    this.spawnQueue = [];
    this.groupIndex = 0;
    this.boss = null;
    this.stompWave = null;
    this.taunted = new Set();
    this.mode = 'play';
    this.doorOpen = false;
    this.combo = 0;
    this.lowHpWarned = false;
    this.gagSaid = false;
    this.bossHp = 100;
  }

  create(): void {
    const L = this.phaseDef.length;
    this.arenaLeft = L - 1160;
    this.arenaRight = L;
    this.physics.world.gravity.y = GRAVITY;
    this.physics.world.setBounds(0, -800, L, H + 800);
    this.physics.world.setBoundsCollision(true, true, false, false);
    this.cameras.main.setBounds(0, 0, L, H);
    this.cameras.main.setRoundPixels(true);
    this.fx = new Fx(this);
    this.controls = new Controls(this);
    markReached(this.phaseIndex);

    this.solids = this.physics.add.staticGroup();
    this.oneWay = this.physics.add.staticGroup();
    this.enemyGroup = this.physics.add.group();

    this.buildBackdrop();
    this.buildGround();
    this.buildProps();

    this.hero = new Hero(this, 140);
    this.hero.invincible = this.cheats.mightchad;
    this.cheatAura = this.add.image(0, 0, 'glow').setScale(10, 14).setTint(0xffd34a)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(19).setVisible(this.cheats.mightchad);
    this.hero.sprite.setCollideWorldBounds(true);
    this.physics.add.collider(this.hero.sprite, this.solids);
    this.physics.add.collider(this.hero.sprite, this.oneWay);
    this.physics.add.collider(this.enemyGroup, this.solids);

    const cam = this.cameras.main;
    cam.startFollow(this.hero.sprite, true, 0.12, 0.12);
    cam.fadeIn(500, 0, 0, 0);

    this.scene.stop('Hud');
    this.scene.launch('Hud');
    this.scene.bringToTop('Hud');

    sfx.playMusic(this.phaseDef.music);
    this.time.delayedCall(700, () => {
      this.events.emit('banner', `PHASE ${this.phaseDef.id}`, this.phaseDef.name, this.phaseDef.subtitle);
    });
    this.time.delayedCall(2600, () => this.say('chad', PHASE_INTRO[this.phaseIndex] ?? ''));
  }

  // ================================================================ build

  private buildBackdrop(): void {
    const env = this.phaseDef.env;
    this.bg = this.add.tileSprite(0, 0, 480, 240, `env/${env}/bg`).setOrigin(0).setScale(2).setScrollFactor(0).setDepth(-20);
    const rng = new Phaser.Math.RandomDataGenerator([`bg${this.phaseIndex}`]);
    const L = this.phaseDef.length;

    // Distant bush silhouettes (parallax 0.5).
    const far = this.phaseIndex === 2 ? 0x16302a : this.phaseIndex === 1 ? 0x2f5d48 : 0x4f8c66;
    for (let x = -100; x < L * 0.5 + W; x += rng.between(110, 190)) {
      this.add.image(x, GROUND_Y + 8, 'obj/bushes', rng.between(0, 2)).setOrigin(0.5, 1)
        .setScale(rng.realInRange(2, 3)).setScrollFactor(0.5).setTint(far).setDepth(-12);
    }
    // Mid bushes (parallax 0.75).
    const mid = this.phaseIndex === 2 ? 0x24473a : this.phaseIndex === 1 ? 0x3f7a55 : 0x6aa874;
    for (let x = -100; x < L * 0.75 + W; x += rng.between(160, 260)) {
      this.add.image(x, GROUND_Y + 6, 'obj/bushes', rng.between(0, 2)).setOrigin(0.5, 1)
        .setScale(rng.realInRange(1.6, 2.2)).setScrollFactor(0.75).setTint(mid).setDepth(-11);
    }

    if (env === 'medium-jungle' || env === 'deep-jungle') {
      // Light shafts.
      const rays = env === 'medium-jungle' ? 9 : 5;
      for (let i = 0; i < rays; i++) {
        const ray = this.add.image(rng.between(0, L * 0.6), -20, 'ray').setOrigin(0.5, 0)
          .setScale(rng.realInRange(1.5, 3), 2.2).setRotation(0.25).setScrollFactor(0.6)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(-10).setAlpha(env === 'deep-jungle' ? 0.5 : 0.9);
        this.tweens.add({ targets: ray, alpha: ray.alpha * 0.4, yoyo: true, repeat: -1, duration: rng.between(1800, 3200) });
      }
      // Hanging vines.
      for (let x = 80; x < L; x += rng.between(160, 340)) {
        const v = this.add.image(x, -10, 'obj/vine').setOrigin(0.5, 0).setScale(2, rng.realInRange(1.2, 2.2)).setDepth(-5);
        if (env === 'deep-jungle') v.setTint(0x9fc4b0);
        this.tweens.add({ targets: v, angle: { from: -2, to: 2 }, yoyo: true, repeat: -1, duration: rng.between(2000, 3400), ease: 'Sine.inOut' });
      }
      // Fireflies.
      this.add.particles(0, 0, 'glow', {
        x: { min: 0, max: W },
        y: { min: 120, max: GROUND_Y - 20 },
        lifespan: 4000,
        speedX: { min: -12, max: 12 },
        speedY: { min: -18, max: 6 },
        scale: { start: 0.5, end: 0.1 },
        alpha: { start: 0, end: 1, ease: 'Sine.inOut' },
        tint: env === 'deep-jungle' ? 0x9dffb0 : 0xfff3a0,
        frequency: env === 'deep-jungle' ? 140 : 320,
        blendMode: 'ADD',
      }).setScrollFactor(0).setDepth(-4);
    }
    if (env !== 'deep-jungle') {
      // Butterflies drifting about.
      for (let i = 0; i < (env === 'least-jungle' ? 14 : 6); i++) {
        const bx = rng.between(300, L - 200);
        const by = rng.between(200, 380);
        const b = this.add.sprite(bx, by, 'obj/butterfly').setScale(1.5).setDepth(-3).play('obj-butterfly');
        b.anims.setProgress(rng.frac());
        this.tweens.add({ targets: b, x: bx + rng.between(-120, 120), y: by + rng.between(-60, 60), yoyo: true, repeat: -1, duration: rng.between(3000, 6000), ease: 'Sine.inOut' });
      }
    }
    if (env === 'deep-jungle') {
      // Fog bands.
      for (let i = 0; i < 4; i++) {
        const fog = this.add.ellipse(rng.between(0, W), rng.between(330, 450), rng.between(500, 800), 70, 0xcfe8ff, 0.07)
          .setScrollFactor(0.3).setDepth(-6);
        this.tweens.add({ targets: fog, x: fog.x + 220, yoyo: true, repeat: -1, duration: rng.between(7000, 11000), ease: 'Sine.inOut' });
      }
    }
  }

  private buildGround(): void {
    const L = this.phaseDef.length;
    const env = this.phaseDef.env;
    this.add.tileSprite(0, GROUND_Y, L / 2, 36, `env/${env}/block`).setOrigin(0).setScale(2).setDepth(4);
    const ground = this.solids.create(L / 2, GROUND_Y + 36, 'px') as Phaser.Physics.Arcade.Sprite;
    ground.setDisplaySize(L, 72).setVisible(false).refreshBody();
  }

  private buildProps(): void {
    const L = this.phaseDef.length;
    const env = this.phaseDef.env;
    const rng = new Phaser.Math.RandomDataGenerator([`props${this.phaseIndex}`]);

    // Ferns along the ground (some behind, some in front).
    for (let x = 30; x < L; x += rng.between(70, 170)) {
      const front = rng.frac() < 0.25;
      const f = this.add.sprite(x, GROUND_Y + (front ? 20 : 4), 'obj/fern').setOrigin(0.5, 1)
        .setScale(front ? 2.4 : 2).setDepth(front ? 30 : 5).play('obj-fern');
      f.anims.setProgress(rng.frac());
      if (env === 'deep-jungle') f.setTint(0xa9c9b5);
    }
    // Lanterns in the deep forest.
    if (env === 'deep-jungle' || env === 'medium-jungle') {
      for (let x = 400; x < L; x += rng.between(500, 800)) {
        const post = this.add.rectangle(x, GROUND_Y, 6, 70, 0x3a2a1c).setOrigin(0.5, 1).setDepth(5);
        const lan = this.add.sprite(x, GROUND_Y - 70, 'obj/lantern').setOrigin(0.5, 0.5).setScale(2).setDepth(6).play('obj-lantern');
        const glow = this.add.image(x, GROUND_Y - 70, 'glow').setScale(9).setTint(0xffc56b).setAlpha(0.35)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(5);
        this.tweens.add({ targets: glow, alpha: 0.2, yoyo: true, repeat: -1, duration: 900 + rng.between(0, 500) });
        void post;
        void lan;
      }
    }
    // Start sign + phase 1 gag.
    this.add.image(260, GROUND_Y + 4, 'obj/signpost').setOrigin(0.5, 1).setScale(2).setDepth(5);
    if (this.phaseIndex === 0) {
      this.add.image(640, GROUND_Y + 4, 'obj/no-mushroom').setOrigin(0.5, 1).setScale(2).setDepth(5);
    }

    // Level features in 420px chunks between the start and the arena.
    const features = ['thorns', 'boulder', 'log', 'platform', 'stone', 'crate', 'pickups'] as const;
    let last = '';
    for (let x = 900; x < this.arenaLeft - 300; x += rng.between(360, 520)) {
      let feat: (typeof features)[number] = rng.pick([...features]);
      if (feat === last) feat = 'pickups';
      last = feat;
      switch (feat) {
        case 'thorns':
          this.addThorns(x);
          this.addCashArc(x, GROUND_Y - 150, 5);
          break;
        case 'boulder':
          this.addBoulder(x);
          break;
        case 'log': {
          this.addLog(x, GROUND_Y - 96);
          this.addPickup(x - 40, GROUND_Y - 150, 'cash');
          this.addPickup(x + 40, GROUND_Y - 150, 'cash');
          break;
        }
        case 'platform': {
          this.addSpring(x - 150);
          this.addPlatform(x + 20, GROUND_Y - 230);
          this.addPickup(x + 20, GROUND_Y - 290, rng.frac() < 0.5 ? 'dumbbell' : 'rice');
          break;
        }
        case 'stone':
          this.addStone(x, rng.pick<PickupKind>(['rice', 'banana', 'cash']));
          break;
        case 'crate':
          this.addCrate(x);
          this.addCrate(x + 80);
          break;
        case 'pickups':
          this.addPickup(x, GROUND_Y - 40, rng.frac() < 0.5 ? 'banana' : 'cash');
          this.addPickup(x + 60, GROUND_Y - 40, 'cash');
          break;
      }
    }
    // Arena goodies: crates + healing so the final wave is winnable.
    this.addCrate(this.arenaLeft + 160);
    this.addCrate(this.arenaLeft + 900);
    this.addPickup(this.arenaLeft + 520, GROUND_Y - 40, 'rice');
    this.addPickup(this.arenaLeft + 600, GROUND_Y - 40, 'banana');

    // Exit door.
    this.doorGlow = this.add.image(L - 200, GROUND_Y - 110, 'glow').setScale(16).setTint(0xff5a3c)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(5);
    this.door = this.add.sprite(L - 200, GROUND_Y + 2, 'obj/door', 0).setOrigin(0.5, 1).setScale(1.3).setDepth(6);
    if (this.phaseIndex === PHASES.length - 1) this.door.setVisible(false);
  }

  private addThorns(x: number): void {
    const t = this.add.sprite(x, GROUND_Y + 4, 'obj/thorns').setOrigin(0.5, 1).setScale(2).setDepth(7).play('obj-thorns');
    this.thorns.push(t);
  }

  private addBoulder(x: number): void {
    this.add.image(x, GROUND_Y + 4, 'obj/boulder').setOrigin(0.5, 1).setScale(2).setDepth(7);
    this.addBlock(this.solids, x, GROUND_Y - 30, 76, 60);
  }

  private addLog(x: number, y: number): void {
    this.add.image(x, y, 'obj/log').setScale(1.5).setDepth(7);
    this.addBlock(this.oneWay, x, y - 8, 180, 14, true);
    // supports
    this.add.rectangle(x - 70, y + 18, 10, GROUND_Y - y - 18, 0x4a2e1a).setOrigin(0.5, 0).setDepth(6);
    this.add.rectangle(x + 70, y + 18, 10, GROUND_Y - y - 18, 0x4a2e1a).setOrigin(0.5, 0).setDepth(6);
  }

  private addPlatform(x: number, y: number): void {
    this.add.image(x, y, 'obj/platform').setScale(2).setDepth(7);
    this.addBlock(this.oneWay, x, y - 12, 184, 16, true);
  }

  /** Invisible static collider centred at (x, y). One-way blocks only stop you from above. */
  private addBlock(group: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, w: number, h: number, oneWay = false): void {
    const block = group.create(x, y, 'px') as Phaser.Physics.Arcade.Sprite;
    block.setDisplaySize(w, h).setVisible(false).refreshBody();
    if (oneWay) {
      const body = block.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
    }
  }

  private addSpring(x: number): void {
    const s = this.add.sprite(x, GROUND_Y + 4, 'obj/spring', 0).setOrigin(0.5, 1).setScale(1.6).setDepth(8);
    this.springs.push(s);
  }

  private addStone(x: number, drop: PickupKind): void {
    const s = this.solids.create(x, GROUND_Y, 'obj/stone', 0) as Phaser.Physics.Arcade.Sprite;
    s.setOrigin(0.5, 1).setScale(1.6).setDepth(7).refreshBody();
    s.setData('drop', drop);
    this.breakables.push({ sprite: s, hp: 3 });
  }

  private addCrate(x: number): void {
    const c = this.add.sprite(x, GROUND_Y + 2, 'obj/crate', 0).setOrigin(0.5, 1).setScale(1.5).setDepth(8);
    this.crates.push(c);
  }

  private addPickup(x: number, y: number, kind: PickupKind): Pickup {
    const key = kind === 'dumbbell' ? 'obj/dumbbell' : `obj/${kind}`;
    const s = this.add.sprite(x, y, key).setScale(kind === 'dumbbell' ? 2 : 1.8).setDepth(9).play(`obj-${kind}`);
    this.tweens.add({ targets: s, y: y - 8, yoyo: true, repeat: -1, duration: 700 + Math.random() * 300, ease: 'Sine.inOut' });
    const p = { sprite: s, kind };
    this.pickups.push(p);
    return p;
  }

  private addCashArc(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      this.addPickup(x - 90 + t * 180, y - Math.sin(t * Math.PI) * 50, 'cash');
    }
  }

  // ================================================================ loop

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    const now = this.time.now;
    this.controls.update();
    if (this.mode !== 'victory' && this.mode !== 'dead' && this.mode !== 'transition') this.elapsedMs += dt;

    this.hero.update(this.controls, now, dt);
    for (const e of [...this.enemies]) e.update(now, dt);
    this.boss?.update(now, dt);

    this.updateProjectiles(dt);
    this.updateThrown(dt);
    this.updatePickups();
    this.updateHazards(now);
    this.updateStompWave(dt);
    this.updateSpawns(now);
    this.updateMode();
    if (this.cheatAura.visible) {
      this.cheatAura.setPosition(this.hero.x, this.hero.y - 70).setAlpha(0.35 + Math.sin(now / 150) * 0.15);
    }

    // Camera look-ahead and parallax.
    const cam = this.cameras.main;
    this.camOffset = Phaser.Math.Linear(this.camOffset, -this.hero.facing * 90, 0.03);
    cam.setFollowOffset(this.camOffset, 0);
    this.bg.tilePositionX = cam.scrollX * 0.06;

    if (this.combo > 0 && now > this.comboUntil) this.combo = 0;
    if (!this.lowHpWarned && this.hero.hp > 0 && this.hero.hp < 30) {
      this.lowHpWarned = true;
      this.say('chad', Math.random() < 0.35 ? CHEAT_HINTS[0]! : CHAD_LOW_HP);
    }
    if (this.hero.hp >= 50) this.lowHpWarned = false;
    if (!this.gagSaid && this.phaseIndex === 0 && this.hero.x > 560) {
      this.gagSaid = true;
      this.say('chad', 'No mushrooms? Good. I grow from rice and spite.');
    }
    if (this.hero.state === 'normal' && Math.abs(this.hero.body.velocity.x) > 330 && Math.random() < 0.01) this.roast('chase');
  }

  inView(x: number, margin: number): boolean {
    const v = this.cameras.main.worldView;
    return x > v.x - margin && x < v.right + margin;
  }

  // ============================================================ spawning

  private updateSpawns(now: number): void {
    const hero = this.hero;
    if (this.mode === 'play') {
      const group = this.phaseDef.groups[this.groupIndex];
      if (group && hero.x > group.at - 260) {
        this.groupIndex++;
        group.kinds.forEach((kind, i) => {
          let side: 'left' | 'right' = 'right';
          if (group.side === 'both') side = i % 2 ? 'left' : 'right';
          if (group.side === 'left') side = 'left';
          this.spawnQueue.push({ kind, side });
        });
        if (group.kinds.length > 1 && new Set(group.kinds).size === 1) {
          this.events.emit('toast', `TROOP: ${group.kinds.length}x ${ENEMY[group.kinds[0]!].name.toUpperCase()}`);
        }
      }
      if (hero.x > this.arenaLeft + 280) this.startFinalWave();
    }
    if (this.spawnQueue.length && now > this.nextSpawnAt) {
      const alive = this.enemies.filter((e) => e.alive).length;
      if (alive < this.phaseDef.maxAlive) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.kind, next.side, next.reinforcement ?? false);
        this.nextSpawnAt = now + (this.mode === 'play' ? 350 : 650);
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, side: 'left' | 'right' | 'sky', reinforcement: boolean): Enemy {
    const cam = this.cameras.main.worldView;
    const L = this.phaseDef.length;
    let x: number;
    let y = GROUND_Y;
    if (side === 'sky' || this.mode === 'wave' || this.mode === 'boss') {
      const lo = Math.max(this.arenaLeft + 80, cam.x + 60);
      const hi = Math.min(this.arenaRight - 80, cam.right - 60);
      do {
        x = Phaser.Math.Between(lo, hi);
      } while (Math.abs(x - this.hero.x) < 180 && hi - lo > 400);
      y = -120;
    } else {
      x = side === 'right' ? cam.right + 90 : cam.x - 90;
      x = Phaser.Math.Clamp(x, 60, L - 60);
    }
    const facing: 1 | -1 = this.hero.x > x ? 1 : -1;
    const e = new Enemy(this, kind, x, y, facing);
    e.reinforcement = reinforcement;
    if (y < 0) {
      this.fx.vapor(x, GROUND_Y, 1.1);
      e.sprite.play(`${kind}-jump`);
    }
    this.enemies.push(e);
    return e;
  }

  removeEnemy(e: Enemy): void {
    this.enemies = this.enemies.filter((o) => o !== e);
  }

  private startFinalWave(): void {
    this.mode = 'wave';
    this.cameras.main.setBounds(this.arenaLeft, 0, this.arenaRight - this.arenaLeft, H);
    this.physics.world.setBounds(this.arenaLeft, -800, this.arenaRight - this.arenaLeft, H + 800);
    this.events.emit('banner', 'FINAL WAVE', 'The whole forest is mad at you', '');
    sfx.charge();
    for (const kind of this.phaseDef.finalWave) this.spawnQueue.push({ kind, side: 'sky' });
  }

  private updateMode(): void {
    const aliveCount = this.enemies.filter((e) => e.alive).length;
    if (this.mode === 'wave' && this.spawnQueue.length === 0 && aliveCount === 0) {
      if (this.phaseIndex < PHASES.length - 1) this.openDoor();
      else this.startBoss();
    }
    if (this.mode === 'cleared' && Math.abs(this.hero.x - this.door.x) < 46 && this.hero.grounded && this.hero.alive) {
      this.nextPhase();
    }
  }

  private openDoor(): void {
    this.mode = 'cleared';
    this.doorOpen = true;
    this.door.play('obj-door-open');
    this.tweens.add({ targets: this.doorGlow, alpha: 0.55, duration: 600 });
    sfx.door();
    sfx.fanfare();
    this.events.emit('banner', 'AREA CLEARED', 'Walk into the red door', '');
    this.time.delayedCall(1200, () => this.say('chad', PHASE_CLEAR[this.phaseIndex] ?? ''));
    this.addScore(1000 * this.phaseDef.id, this.door.x, GROUND_Y - 220, 'CLEAR BONUS');
  }

  private nextPhase(): void {
    this.mode = 'transition';
    this.hero.enterCutscene();
    this.hero.sprite.play('chad-walk');
    this.tweens.add({ targets: this.hero.sprite, alpha: 0, scale: 0.8, duration: 600 });
    this.cameras.main.fadeOut(800, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.restart({
        phase: this.phaseIndex + 1,
        score: this.score,
        kills: this.kills,
        cash: this.cash,
        elapsedMs: this.elapsedMs,
      } satisfies PlayData);
    });
  }

  // ================================================================ boss

  private startBoss(): void {
    this.mode = 'boss-enter';
    sfx.stopMusic();
    this.events.emit('banner', 'WARNING', 'Something HUGE approaches', '');
    this.boss = new Boss(this, this.arenaRight + 260);
    this.time.delayedCall(1200, () => this.boss?.enter(this.arenaRight - 300));
  }

  onBossArrived(): void {
    this.mode = 'boss-intro';
    this.hero.enterCutscene();
    this.hero.facing = 1;
    this.hero.sprite.setFlipX(false);
    this.events.emit('bossbar', true);
    this.runScript(BOSS_INTRO, true, (line, i) => {
      if (line.who === 'chad' && i === BOSS_INTRO.length - 1) this.hero.reveal();
    }, () => {
      this.mode = 'boss';
      this.hero.exitCutscene();
      this.boss?.startFight(this.time.now);
      sfx.playMusic(3);
      this.events.emit('banner', 'BOSS FIGHT', 'DARK GIGA CHAD', 'Jump over his stomp waves!');
    });
  }

  bossSummon(): void {
    if (this.mode !== 'boss' || !this.boss?.alive) return;
    const alive = this.enemies.filter((e) => e.alive && e.reinforcement).length;
    const room = BOSS.maxReinforcements - alive;
    if (room <= 0) return;
    this.say('boss', Phaser.Utils.Array.GetRandom(BOSS_SUMMON_LINES));
    const squad: EnemyKind[] = Phaser.Utils.Array.Shuffle([T, K, C, D, T]).slice(0, Math.min(room, 4));
    for (const kind of squad) this.spawnQueue.push({ kind, side: 'sky', reinforcement: true });
    this.cameras.main.flash(250, 120, 40, 180);
  }

  bossStompImpact(x: number): void {
    sfx.stomp();
    this.cameras.main.shake(520, 0.03);
    const wave = this.add.sprite(x, GROUND_Y + 6, 'fx/shockwave', 0).setOrigin(0.5, 1).setScale(2.4, 2).setDepth(19);
    wave.play('fx-shockwave');
    wave.once('animationcomplete', () => wave.destroy());
    this.fx.dust(x - 80, GROUND_Y, 2.2);
    this.fx.dust(x + 80, GROUND_Y, 2.2);
    this.fx.debris(x, GROUND_Y - 10, 0x6b4d8a, 22);
    this.stompWave = { x, r: 40, hit: false, lastDust: 0 };
  }

  private updateStompWave(dt: number): void {
    const w = this.stompWave;
    if (!w) return;
    const prev = w.r;
    w.r += 720 * (dt / 1000);
    if (w.r - w.lastDust > 70) {
      w.lastDust = w.r;
      for (const side of [-1, 1]) {
        const px = w.x + side * w.r;
        this.fx.dust(px, GROUND_Y, 1.3);
        const ring = this.add.ellipse(px, GROUND_Y, 40, 12, 0xa35ee0, 0.8).setDepth(19);
        this.tweens.add({ targets: ring, scaleX: 2, alpha: 0, duration: 300, onComplete: () => ring.destroy() });
      }
    }
    const hero = this.hero;
    const d = Math.abs(hero.x - w.x);
    if (!w.hit && d >= prev && d <= w.r + 20) {
      w.hit = true;
      if (hero.grounded && hero.alive) {
        hero.takeHit(BOSS.stompDamage * (this.phaseDef.dmgScale / 1.5), w.x, true);
        if (hero.alive) this.say('chad', Phaser.Utils.Array.GetRandom(BOSS_STOMP_HIT));
      } else if (hero.alive && Math.random() < 0.6) {
        this.say('chad', Phaser.Utils.Array.GetRandom(BOSS_STOMP_MISS));
        this.addScore(150, hero.x, hero.y - 180, 'DODGE');
      }
    }
    if (w.r > BOSS.stompRange + 260) this.stompWave = null;
  }

  onBossDamaged(before: number, after: number): void {
    this.bossHp = after;
    for (const taunt of BOSS_TAUNTS) {
      if (before > taunt.at && after <= taunt.at && !this.taunted.has(taunt.at)) {
        this.taunted.add(taunt.at);
        this.runScript(taunt.lines, false);
        if (taunt.at === 50 || taunt.at === 25) this.time.delayedCall(1500, () => this.bossSummon());
      }
    }
  }

  onBossKilled(): void {
    this.bossHp = 0;
    this.mode = 'boss-dead';
    sfx.stopMusic();
    this.hero.invulnUntil = this.time.now + 600000;
    this.cameras.main.shake(900, 0.02);
    this.cameras.main.flash(400, 255, 255, 255);
    this.spawnQueue = [];
    for (const e of [...this.enemies]) if (e.alive) e.takeDamage(1000, { dir: e.x < this.hero.x ? -1 : 1 });
    this.addScore(10000, this.boss?.x ?? this.hero.x, GROUND_Y - 380, 'BOSS DOWN');
  }

  onBossDeathAnimDone(): void {
    const boss = this.boss;
    if (!boss) return;
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 160, () => this.fx.vapor(boss.x + Phaser.Math.Between(-90, 90), GROUND_Y, 2.4));
    }
    this.tweens.add({ targets: boss.container, alpha: 0, duration: 900, delay: 300 });
    this.time.delayedCall(1400, () => {
      this.hero.enterCutscene();
      sfx.fanfare();
      this.runScript(BOSS_DEFEAT, true, (line) => {
        if (line.who === 'chad') this.hero.sprite.play('chad-flex');
      }, () => this.finish(true));
    });
  }

  // =========================================================== combat API

  heroStrike(rect: Phaser.Geom.Rectangle, basePct: number, opts: { melee: boolean; launch: boolean; dir: number }): number {
    const pct = basePct * this.dmgMult;
    let hits = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, e.hurtbox())) {
        if (e.takeDamage(pct, opts)) hits++;
      }
    }
    if (this.boss && this.boss.vulnerable && Phaser.Geom.Intersects.RectangleToRectangle(rect, this.boss.hurtbox())) {
      if (this.boss.takeDamage(pct, { melee: opts.melee, heavy: opts.launch })) {
        hits++;
        this.fx.spark(rect.centerX, rect.centerY, 1.4);
      }
    }
    for (const b of [...this.breakables]) {
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, b.sprite.getBounds())) {
        this.damageBreakable(b, 1);
        hits++;
      }
    }
    if (hits) this.bumpCombo(hits);
    return hits;
  }

  private bumpCombo(n: number): void {
    this.combo += n;
    this.comboUntil = this.time.now + 2200;
    this.events.emit('combo', this.combo);
  }

  private damageBreakable(b: Breakable, amount: number): void {
    b.hp -= amount;
    this.fx.spark(b.sprite.x, b.sprite.y - 36, 0.8);
    sfx.crack();
    if (b.hp > 0) {
      b.sprite.setFrame(Math.min(3, 3 - b.hp + 1));
      this.tweens.add({ targets: b.sprite, x: b.sprite.x + 3, yoyo: true, repeat: 2, duration: 30 });
      return;
    }
    this.breakables = this.breakables.filter((o) => o !== b);
    const { x, y } = b.sprite;
    const drop = b.sprite.getData('drop') as PickupKind | undefined;
    (b.sprite.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    b.sprite.play('obj-stone-break');
    b.sprite.once('animationcomplete', () => b.sprite.destroy());
    this.fx.debris(x, y - 30, 0x7c8a7a, 14);
    this.fx.dust(x, y, 1.6);
    if (drop) {
      const p = this.addPickup(x, y - 40, drop);
      this.tweens.add({ targets: p.sprite, y: y - 90, duration: 300, ease: 'Quad.out' });
    }
    this.addScore(50, x, y - 80);
  }

  spawnEnergy(kind: 'punch-combo' | 'kick-combo' | 'power-punch' | 'power-kick', x: number, y: number, dir: number): void {
    const isKick = kind === 'kick-combo' || kind === 'power-kick';
    const power = kind === 'power-punch' || kind === 'power-kick';
    const s = this.add.sprite(x, y, isKick ? 'chad/power-kick-energy' : 'chad/power-punch-energy')
      .setFlipX(dir < 0).setScale(power ? 1.6 : 1.25).setDepth(25).play(isKick ? 'chad-pke' : 'chad-ppe');
    const trail = this.add.particles(0, 0, 'glow', {
      follow: s,
      speed: { min: 10, max: 40 },
      scale: { start: power ? 1.4 : 1, end: 0 },
      alpha: { start: 0.8, end: 0 },
      lifespan: 350,
      frequency: 25,
      tint: isKick ? 0x6ee7ff : 0xffd34a,
      blendMode: 'ADD',
    }).setDepth(24);
    const pct = {
      'punch-combo': HERO.damage.comboPunchShot,
      'kick-combo': HERO.damage.comboKickShot,
      'power-punch': HERO.damage.powerPunch,
      'power-kick': HERO.damage.powerKick,
    }[kind] * this.dmgMult;
    this.projectiles.push({ sprite: s, vx: dir * (power ? 620 : 560), pct, pierce: isKick, launch: isKick, heavy: power, life: 1.5, hits: new Set(), trail });
    sfx.shot();
    if (power) this.cameras.main.shake(120, 0.006);
  }

  private updateProjectiles(dt: number): void {
    const sec = dt / 1000;
    for (const p of [...this.projectiles]) {
      const prevX = p.sprite.x;
      p.sprite.x += p.vx * sec;
      p.life -= sec;
      const sweep = new Phaser.Geom.Rectangle(Math.min(prevX, p.sprite.x) - 30, p.sprite.y - 26, Math.abs(p.sprite.x - prevX) + 60, 52);
      let consumed = false;
      for (const e of this.enemies) {
        if (!e.alive || p.hits.has(e)) continue;
        if (Phaser.Geom.Intersects.RectangleToRectangle(sweep, e.hurtbox())) {
          p.hits.add(e);
          e.takeDamage(p.pct, { launch: p.launch, dir: Math.sign(p.vx) });
          this.bumpCombo(1);
          if (!p.pierce) {
            consumed = true;
            break;
          }
        }
      }
      const boss = this.boss;
      if (!consumed && boss && boss.vulnerable && !p.hits.has(boss) && Phaser.Geom.Intersects.RectangleToRectangle(sweep, boss.hurtbox())) {
        p.hits.add(boss);
        boss.takeDamage(p.pct, { heavy: p.heavy });
        this.fx.spark(p.sprite.x, p.sprite.y, 2);
        this.bumpCombo(1);
        consumed = true;
      }
      for (const b of [...this.breakables]) {
        if (!consumed && Phaser.Geom.Intersects.RectangleToRectangle(sweep, b.sprite.getBounds())) {
          this.damageBreakable(b, 3);
          consumed = !p.pierce;
        }
      }
      if (consumed || p.life <= 0) {
        this.fx.spark(p.sprite.x, p.sprite.y, 1.5);
        p.trail.stop();
        this.time.delayedCall(400, () => p.trail.destroy());
        p.sprite.destroy();
        this.projectiles = this.projectiles.filter((o) => o !== p);
      }
    }
  }

  flexStun(x: number): void {
    const ring = this.add.ellipse(x, this.hero.y - 70, 60, 60).setStrokeStyle(6, 0xffd34a).setDepth(26);
    this.tweens.add({ targets: ring, scale: 9, alpha: 0, duration: 600, onComplete: () => ring.destroy() });
    const targets = Phaser.Utils.Array.Shuffle(this.enemies.filter((e) => e.alive && this.inView(e.x, 0)));
    const count = Math.min(targets.length, Phaser.Math.Between(2, 4));
    for (let i = 0; i < count; i++) targets[i]?.stun(HERO.flexStunMs);
    if (count) this.fx.floatText(x, this.hero.y - 190, `STUNNED x${count}`, '#ffd34a', 16);
    this.roast('power', true);
  }

  legDayImpact(x: number, y: number): void {
    sfx.quake();
    this.cameras.main.shake(480, 0.028);
    const wave = this.add.sprite(x, y + 4, 'chad/leg-day-wave', 0).setOrigin(0.5, 1).setScale(2.6, 2.2).setDepth(19);
    wave.play('chad-legday-wave');
    wave.once('animationcomplete', () => wave.destroy());
    for (let i = -3; i <= 3; i++) this.fx.dust(x + i * 70, y, 1.6);
    this.fx.debris(x, y - 10, 0x8a6a42, 24);
    let hits = 0;
    for (const e of this.enemies) {
      if (!e.alive || Math.abs(e.x - x) > HERO.legDayRadius) continue;
      e.takeDamage(HERO.damage.legDayEnemy * this.dmgMult, { launch: true, dir: e.x < x ? -1 : 1 });
      hits++;
    }
    if (this.boss?.vulnerable && Math.abs(this.boss.x - x) < HERO.legDayRadius + 200) {
      this.boss.takeDamage(HERO.damage.legDayBoss * this.dmgMult, { heavy: true });
      hits++;
    }
    for (const b of [...this.breakables]) if (Math.abs(b.sprite.x - x) < HERO.legDayRadius * 0.7) this.damageBreakable(b, 3);
    if (hits) {
      this.bumpCombo(hits);
      this.fx.floatText(x, y - 220, 'LEG DAY!', '#ff8a3d', 22);
    }
  }

  // ---------------------------------------------------------------- crates

  findCrateNear(x: number, y: number): Phaser.GameObjects.Sprite | null {
    let best: Phaser.GameObjects.Sprite | null = null;
    let bestD = 80;
    for (const c of this.crates) {
      const d = Math.abs(c.x - x);
      if (d < bestD && Math.abs(c.y - y) < 40) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  liftCrate(crate: Phaser.GameObjects.Sprite): void {
    this.crates = this.crates.filter((c) => c !== crate);
    crate.setOrigin(0.5, 0.5).setDepth(22);
  }

  dropCrate(crate: Phaser.GameObjects.Sprite): void {
    crate.setOrigin(0.5, 1).setPosition(crate.x, GROUND_Y + 2).setDepth(8).setFrame(0);
    this.crates.push(crate);
  }

  throwCrate(crate: Phaser.GameObjects.Sprite, x: number, y: number, dir: number): void {
    crate.setPosition(x, y).play('obj-crate-spin');
    this.thrown.push({ sprite: crate, vx: dir * 600, vy: -360, hits: new Set() });
    sfx.whoosh();
  }

  private updateThrown(dt: number): void {
    const sec = dt / 1000;
    for (const t of [...this.thrown]) {
      t.vy += 1500 * sec;
      t.sprite.x += t.vx * sec;
      t.sprite.y += t.vy * sec;
      const box = new Phaser.Geom.Rectangle(t.sprite.x - 34, t.sprite.y - 34, 68, 68);
      let smash = false;
      for (const e of this.enemies) {
        if (!e.alive || t.hits.has(e)) continue;
        if (Phaser.Geom.Intersects.RectangleToRectangle(box, e.hurtbox())) {
          t.hits.add(e);
          e.takeDamage(HERO.damage.crate * this.dmgMult, { launch: true, dir: Math.sign(t.vx) });
          this.bumpCombo(1);
          smash = true;
        }
      }
      if (this.boss?.vulnerable && Phaser.Geom.Intersects.RectangleToRectangle(box, this.boss.hurtbox())) {
        this.boss.takeDamage(HERO.damage.crate * 0.5 * this.dmgMult, { heavy: true });
        smash = true;
      }
      if (smash || t.sprite.y >= GROUND_Y - 30) {
        this.fx.debris(t.sprite.x, t.sprite.y, 0xa8692f, 16);
        this.fx.dust(t.sprite.x, Math.min(GROUND_Y, t.sprite.y + 30), 1.3);
        sfx.crack();
        t.sprite.destroy();
        this.thrown = this.thrown.filter((o) => o !== t);
      }
    }
  }

  // --------------------------------------------------------------- pickups

  private updatePickups(): void {
    const hb = this.hero.hurtbox();
    for (const p of [...this.pickups]) {
      const s = p.sprite;
      if (!Phaser.Geom.Rectangle.Contains(Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(hb), 16, 10), s.x, s.y)) continue;
      this.pickups = this.pickups.filter((o) => o !== p);
      this.tweens.killTweensOf(s);
      this.tweens.add({ targets: s, y: s.y - 40, alpha: 0, scale: s.scale * 1.6, duration: 300, onComplete: () => s.destroy() });
      switch (p.kind) {
        case 'rice':
          this.hero.heal(PICKUP.riceHp, PICKUP.riceStamina);
          this.fx.floatText(s.x, s.y - 20, `+${PICKUP.riceHp}% HP`, '#7dff8a');
          sfx.pickup();
          break;
        case 'banana':
          this.hero.heal(PICKUP.bananaHp, PICKUP.bananaStamina);
          this.fx.floatText(s.x, s.y - 20, `+${PICKUP.bananaStamina}% POWER`, '#ffe14d');
          sfx.pickup();
          break;
        case 'cash':
          this.cash++;
          this.addScore(PICKUP.cashScore, s.x, s.y - 20);
          sfx.coin();
          break;
        case 'dumbbell':
          this.addScore(PICKUP.dumbbellScore, s.x, s.y - 20, 'GOLDEN REP');
          this.hero.heal(10, 30);
          sfx.fanfare();
          break;
      }
    }
  }

  private updateHazards(now: number): void {
    const hero = this.hero;
    if (!hero.alive) return;
    const hb = hero.hurtbox();
    for (const t of this.thorns) {
      const r = new Phaser.Geom.Rectangle(t.x - 56, t.y - 40, 112, 40);
      if (Phaser.Geom.Intersects.RectangleToRectangle(r, hb) && now > hero.invulnUntil) {
        if (hero.takeHit(8 * this.phaseDef.dmgScale, t.x)) hero.body.setVelocityY(-520);
      }
    }
    for (const s of this.springs) {
      if (hero.body.velocity.y > 50 && Math.abs(hero.x - s.x) < 34 && hero.y > s.y - 46 && hero.y < s.y + 6) {
        hero.body.setVelocityY(-1100);
        s.play('obj-spring');
        sfx.bounce();
        this.fx.dust(s.x, s.y, 1);
      }
    }
  }

  // ------------------------------------------------------------- scoring

  addScore(points: number, x: number, y: number, label?: string): void {
    const mult = 1 + Math.min(this.combo, 20) * 0.05;
    const total = Math.round(points * mult);
    this.score += total;
    this.fx.floatText(x, y, label ? `${label} +${total}` : `+${total}`, '#ffe14d', label ? 14 : 12);
  }

  onEnemyKilled(e: Enemy): void {
    this.kills++;
    this.addScore(e.stat.score, e.x, e.y - e.stat.heartY - 30);
    const r = Math.random();
    if (!e.reinforcement || r < 0.3) {
      if (r < 0.28) this.addPickup(e.x, GROUND_Y - 30, 'cash');
      else if (r < 0.36) this.addPickup(e.x, GROUND_Y - 30, 'banana');
      else if (r < 0.41) this.addPickup(e.x, GROUND_Y - 30, 'rice');
    }
    if (Math.random() < 0.25) this.roast('victory');
  }

  onHeroHurt(_pct: number): void {
    this.combo = 0;
    if (Math.random() < 0.25) {
      const line = this.pickRoast('hit', this.time.now);
      this.say('chad', line ?? Phaser.Utils.Array.GetRandom(CHAD_HURT));
    }
  }

  onHeroDeathAnimDone(): void {
    if (this.mode === 'dead') return;
    this.mode = 'dead';
    this.fx.vapor(this.hero.x, this.hero.y, 1.6);
    this.tweens.add({ targets: this.hero.sprite, alpha: 0, duration: 600 });
    sfx.stopMusic();
    sfx.gameOver();
    this.time.delayedCall(1800, () => this.finish(false));
  }

  private finish(won: boolean): void {
    if (this.mode === 'transition') return;
    this.mode = 'transition';
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.stop('Hud');
      this.scene.start('End', {
        won,
        score: this.score,
        kills: this.kills,
        cash: this.cash,
        phase: this.phaseIndex,
        elapsedMs: this.elapsedMs,
        retry: this.startData,
        cheated: this.cheats.used,
      });
    });
  }

  // -------------------------------------------------------------- dialogue

  roast(event: RoastEvent, force = false): void {
    const chance = event === 'punch' || event === 'kick' ? 0.2 : event === 'jump' ? 0.25 : 1;
    if (!force && Math.random() > chance) return;
    if (this.mode === 'boss-intro' || this.mode === 'boss-dead') return;
    // Now and then Chad "accidentally" leaks a cheat code.
    if (event === 'idle' && Math.random() < 0.25) {
      this.say('chad', Phaser.Utils.Array.GetRandom(CHEAT_HINTS));
      return;
    }
    const line = this.pickRoast(event, this.time.now, false);
    if (line) this.say('chad', line);
  }

  // ---------------------------------------------------------------- cheats

  get cheats(): CheatState {
    const c = this.registry.get('cheats') as CheatState | undefined;
    if (c) return c;
    const fresh: CheatState = { mightchad: false, allofone: false, used: false };
    this.registry.set('cheats', fresh);
    return fresh;
  }

  get dmgMult(): number {
    return this.cheats.allofone ? ALL_OF_ONE_MULT : 1;
  }

  /** Typing a code toggles it. Chad roasts you either way. */
  toggleCheat(code: CheatId): void {
    const c = this.cheats;
    c[code] = !c[code];
    if (c[code]) c.used = true;
    this.hero.invincible = c.mightchad;
    this.cheatAura.setVisible(c.mightchad);
    if (c.mightchad) this.hero.invulnUntil = 0;
    sfx.flex();
    this.cameras.main.flash(250, 255, 211, 74);
    this.events.emit('toast', `CHEAT ${code.toUpperCase()} ${c[code] ? 'ON' : 'OFF'}`);
    // runScript replaces queued chatter, so the roast always shows.
    const text = c[code] ? Phaser.Utils.Array.GetRandom(CHEAT_ON_LINES[code]) : CHEAT_OFF_LINES[code];
    this.runScript([{ who: 'chad', text }], false);
  }

  say(who: Speaker, text: string): void {
    if (text) this.events.emit('say', who, text);
  }

  runScript(lines: ScriptLine[], blocking: boolean, onLine?: (line: ScriptLine, i: number) => void, onDone?: () => void): void {
    this.events.emit('script', lines, blocking, onLine, onDone);
  }
}
