import * as Phaser from 'phaser';
import { GROUND_Y, HUNTER } from '../config';
import { sfx } from '../systems/sfx';
import type { PlayScene } from '../scenes/Play';

// Level 2 boss. He has no walk cycle, so he moves by hopping and by his
// jump-strike leap, which slams down a shockwave Chad has to jump over.
// Sheets come from tools/prep_level2.py: one cell size, feet 4 px above the bottom.
export const HUNTER_CELL = { w: 400, h: 400 };
const FEET = (HUNTER_CELL.h - 4) / HUNTER_CELL.h;

type State = 'offstage' | 'enter' | 'intro' | 'idle' | 'hop' | 'axe' | 'kick' | 'leap' | 'roar' | 'hit' | 'dying' | 'dead';

// Seconds per frame for each sheet.
const SPF = { idle: 0.15, axe: 0.12, kick: 0.09, hit: 0.08, death: 0.14, jump: 0.1, leap: 0.12 } as const;
type Sheet = keyof typeof SPF;
const FRAMES: Record<Sheet, number> = { idle: 4, axe: 6, kick: 6, hit: 4, death: 6, jump: 6, leap: 8 };

// Leap timeline (seconds): crouch, airborne arc, slam, recover.
const LEAP_UP = 0.36;
const LEAP_LAND = 1.08;
const LEAP_END = 1.7;

export class Hunter {
  hp = 100;
  state: State = 'offstage';
  readonly container: Phaser.GameObjects.Container;
  private play: PlayScene;
  private img: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Ellipse;
  private clock = 0;
  private facing: 1 | -1 = -1;
  private flashUntil = 0;
  private nextActionAt = 0;
  private nextSummonAt = 0;
  private struck = false;
  private fromX = 0;
  private toX = 0;
  private yOff = 0;

  constructor(play: PlayScene, x: number) {
    this.play = play;
    this.shadow = play.add.ellipse(x, GROUND_Y + 4, 200, 26, 0x000000, 0.35).setDepth(9);
    this.img = play.add.image(0, 0, 'hunter/idle', 0).setOrigin(0.5, FEET);
    this.container = play.add.container(x, GROUND_Y + 6, [this.img]);
    this.container.setScale(HUNTER.scale).setDepth(12);
  }

  get x(): number { return this.container.x; }
  get alive(): boolean { return this.state !== 'dying' && this.state !== 'dead'; }
  get vulnerable(): boolean { return this.alive && this.state !== 'offstage' && this.state !== 'enter' && this.state !== 'intro'; }
  get enraged(): boolean { return this.hp <= 50; }

  hurtbox(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x - 70, GROUND_Y - 290 + this.yOff, 140, 290);
  }

  /** Leaps in from off-screen and lands at targetX. */
  enter(targetX: number): void {
    this.state = 'enter';
    this.clock = 0;
    this.fromX = this.x;
    this.toX = targetX;
  }

  startFight(now: number): void {
    this.state = 'idle';
    this.clock = 0;
    this.nextActionAt = now + 800;
    this.nextSummonAt = now + 6000;
  }

  private go(state: State): void {
    this.state = state;
    this.clock = 0;
    this.struck = false;
  }

  update(now: number, dt: number): void {
    const sec = dt / 1000;
    this.clock += sec;
    if (this.state === 'offstage' || this.state === 'dead') return;
    const hero = this.play.hero;
    if (this.flashUntil && now > this.flashUntil) {
      this.flashUntil = 0;
      this.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
    const speed = this.enraged ? 1.25 : 1;

    switch (this.state) {
      case 'enter':
        this.arc(this.clock / 1.1, 300);
        if (this.clock >= 1.1) {
          this.land(false);
          this.state = 'intro';
          this.play.onBossArrived();
        }
        break;
      case 'intro':
        break;
      case 'idle':
        this.face(hero.x);
        if (now > this.nextActionAt && hero.alive) this.choose(now);
        break;
      case 'hop': {
        const t = this.clock / 0.7;
        this.arc(t, 80);
        if (t >= 1) {
          this.land(false);
          this.rest(now, 250);
        }
        break;
      }
      case 'axe':
        // Frame 3 is the downswing.
        if (!this.struck && this.clock >= SPF.axe * 3 / speed) {
          this.struck = true;
          this.strike(40, 240, 270, HUNTER.axeDamage, true);
          this.play.cameras.main.shake(160, 0.01);
          this.play.fx.dust(this.x + this.facing * 170, GROUND_Y, 1.4);
        }
        if (this.clock >= SPF.axe * FRAMES.axe / speed) this.rest(now, 700);
        break;
      case 'kick':
        if (!this.struck && this.clock >= SPF.kick * 3 / speed) {
          this.struck = true;
          this.strike(30, 200, 210, HUNTER.kickDamage, true);
        }
        if (this.clock >= SPF.kick * FRAMES.kick / speed) this.rest(now, 500);
        break;
      case 'leap': {
        if (this.clock >= LEAP_UP && this.clock < LEAP_LAND) this.arc((this.clock - LEAP_UP) / (LEAP_LAND - LEAP_UP), 280);
        if (!this.struck && this.clock >= LEAP_LAND) {
          this.struck = true;
          this.land(true);
        }
        if (this.clock >= LEAP_END) this.rest(now, 800);
        break;
      }
      case 'roar':
        if (this.clock >= 1.1) this.rest(now, 300);
        break;
      case 'hit':
        if (this.clock >= SPF.hit * FRAMES.hit) this.rest(now, 300);
        break;
      case 'dying':
        if (this.clock >= SPF.death * FRAMES.death + 1.2) {
          this.state = 'dead';
          this.play.onBossDeathAnimDone();
        }
        break;
    }
    this.render(speed);
    this.shadow.setPosition(this.x, GROUND_Y + 4).setScale(1 + this.yOff / 600);
  }

  private choose(now: number): void {
    const hero = this.play.hero;
    const d = Math.abs(hero.x - this.x);
    if (now > this.nextSummonAt) {
      this.nextSummonAt = now + HUNTER.summonEveryMs;
      this.go('roar');
      this.play.cameras.main.shake(500, 0.01);
      this.play.bossSummon();
      return;
    }
    const r = Math.random();
    if (d < 200) {
      this.go(r < 0.5 ? 'kick' : 'axe');
    } else if (d < 290) {
      this.go('axe');
    } else if (d > 520 || r < (this.enraged ? 0.6 : 0.4)) {
      this.startLeap(hero.x);
    } else {
      this.go('hop');
      this.fromX = this.x;
      this.toX = this.clampX(this.x + Math.sign(hero.x - this.x) * HUNTER.hopSpeed);
    }
  }

  private startLeap(targetX: number): void {
    this.go('leap');
    this.fromX = this.x;
    this.toX = this.clampX(targetX);
    this.face(targetX);
    this.play.fx.warning(this.toX);
    sfx.whoosh();
  }

  private rest(now: number, ms: number): void {
    this.yOff = 0;
    this.go('idle');
    this.nextActionAt = now + ms * (this.enraged ? 0.6 : 1) + Math.random() * 400;
  }

  private clampX(x: number): number {
    return Phaser.Math.Clamp(x, this.play.arenaLeft + 140, this.play.arenaRight - 140);
  }

  /** Move along a jump arc from fromX to toX; t runs 0..1. */
  private arc(t: number, height: number): void {
    const k = Phaser.Math.Clamp(t, 0, 1);
    this.container.x = Phaser.Math.Linear(this.fromX, this.toX, k);
    this.yOff = -Math.sin(k * Math.PI) * height;
    this.container.y = GROUND_Y + 6 + this.yOff;
  }

  private land(shockwave: boolean): void {
    this.yOff = 0;
    this.container.x = this.toX;
    this.container.y = GROUND_Y + 6;
    if (shockwave) {
      this.play.bossStompImpact(this.x, HUNTER.leapDamage, 0x9fd8ff);
    } else {
      this.play.cameras.main.shake(260, 0.012);
      sfx.stomp();
      this.play.fx.dust(this.x - 60, GROUND_Y, 1.6);
      this.play.fx.dust(this.x + 60, GROUND_Y, 1.6);
    }
  }

  /** Melee hit in front of him: from `near` to `far` px, `h` px tall. */
  private strike(near: number, far: number, h: number, dmg: number, heavy: boolean): void {
    const x0 = this.facing > 0 ? this.x + near : this.x - far;
    const rect = new Phaser.Geom.Rectangle(x0, GROUND_Y - h, far - near, h);
    const hero = this.play.hero;
    if (Phaser.Geom.Intersects.RectangleToRectangle(rect, hero.hurtbox())) {
      hero.takeHit(dmg * (this.play.phaseDef.dmgScale / 1.7), this.x, heavy);
    }
    sfx.whoosh();
  }

  private face(x: number): void {
    const dx = x - this.x;
    if (Math.abs(dx) < 40) return;
    this.facing = dx < 0 ? -1 : 1;
    // Sheets face left (prep_level2.py mirrors the drafts); flip to face right.
    this.img.setFlipX(this.facing > 0);
  }

  private frame(sheet: Sheet, speed = 1, loop = false): void {
    const n = Math.floor((this.clock * speed) / SPF[sheet]);
    this.img.setTexture(`hunter/${sheet}`, loop ? n % FRAMES[sheet] : Math.min(n, FRAMES[sheet] - 1));
  }

  private render(speed: number): void {
    switch (this.state) {
      case 'enter':
      case 'hop':
        this.frame('jump', 6 * SPF.jump / (this.state === 'enter' ? 1.1 : 0.7));
        break;
      case 'axe':
        this.frame('axe', speed);
        break;
      case 'kick':
        this.frame('kick', speed);
        break;
      case 'leap': {
        // Crouch 0-1, rise/air 2-4, slam 5-6, stand 7.
        const t = this.clock;
        const f = t < LEAP_UP ? (t < LEAP_UP / 2 ? 0 : 1)
          : t < LEAP_LAND ? 2 + Math.min(2, Math.floor(((t - LEAP_UP) / (LEAP_LAND - LEAP_UP)) * 3))
          : t < LEAP_END - 0.25 ? (t < LEAP_LAND + 0.2 ? 5 : 6) : 7;
        this.img.setTexture('hunter/leap', f);
        break;
      }
      case 'hit':
        this.frame('hit');
        break;
      case 'dying':
      case 'dead':
        this.frame('death');
        break;
      case 'roar':
        // Roar: the hit sheet's head-back frame, shaking.
        this.img.setTexture('hunter/hit', 1);
        this.img.x = Math.sin(this.clock * 60) * 3;
        return;
      default:
        this.frame('idle', 1, true);
    }
    this.img.x = 0;
  }

  /** pct is percent of max health. Melee does half, like the first boss. */
  takeDamage(pct: number, opts: { melee?: boolean; heavy?: boolean }): boolean {
    if (!this.vulnerable) return false;
    const dmg = opts.melee ? pct * 0.5 : pct;
    const before = this.hp;
    this.hp = Math.max(0, this.hp - dmg);
    this.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.flashUntil = this.play.time.now + 80;
    this.play.fx.floatText(this.x, GROUND_Y - 340, `-${dmg.toFixed(1)}%`, '#9fd8ff');
    sfx.hitEnemy();
    if (this.hp <= 0) {
      this.yOff = 0;
      this.container.y = GROUND_Y + 6;
      this.go('dying');
      this.play.onBossKilled();
      return true;
    }
    // Heavy hits stagger him, but never mid-leap.
    if (opts.heavy && (this.state === 'idle' || this.state === 'roar')) this.go('hit');
    this.play.onBossDamaged(before, this.hp);
    return true;
  }

  destroy(): void {
    this.shadow.destroy();
    this.container.destroy();
  }
}
