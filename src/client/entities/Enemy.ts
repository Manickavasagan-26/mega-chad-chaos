import * as Phaser from 'phaser';
import { ENEMY, type EnemyKind, type EnemyStat } from '../config';
import { attackDuration, isCharger, sampleAttack } from './enemyAttacks';
import { sfx } from '../systems/sfx';
import { ENEMY_PANIC } from '../data/script';
import type { PlayScene } from '../scenes/Play';

type State = 'enter' | 'chase' | 'attack' | 'hurt' | 'react' | 'stunned' | 'dying' | 'dead';

const FEET = 184 / 192;
let slotCounter = 0;

export class Enemy {
  readonly kind: EnemyKind;
  readonly stat: EnemyStat;
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  hp = 100;
  state: State = 'enter';
  facing: 1 | -1 = -1;
  reinforcement = false;

  private play: PlayScene;
  private heart: Phaser.GameObjects.Sprite;
  private bar: Phaser.GameObjects.Graphics;
  private stunFx: Phaser.GameObjects.Sprite;
  private effect: Phaser.GameObjects.Sprite;
  private attackT = 0;
  private attackX = 0;
  private aim = 1;
  private struck = false;
  private lastBurn = 0;
  private cooldownUntil = 0;
  private stunUntil = 0;
  private reactT = 0;
  private reactPhase: 'fly' | 'fall' | 'stand' = 'fly';
  private slot: number;
  private shoutAt = 0;
  private hitFlashUntil = 0;
  private shownHp = 100;

  constructor(play: PlayScene, kind: EnemyKind, x: number, y: number, facing: 1 | -1) {
    this.play = play;
    this.kind = kind;
    this.stat = ENEMY[kind];
    this.facing = facing;
    this.slot = slotCounter++ % 5;
    const s = play.enemyGroup.create(x, y, `enemy/${kind}-idle`, 0) as Phaser.Physics.Arcade.Sprite;
    s.setOrigin(0.5, FEET).setDepth(15 + this.slot * 0.1);
    const body = s.body as Phaser.Physics.Arcade.Body;
    body.setSize(this.stat.bodyW, this.stat.bodyH).setOffset((256 - this.stat.bodyW) / 2, 184 - this.stat.bodyH);
    body.setCollideWorldBounds(false);
    s.setFlipX(facing > 0);
    s.play(`${kind}-walk`);
    s.on('animationcomplete', (anim: Phaser.Animations.Animation) => this.onComplete(anim.key));
    this.sprite = s;

    this.effect = play.add.sprite(x, y, 'enemy/stone').setVisible(false).setDepth(22);
    this.heart = play.add.sprite(x, y, 'obj/heart', 0).setScale(2).setDepth(40);
    this.bar = play.add.graphics().setDepth(40);
    this.stunFx = play.add.sprite(x, y, 'fx/stun').setVisible(false).setDepth(41).setScale(1.3);
    this.shoutAt = play.time.now + Phaser.Math.Between(800, 4000);
    this.cooldownUntil = play.time.now + Phaser.Math.Between(400, 1400);
  }

  get x(): number { return this.sprite.x; }
  get y(): number { return this.sprite.y; }
  get body(): Phaser.Physics.Arcade.Body { return this.sprite.body as Phaser.Physics.Arcade.Body; }
  get alive(): boolean { return this.state !== 'dying' && this.state !== 'dead'; }
  get grounded(): boolean { return this.body.blocked.down || this.body.touching.down; }

  hurtbox(): Phaser.Geom.Rectangle {
    const w = this.stat.bodyW;
    const h = this.stat.bodyH;
    return new Phaser.Geom.Rectangle(this.x - w / 2, this.y - h, w, h);
  }

  update(now: number, dt: number): void {
    const sec = dt / 1000;
    this.updateOverlay(now);
    if (this.state === 'dead' || this.state === 'dying') return;
    const hero = this.play.hero;
    const dx = hero.x - this.x;
    const dist = Math.abs(dx);
    const phase = this.play.phaseDef;
    const speed = this.stat.speed * phase.speedScale;

    switch (this.state) {
      case 'enter':
      case 'chase': {
        if (this.state === 'enter' && this.play.inView(this.x, 40)) this.state = 'chase';
        if (!hero.alive || hero.state === 'cutscene') {
          this.body.setVelocityX(0);
          this.loop('idle');
          break;
        }
        this.facing = dx >= 0 ? 1 : -1;
        this.sprite.setFlipX(this.facing > 0);
        const ranged = this.kind === 'cyclops' || this.kind === 'dragon-man';
        const want = (ranged ? this.stat.attackRange * 0.82 : this.stat.attackRange * 0.7) + this.slot * 14;
        let vx = 0;
        if (dist > want) vx = speed * this.facing;
        else if (ranged && dist < this.stat.minRange) vx = -speed * 0.7 * this.facing;
        if (this.state === 'enter') vx = speed * 1.2 * this.facing;
        this.body.setVelocityX(vx);
        if (vx !== 0 && this.grounded && (this.body.blocked.left || this.body.blocked.right)) {
          this.body.setVelocityY(-640);
          this.sprite.play(`${this.kind}-jump`, true);
        }
        if (!this.grounded) {
          // airborne: keep current anim
        } else if (vx !== 0) this.loop('walk');
        else this.loop('idle');

        const canAttack = this.state === 'chase' && now > this.cooldownUntil && dist <= this.stat.attackRange &&
          Math.abs(hero.y - this.y) < 110 && this.grounded && this.play.inView(this.x, -10);
        if (canAttack) this.startAttack(dist);
        if (now > this.shoutAt && this.play.inView(this.x, 0)) {
          this.shoutAt = now + Phaser.Math.Between(6000, 12000);
          const lines = ENEMY_PANIC[this.kind] ?? [];
          const line = lines[Math.floor(Math.random() * lines.length)];
          if (line) this.play.fx.shout(this.x, this.y - this.stat.heartY - 26, line);
        }
        break;
      }
      case 'attack':
        this.updateAttack(sec);
        break;
      case 'hurt':
        if (this.grounded) this.body.setVelocityX(this.body.velocity.x * 0.86);
        break;
      case 'react':
        this.updateReact(sec);
        break;
      case 'stunned':
        if (this.grounded) this.body.setVelocityX(0);
        if (now > this.stunUntil) {
          this.stunFx.setVisible(false);
          this.state = 'chase';
          this.sprite.anims.timeScale = 1;
        }
        break;
    }
  }

  private loop(action: 'walk' | 'idle'): void {
    this.sprite.play(`${this.kind}-${action}`, true);
  }

  private startAttack(dist: number): void {
    this.state = 'attack';
    this.attackT = 0;
    this.attackX = this.x;
    this.struck = false;
    this.lastBurn = 0;
    this.aim = this.kind === 'cyclops' ? Phaser.Math.Clamp(dist / 190, 0.55, 1.3) : 1;
    this.body.setVelocityX(0);
    this.sprite.anims.stop();
    this.sprite.setTexture(`enemy/${this.kind}-attack`, 0);
    if (this.kind === 'dragon-man') this.play.fx.shout(this.x, this.y - this.stat.heartY - 26, 'FWOOOSH!');
    if (this.kind === 'mountain-goat') this.play.fx.shout(this.x, this.y - this.stat.heartY - 26, 'BAAAA!');
    if (this.kind === 'guardian-crow') this.play.fx.shout(this.x, this.y - this.stat.heartY - 26, 'CAW!');
  }

  private updateAttack(sec: number): void {
    // Sub-step so a slow frame never skips the active strike window.
    let remaining = sec;
    while (remaining > 0 && this.state === 'attack') {
      const step = Math.min(remaining, 1 / 60);
      remaining -= step;
      this.attackT += step;
      const pose = sampleAttack(this.kind, this.attackT);
      if (isCharger(this.kind)) {
        this.sprite.x = this.attackX + this.facing * pose.travel;
        this.body.reset(this.sprite.x, this.sprite.y);
      }
      this.sprite.setFrame(pose.frame);
      const fx = pose.effect;
      if (fx && !(this.struck && fx.id === 'stone')) {
        const fxX = (fx.id === 'stone' ? fx.x * this.aim : fx.x);
        this.effect.setVisible(true);
        if (fx.id === 'stone') this.effect.setTexture('enemy/stone').setRotation(this.attackT * 12);
        else this.effect.setTexture('enemy/flame-stream', fx.frame).setRotation(0);
        this.effect.setFlipX(this.facing > 0).setDisplaySize(fx.w, fx.h)
          .setPosition(this.x - this.facing * fxX, this.y + fx.y);
      } else {
        this.effect.setVisible(false);
      }
      // Dragon flame burns for as long as the stream lasts: one tick every 0.3 s.
      if (this.kind === 'dragon-man' && this.struck && this.attackT - this.lastBurn >= 0.3) this.struck = false;
      if (pose.hit && !this.struck) {
        const hx = this.kind === 'cyclops' ? pose.hit.x * this.aim : pose.hit.x;
        const rect = new Phaser.Geom.Rectangle(
          this.x - this.facing * hx - pose.hit.w / 2,
          this.y + pose.hit.y - pose.hit.h / 2,
          pose.hit.w,
          pose.hit.h,
        );
        if (Phaser.Geom.Intersects.RectangleToRectangle(rect, this.play.hero.hurtbox())) {
          this.struck = true;
          const dmg = this.stat.attackDamage * this.play.phaseDef.dmgScale;
          if (this.kind === 'dragon-man') {
            this.lastBurn = this.attackT;
            this.play.hero.takeHit(dmg * 0.3, this.x, false, true);
          } else {
            this.play.hero.takeHit(dmg, this.x, this.kind === 'horse-knight' || this.kind === 'mountain-goat');
          }
          if (this.kind === 'cyclops') {
            this.effect.setVisible(false);
            this.play.fx.dust(rect.centerX, rect.centerY + 10, 0.8);
          }
        }
      }
      if (pose.done || this.attackT >= attackDuration(this.kind)) this.endAttack();
    }
  }

  private endAttack(): void {
    this.effect.setVisible(false);
    this.state = 'chase';
    this.cooldownUntil = this.play.time.now + this.stat.cooldownMs * this.play.phaseDef.cooldownScale * Phaser.Math.FloatBetween(0.8, 1.3);
    this.loop('idle');
  }

  private updateReact(sec: number): void {
    this.reactT += sec;
    if (this.reactPhase === 'fly' && this.grounded && this.reactT > 0.2) {
      this.reactPhase = 'fall';
      this.body.setVelocityX(this.body.velocity.x * 0.3);
      this.sprite.play(`${this.kind}-fall`);
      this.play.fx.dust(this.x, this.y, 1);
    }
    if (this.grounded) this.body.setVelocityX(this.body.velocity.x * 0.88);
  }

  private onComplete(key: string): void {
    if (key === `${this.kind}-death`) {
      this.finishDeath();
      return;
    }
    if (this.state === 'hurt' && key === `${this.kind}-hit`) {
      this.state = 'chase';
      return;
    }
    if (this.state === 'react') {
      if (key === `${this.kind}-fall`) {
        this.reactPhase = 'stand';
        this.sprite.play(`${this.kind}-stand`);
      } else if (key === `${this.kind}-stand`) {
        this.state = 'chase';
      }
    }
  }

  // --------------------------------------------------------------- damage

  /** pct is percent of max health. Returns true if the hit landed. */
  takeDamage(pct: number, opts: { melee?: boolean; launch?: boolean; dir: number; stunBreak?: boolean }): boolean {
    if (!this.alive) return false;
    const dmg = opts.melee ? pct * this.stat.toughness : pct;
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlashUntil = this.play.time.now + 90;
    this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.play.fx.spark(this.x - opts.dir * 10, this.y - this.stat.bodyH * 0.65, 1);
    this.play.fx.floatText(this.x, this.y - this.stat.heartY - 10, `-${Math.round(dmg)}%`, '#fff2a8');
    sfx.hitEnemy();
    this.play.tweens.add({ targets: this.heart, scale: { from: 3, to: 2 }, duration: 220, ease: 'Back.out' });
    this.effect.setVisible(false);
    if (this.hp <= 0) {
      this.die(opts.dir);
      return true;
    }
    const armored = this.state === 'attack' && (this.kind === 'dragon-man' || this.kind === 'cyclops') && !opts.launch && dmg < 12;
    if (armored) return true;
    this.stunFx.setVisible(false);
    if (opts.launch && this.state !== 'react') {
      this.state = 'react';
      this.reactPhase = 'fly';
      this.reactT = 0;
      this.body.setVelocity(opts.dir * 330, -560);
      this.sprite.play(`${this.kind}-fly`);
    } else if (this.state !== 'react') {
      this.state = 'hurt';
      this.body.setVelocityX(opts.dir * 140);
      this.sprite.play(`${this.kind}-hit`);
    }
    return true;
  }

  stun(ms: number): void {
    if (!this.alive || this.state === 'react') return;
    this.state = 'stunned';
    this.stunUntil = this.play.time.now + ms;
    this.effect.setVisible(false);
    this.body.setVelocityX(0);
    this.sprite.play(`${this.kind}-idle`, true);
    this.sprite.anims.timeScale = 0.4;
    this.stunFx.setVisible(true).play('fx-stun', true);
    this.play.fx.shout(this.x, this.y - this.stat.heartY - 26, 'Whoa... those veins...');
  }

  private die(dir: number): void {
    this.state = 'dying';
    this.effect.setVisible(false);
    this.stunFx.setVisible(false);
    this.sprite.anims.timeScale = 1;
    this.body.setVelocity(dir * 180, -220);
    this.sprite.play(`${this.kind}-death`);
    sfx.enemyDie();
    this.play.onEnemyKilled(this);
  }

  private finishDeath(): void {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.play.fx.vapor(this.x, this.y, this.kind === 'cyclops' || this.kind === 'dragon-man' ? 1.6 : 1.3);
    this.play.tweens.add({
      targets: [this.sprite, this.heart],
      alpha: 0,
      duration: 380,
      onComplete: () => this.destroy(),
    });
    this.bar.clear();
  }

  private updateOverlay(now: number): void {
    if (this.hitFlashUntil && now > this.hitFlashUntil) {
      this.hitFlashUntil = 0;
      this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
    const hx = this.x;
    const hy = this.y - this.stat.heartY;
    this.shownHp = Phaser.Math.Linear(this.shownHp, this.hp, 0.12);
    const ratio = this.hp / 100;
    const frame = ratio > 0.75 ? 0 : ratio > 0.5 ? 1 : ratio > 0.25 ? 2 : ratio > 0 ? 3 : 4;
    this.heart.setFrame(frame).setPosition(hx - 26, hy);
    this.stunFx.setPosition(hx, hy - 22);
    this.bar.clear();
    if (this.state === 'dead') return;
    const bx = hx - 12;
    const by = hy - 4;
    this.bar.fillStyle(0x1b1f1d, 1).fillRect(bx - 2, by - 2, 48, 11);
    this.bar.fillStyle(0x3b2233, 1).fillRect(bx, by, 44, 7);
    this.bar.fillStyle(0xffffff, 0.85).fillRect(bx, by, 44 * (this.shownHp / 100), 7);
    const color = ratio > 0.5 ? 0xe43b44 : ratio > 0.25 ? 0xff8c2e : 0xffd23f;
    this.bar.fillStyle(color, 1).fillRect(bx, by, 44 * ratio, 7);
    this.bar.fillStyle(0xffffff, 0.35).fillRect(bx, by, 44 * ratio, 2);
  }

  destroy(): void {
    this.heart.destroy();
    this.bar.destroy();
    this.stunFx.destroy();
    this.effect.destroy();
    this.sprite.destroy();
    this.play.removeEnemy(this);
  }
}
