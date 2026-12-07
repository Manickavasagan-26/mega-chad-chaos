import * as Phaser from 'phaser';
import { BOSS, GROUND_Y } from '../config';
import { sfx } from '../systems/sfx';
import type { PlayScene } from '../scenes/Play';

// Pose sequences from Animations/Boss/motion.js
const MOVES = {
  idle: { seq: [0, 0, 1, 1, 1, 0], fps: 4 },
  'look-down': { seq: [0, 2, 3, 3, 3, 3, 2, 0], fps: 5 },
  walk: { seq: [4, 5, 6, 7], fps: 6 },
  stomp: { seq: [0, 8, 8, 9, 9, 9, 10, 10, 11, 0], fps: 7 },
} as const;

type Move = keyof typeof MOVES;
type State = 'offstage' | 'enter' | 'intro' | 'idle' | 'walk' | 'look-down' | 'stomp' | 'hit' | 'dying' | 'dead';

export class Boss {
  hp = 100;
  state: State = 'offstage';
  readonly container: Phaser.GameObjects.Container;
  private play: PlayScene;
  private aura: Phaser.GameObjects.Image;
  private bodyImg: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Ellipse;
  private clock = 0;
  private auraClock = 0;
  private lastPose = -1;
  private targetX = 0;
  private nextActionAt = 0;
  private nextSummonAt = 0;
  private facing: 1 | -1 = -1;
  private flashUntil = 0;
  private stompHit = false;

  constructor(play: PlayScene, x: number) {
    this.play = play;
    this.shadow = play.add.ellipse(x, GROUND_Y + 4, 260, 30, 0x000000, 0.35).setDepth(9);
    this.aura = play.add.image(0, 0, 'boss/aura', 0).setOrigin(0.5, 0.95);
    this.bodyImg = play.add.image(0, 0, 'boss/body', 0).setOrigin(0.5, 0.95);
    this.container = play.add.container(x, GROUND_Y + 14, [this.aura, this.bodyImg]);
    this.container.setScale(BOSS.scale).setDepth(12);
  }

  get x(): number { return this.container.x; }
  get alive(): boolean { return this.state !== 'dying' && this.state !== 'dead'; }
  get vulnerable(): boolean { return this.alive && this.state !== 'offstage' && this.state !== 'enter' && this.state !== 'intro'; }

  hurtbox(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x - 95, GROUND_Y - 400, 190, 400);
  }

  /** Walk in from the right edge to targetX, shaking the ground each step. */
  enter(targetX: number): void {
    this.state = 'enter';
    this.targetX = targetX;
    this.clock = 0;
  }

  startFight(now: number): void {
    this.state = 'idle';
    this.clock = 0;
    this.nextActionAt = now + 900;
    this.nextSummonAt = now + 4000;
  }

  private setMove(move: State): void {
    if (this.state !== move) {
      this.state = move;
      this.clock = 0;
    }
  }

  update(now: number, dt: number): void {
    const sec = dt / 1000;
    this.clock += sec;
    this.auraClock += sec;
    if (this.state === 'offstage' || this.state === 'dead') return;
    const hero = this.play.hero;

    if (this.flashUntil && now > this.flashUntil) {
      this.flashUntil = 0;
      this.bodyImg.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }

    switch (this.state) {
      case 'enter': {
        this.container.x -= BOSS.walkSpeed * 1.2 * sec;
        if (this.container.x <= this.targetX) {
          this.container.x = this.targetX;
          this.state = 'intro';
          this.clock = 0;
          this.play.onBossArrived();
        }
        break;
      }
      case 'intro':
        break;
      case 'idle':
        this.face(hero.x);
        if (now > this.nextActionAt && hero.alive) {
          if (now > this.nextSummonAt) {
            this.nextSummonAt = now + BOSS.summonEveryMs;
            this.play.bossSummon();
            this.nextActionAt = now + 1300;
          } else if (Math.abs(hero.x - this.x) > BOSS.stompRange * 0.75) {
            this.setMove('walk');
          } else {
            this.setMove('look-down');
            this.play.fx.warning(hero.x);
          }
        }
        break;
      case 'walk': {
        this.face(hero.x);
        const dx = hero.x - this.x;
        this.container.x += Math.sign(dx) * BOSS.walkSpeed * this.play.phaseDef.speedScale * sec;
        this.container.x = Phaser.Math.Clamp(this.container.x, this.play.arenaLeft + 120, this.play.arenaRight - 120);
        if (Math.abs(dx) < BOSS.stompRange * 0.55 || this.clock > 3.2) {
          this.setMove('look-down');
          this.play.fx.warning(hero.x);
        }
        break;
      }
      case 'look-down':
        if (this.clock >= MOVES['look-down'].seq.length / MOVES['look-down'].fps) {
          this.setMove('stomp');
          this.stompHit = false;
        }
        break;
      case 'stomp':
        if (!this.stompHit && this.clock >= 6 / 7) {
          this.stompHit = true;
          this.play.bossStompImpact(this.x);
        }
        if (this.clock >= MOVES.stomp.seq.length / MOVES.stomp.fps) {
          this.setMove('idle');
          this.nextActionAt = now + 900 + Math.random() * 700;
        }
        break;
      case 'hit':
        if (this.clock >= 6 / 15) {
          this.setMove('idle');
          this.nextActionAt = Math.max(this.nextActionAt, now + 400);
        }
        break;
      case 'dying':
        if (this.clock >= 8 / 9 + 1.2) {
          this.state = 'dead';
          this.play.onBossDeathAnimDone();
        }
        break;
    }
    this.render();
    this.shadow.setPosition(this.x, GROUND_Y + 4);
  }

  /** Turn toward x, but only once it is clearly on the other side (no flip-flop under him). */
  private face(x: number): void {
    const dx = x - this.x;
    if (Math.abs(dx) < 40) return;
    this.facing = dx < 0 ? -1 : 1;
    this.container.scaleX = BOSS.scale * (this.facing < 0 ? 1 : -1);
  }

  private render(): void {
    const auraTick = Math.floor(this.auraClock * 10) % 8;
    if (this.state === 'hit') {
      const pose = Math.min(5, Math.floor(this.clock * 15));
      this.bodyImg.setTexture('boss/hit', pose);
      this.aura.setTexture('boss/hit-aura', pose * 8 + auraTick);
      return;
    }
    if (this.state === 'dying' || this.state === 'dead') {
      const pose = Math.min(7, Math.floor(this.clock * 9));
      this.bodyImg.setTexture('boss/death', pose);
      this.aura.setTexture('boss/death-aura', pose * 8 + auraTick);
      this.aura.setAlpha(Math.max(0, 1 - Math.max(0, this.clock - 0.9)));
      return;
    }
    const move: Move = this.state === 'walk' || this.state === 'enter' ? 'walk'
      : this.state === 'look-down' ? 'look-down'
      : this.state === 'stomp' ? 'stomp' : 'idle';
    const def = MOVES[move];
    const tick = Math.floor(this.clock * def.fps);
    const pose = def.seq[move === 'stomp' || move === 'look-down' ? Math.min(tick, def.seq.length - 1) : tick % def.seq.length] ?? 0;
    this.bodyImg.setTexture('boss/body', pose);
    this.aura.setTexture('boss/aura', pose * 8 + auraTick);
    // Every footfall shakes the ground.
    if (move === 'walk' && pose !== this.lastPose && (pose === 5 || pose === 7)) {
      this.play.cameras.main.shake(140, 0.006);
      sfx.step();
      this.play.fx.dust(this.x + 40 * (pose === 5 ? 1 : -1), GROUND_Y, 1.6);
    }
    this.lastPose = pose;
  }

  /** pct is percent of max health. */
  takeDamage(pct: number, opts: { melee?: boolean; heavy?: boolean }): boolean {
    if (!this.vulnerable) return false;
    const dmg = opts.melee ? pct * BOSS.meleeScale : pct;
    const before = this.hp;
    this.hp = Math.max(0, this.hp - dmg);
    this.bodyImg.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.flashUntil = this.play.time.now + 80;
    this.play.fx.floatText(this.x, GROUND_Y - 420, `-${dmg.toFixed(1)}%`, '#e2b6ff');
    sfx.hitEnemy();
    if (this.hp <= 0) {
      this.state = 'dying';
      this.clock = 0;
      this.play.onBossKilled();
      return true;
    }
    if (opts.heavy && this.state !== 'stomp') this.setMove('hit');
    this.play.onBossDamaged(before, this.hp);
    return true;
  }

  destroy(): void {
    this.shadow.destroy();
    this.container.destroy();
  }
}
