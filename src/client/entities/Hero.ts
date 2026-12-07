import * as Phaser from 'phaser';
import { GROUND_Y, HERO } from '../config';
import type { Controls } from '../systems/controls';
import { sfx } from '../systems/sfx';
import type { PlayScene } from '../scenes/Play';

type State =
  | 'normal' | 'attack' | 'airkick' | 'cast' | 'squat' | 'legday' | 'legland'
  | 'hurt' | 'flex' | 'lift' | 'throw' | 'reveal' | 'cutscene' | 'dead';

type StrikeKind = 'punch' | 'kick' | 'jumpKick';

const FEET = 152 / 160;

const SPRINT_RESUME = 15;
/** Halfway between walk and sprint speed: above it Chad plays the run clip. */
const RUN_ANIM_SPEED = (HERO.walkSpeed + HERO.sprintSpeed) / 2;

export class Hero {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  hp = 100;
  stamina = 100;
  facing: 1 | -1 = 1;
  state: State = 'normal';
  carrying: Phaser.GameObjects.Sprite | null = null;
  invulnUntil = 0;
  lastInputAt = 0;
  combo = 0;

  private play: PlayScene;
  private punchCount = 0;
  private kickCount = 0;
  private lastPunchAt = -9999;
  private lastKickAt = -9999;
  private nextHand = 0;
  private nextLeg = 0;
  private queued: 'punch' | 'kick' | null = null;
  private currentClip = '';
  private finisher = false;
  private kickDownAt = -1;
  private squatTime = 0;
  private legFlight = 0;
  private wasGrounded = true;
  private airTime = 0;
  private flexReadyAt = 0;
  private nextIdleFlex = 0;
  private dustTimer = 0;
  /** Out of power while sprinting: no sprint until power is back above SPRINT_RESUME. */
  private winded = false;
  private punchDownAt = -1;
  private spaceDownAt = -1;
  /** Cheat: no damage, endless power. */
  invincible = false;
  private chargeFx: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  constructor(play: PlayScene, x: number) {
    this.play = play;
    const s = play.physics.add.sprite(x, GROUND_Y, 'chad/idle', 0);
    s.setOrigin(0.5, FEET).setDepth(20);
    const body = s.body as Phaser.Physics.Arcade.Body;
    body.setSize(40, 116).setOffset(60, 36);
    body.setMaxVelocity(900, 1400);
    s.play('chad-idle');
    this.sprite = s;
    s.on('animationupdate', (anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame) =>
      this.onFrame(anim.key, frame.index));
    s.on('animationcomplete', (anim: Phaser.Animations.Animation) => this.onComplete(anim.key));
    this.nextIdleFlex = play.time.now + HERO.idleFlexMs;
  }

  get x(): number { return this.sprite.x; }
  get y(): number { return this.sprite.y; }
  get body(): Phaser.Physics.Arcade.Body { return this.sprite.body as Phaser.Physics.Arcade.Body; }
  get grounded(): boolean { return this.body.blocked.down || this.body.touching.down; }
  get alive(): boolean { return this.state !== 'dead'; }
  get busy(): boolean { return this.state !== 'normal'; }

  /** World-space hurtbox. */
  hurtbox(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x - 22, this.y - 120, 44, 118);
  }

  private anim(key: string, ignoreIfPlaying = true): void {
    this.currentClip = key;
    this.sprite.play(key, ignoreIfPlaying);
  }

  // ------------------------------------------------------------------ input

  update(c: Controls, now: number, dt: number): void {
    const body = this.body;
    const grounded = this.grounded;
    const sec = dt / 1000;

    if (this.state === 'dead' || this.state === 'cutscene') {
      if (grounded) body.setVelocityX(body.velocity.x * 0.8);
      this.wasGrounded = grounded;
      return;
    }

    if (c.anyPressed()) {
      this.lastInputAt = now;
      this.nextIdleFlex = now + HERO.idleFlexMs;
    }

    // Stamina regen (faster while standing still).
    const idle = this.state === 'normal' && Math.abs(body.velocity.x) < 10 && grounded;
    this.stamina = Math.min(100, this.stamina + (idle ? HERO.staminaRegenIdle : HERO.staminaRegen) * sec);
    if (this.invincible) {
      this.stamina = 100;
      this.hp = 100;
    }

    // Invulnerability flicker.
    this.sprite.setAlpha(now < this.invulnUntil && this.invulnUntil - now < 5000 && this.state !== 'legday' ? (Math.floor(now / 70) % 2 ? 0.35 : 1) : 1);

    // Carry crate above the head.
    if (this.carrying) this.carrying.setPosition(this.x, this.y - 150 + Math.sin(now / 120) * 2);

    // Idle poses (flex / hood reveal) are cosmetic: any input cancels them.
    if (this.idlePose && this.state === 'flex' && c.anyPressed()) {
      this.idlePose = false;
      this.toNormal();
    }

    switch (this.state) {
      case 'normal':
        this.checkHolds(c, now, grounded);
        if (this.state === 'normal') this.updateNormal(c, now, sec, grounded);
        break;
      case 'attack': {
        // Chad can keep walking and turn around between swings.
        const dir = (c.down('right') ? 1 : 0) - (c.down('left') ? 1 : 0);
        if (dir !== 0) {
          this.facing = dir > 0 ? 1 : -1;
          this.sprite.setFlipX(this.facing < 0);
        }
        if (grounded) body.setVelocityX(Phaser.Math.Linear(body.velocity.x, dir * HERO.walkSpeed * 0.6, 0.35));
        if (c.pressed('punch')) this.queued = 'punch';
        if (c.pressed('kick')) this.queued = 'kick';
        this.checkHolds(c, now, grounded);
        break;
      }
      case 'airkick':
        if (grounded) this.toNormal();
        break;
      case 'squat':
        this.updateSquat(c, sec);
        break;
      case 'legday':
        this.updateLegDay(c, sec, grounded);
        break;
      case 'cast':
      case 'legland':
      case 'flex':
      case 'lift':
      case 'throw':
      case 'reveal':
        if (grounded) body.setVelocityX(body.velocity.x * 0.8);
        break;
      case 'hurt':
        if (grounded) body.setVelocityX(body.velocity.x * 0.9);
        break;
    }

    // Landing.
    if (!this.wasGrounded && grounded) {
      if (this.airTime > 0.18) {
        this.play.fx.dust(this.x, this.y, 1.2);
        if (this.state === 'normal') this.anim('chad-land', false);
      }
      this.airTime = 0;
    }
    if (!grounded) this.airTime += sec;
    this.wasGrounded = grounded;
  }

  private updateNormal(c: Controls, now: number, sec: number, grounded: boolean): void {
    const body = this.body;
    const dir = (c.down('right') ? 1 : 0) - (c.down('left') ? 1 : 0);
    // Hysteresis: once power hits 0 Chad is winded until it refills a bit, so the
    // sprint does not flicker on and off while power hovers near zero.
    if (this.stamina <= 0.5) this.winded = true;
    else if (this.stamina >= SPRINT_RESUME) this.winded = false;
    const sprint = c.down('sprint') && dir !== 0 && !this.winded && !this.carrying;
    const speed = sprint ? HERO.sprintSpeed : HERO.walkSpeed;
    if (dir !== 0) this.facing = dir > 0 ? 1 : -1;
    this.sprite.setFlipX(this.facing < 0);
    const target = dir * speed;
    body.setVelocityX(Phaser.Math.Linear(body.velocity.x, target, grounded ? 0.35 : 0.12));
    if (sprint) {
      this.stamina = Math.max(0, this.stamina - HERO.sprintDrain * sec);
      this.dustTimer -= sec;
      if (grounded && this.dustTimer <= 0) {
        this.dustTimer = 0.18;
        this.play.fx.dust(this.x - this.facing * 20, this.y, 0.8);
      }
    }

    // Actions.
    if (c.pressed('up') && grounded && !this.carrying) {
      const crate = this.play.findCrateNear(this.x, this.y);
      if (crate) {
        this.startLift(crate);
        return;
      }
    }
    if (c.pressed('up') && grounded) {
      this.jump();
      return;
    }
    if (this.carrying && c.pressed('punch')) {
      this.startThrow();
      return;
    }
    if (c.pressed('punch')) {
      this.startPunch(now);
      return;
    }
    if (c.pressed('kick')) {
      if (!grounded) this.startAirKick();
      else this.startKick(now);
      return;
    }
    if (c.pressed('flex') && grounded) {
      this.startFlex(now);
      return;
    }

    // Locomotion animation.
    const moving = Math.abs(body.velocity.x) > 30;
    const landing = this.currentClip === 'chad-land' && this.sprite.anims.isPlaying;
    if (!grounded) {
      if (this.currentClip !== 'chad-jump') this.anim('chad-jump');
    } else if (landing && !moving) {
      // let the landing finish
    } else if (moving) {
      // Pick the clip from actual speed so speeding up / slowing down never swaps clips back and forth.
      this.anim(Math.abs(body.velocity.x) > RUN_ANIM_SPEED ? 'chad-run' : 'chad-walk');
    } else if (this.currentClip !== 'chad-idle' || !this.sprite.anims.isPlaying) {
      this.anim('chad-idle');
    }

    // Idle flex.
    if (!moving && grounded && now > this.nextIdleFlex) {
      this.nextIdleFlex = now + HERO.idleFlexMs + 2500;
      const reveal = Math.random() < 0.3;
      this.state = 'flex';
      this.idlePose = true;
      this.anim(reveal ? 'chad-reveal' : 'chad-flex', false);
      this.play.roast('idle', true);
    }
  }

  // --------------------------------------------------------------- moves

  private startPunch(now: number): void {
    if (now - this.lastPunchAt > 520) this.punchCount = 0;
    this.lastPunchAt = now;
    this.punchDownAt = now;
    this.play.noteAttack();
    this.punchCount++;
    this.drain(HERO.cost.punch);
    const hand = this.nextHand ? 'cross' : 'jab';
    this.nextHand = 1 - this.nextHand;
    this.finisher = this.punchCount >= 4 && this.stamina >= HERO.cost.comboShot;
    if (this.punchCount >= 4) this.punchCount = 0;
    this.state = 'attack';
    this.anim('chad-' + hand, false);
    if (this.finisher) this.sprite.anims.timeScale = 1.25;
    else this.sprite.anims.timeScale = 1;
    sfx.whoosh();
  }

  private startKick(now: number): void {
    if (now - this.lastKickAt > 650) this.kickCount = 0;
    this.lastKickAt = now;
    this.kickDownAt = now;
    this.play.noteAttack();
    this.kickCount++;
    this.drain(HERO.cost.kick);
    const leg = this.nextLeg ? 'rear-kick' : 'lead-kick';
    this.nextLeg = 1 - this.nextLeg;
    this.finisher = this.kickCount >= 3 && this.stamina >= HERO.cost.comboShot;
    if (this.kickCount >= 3) this.kickCount = 0;
    this.state = 'attack';
    this.sprite.anims.timeScale = 1;
    this.anim('chad-' + leg, false);
    sfx.whoosh();
  }

  /** Basic moves always work, but they still eat power (never below 0). */
  private drain(cost: number): void {
    this.stamina = Math.max(0, this.stamina - cost);
  }

  private startAirKick(): void {
    this.drain(HERO.cost.jumpKick);
    this.state = 'airkick';
    this.sprite.anims.timeScale = 1;
    this.anim('chad-jump-kick', false);
    this.body.setVelocityY(Math.min(this.body.velocity.y, -120));
    sfx.whoosh();
  }

  private startCast(move: 'power-punch' | 'power-kick'): void {
    const cost = move === 'power-punch' ? HERO.cost.powerPunch : HERO.cost.powerKick;
    if (this.stamina < cost) {
      this.play.fx.floatText(this.x, this.y - 170, 'NEED POWER!', '#ff7a7a');
      return;
    }
    this.stamina -= cost;
    this.state = 'cast';
    this.queued = null;
    this.body.setVelocityX(0);
    this.sprite.anims.timeScale = 1;
    this.anim('chad-' + move, false);
    sfx.charge();
    this.startChargeFx(move === 'power-punch' ? 0xffd34a : 0x6ee7ff);
    this.play.roast('power');
  }

  private startFlex(now: number): void {
    if (now < this.flexReadyAt) return;
    if (this.stamina < HERO.cost.flex) {
      this.play.fx.floatText(this.x, this.y - 170, 'NEED POWER!', '#ff7a7a');
      return;
    }
    this.stamina -= HERO.cost.flex;
    this.flexReadyAt = now + HERO.flexCooldownMs;
    this.state = 'flex';
    this.anim('chad-flex', false);
    sfx.flex();
    this.flexStun = true;
  }

  private flexStun = false;
  private idlePose = false;

  private startLift(crate: Phaser.GameObjects.Sprite): void {
    this.state = 'lift';
    this.body.setVelocityX(0);
    this.anim('chad-lift', false);
    this.play.liftCrate(crate);
    this.carrying = crate;
    this.play.roast('lift');
  }

  private startThrow(): void {
    this.state = 'throw';
    this.anim('chad-throw', false);
  }

  /**
   * Hold Z: power punch. Hold X: power kick. Hold Space: Leg Day squat.
   * A quick tap still throws the normal punch/kick first.
   */
  private checkHolds(c: Controls, now: number, grounded: boolean): void {
    if (!c.down('punch')) this.punchDownAt = -1;
    if (!c.down('kick')) this.kickDownAt = -1;
    // Space: jump the instant it is pressed. Still held after legDayHoldMs: the jump
    // turns into the Leg Day leap (and lands with the quake).
    if (!c.down('legday')) this.spaceDownAt = -1;
    if (c.pressed('legday') && grounded && this.state === 'normal') {
      this.spaceDownAt = now;
      this.jump();
      return;
    }
    if (this.spaceDownAt >= 0 && this.state === 'normal' && !this.carrying && now - this.spaceDownAt >= HERO.legDayHoldMs) {
      this.spaceDownAt = -1;
      this.airLegDay();
      return;
    }
    if (!grounded || this.carrying) return;
    if (this.punchDownAt >= 0 && now - this.punchDownAt >= HERO.holdMs) {
      this.punchDownAt = -1;
      this.startCast('power-punch');
      return;
    }
    if (this.kickDownAt >= 0 && now - this.kickDownAt >= HERO.holdMs) {
      this.kickDownAt = -1;
      this.startCast('power-kick');
    }
  }

  private jump(): void {
    this.body.setVelocityY(-HERO.jumpVelocity);
    sfx.jump();
    this.anim('chad-jump', false);
    this.play.fx.dust(this.x, this.y, 1);
    this.play.roast('jump');
  }

  private airLegDay(): void {
    if (this.stamina < HERO.cost.legDay) {
      this.play.fx.floatText(this.x, this.y - 170, 'NEED POWER!', '#ff7a7a');
      return;
    }
    this.queued = null;
    this.sprite.anims.stop();
    this.sprite.anims.timeScale = 1;
    this.sprite.setTexture('chad/leg-day', 12);
    sfx.charge();
    this.launchLegDay();
  }

  private updateSquat(c: Controls, sec: number): void {
    this.squatTime += sec;
    const frame = Math.min(11, Math.floor(this.squatTime * 18));
    this.sprite.setFrame(frame);
    // The 1 s hold already proved intent, so any release launches.
    if (!c.down('legday')) this.launchLegDay();
  }

  private launchLegDay(): void {
    this.stopChargeFx();
    this.stamina -= HERO.cost.legDay;
    this.state = 'legday';
    this.legFlight = 0;
    this.body.setVelocityY(-HERO.legDayVelocity);
    this.play.fx.dust(this.x, this.y, 2);
    sfx.jump();
    this.play.roast('stomp');
  }

  private updateLegDay(c: Controls, sec: number, grounded: boolean): void {
    this.legFlight += sec;
    const dir = (c.down('right') ? 1 : 0) - (c.down('left') ? 1 : 0);
    this.body.setVelocityX(dir * 160);
    if (dir) {
      this.facing = dir > 0 ? 1 : -1;
      this.sprite.setFlipX(this.facing < 0);
    }
    const total = (2 * HERO.legDayVelocity) / this.play.physics.world.gravity.y;
    this.sprite.setFrame(12 + Math.min(15, Math.floor((this.legFlight / total) * 16)));
    if (grounded && this.legFlight > 0.15) {
      this.state = 'legland';
      this.body.setVelocityX(0);
      this.anim('chad-legday-land', false);
      this.play.legDayImpact(this.x, this.y);
    }
  }

  private startChargeFx(color: number): void {
    this.stopChargeFx();
    this.chargeFx = this.play.add.particles(0, 0, 'glow', {
      follow: this.sprite,
      followOffset: { x: 0, y: -70 },
      speed: { min: 20, max: 70 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.2, end: 0 },
      alpha: { start: 0.9, end: 0 },
      lifespan: 500,
      frequency: 30,
      tint: color,
      blendMode: 'ADD',
    }).setDepth(21);
  }

  private stopChargeFx(): void {
    this.chargeFx?.stop();
    const fx = this.chargeFx;
    if (fx) this.play.time.delayedCall(600, () => fx.destroy());
    this.chargeFx = null;
  }

  // ------------------------------------------------------- frame events

  private onFrame(key: string, index: number): void {
    switch (key) {
      case 'chad-jab':
      case 'chad-cross':
        if (index === 2) {
          this.strike('punch');
          if (this.finisher) {
            this.stamina -= HERO.cost.comboShot;
            this.play.spawnEnergy('punch-combo', this.x + this.facing * 65, this.y - 98, this.facing);
          }
        }
        break;
      case 'chad-lead-kick':
        if (index === 4) this.kickStrike();
        break;
      case 'chad-rear-kick':
        if (index === 3) this.kickStrike();
        break;
      case 'chad-jump-kick':
        if (index === 3 || index === 5) this.strike('jumpKick');
        break;
      case 'chad-power-punch':
        if (index === 6) this.play.spawnEnergy('power-punch', this.x + this.facing * 65, this.y - 98, this.facing);
        break;
      case 'chad-power-kick':
        if (index === 6) this.play.spawnEnergy('power-kick', this.x + this.facing * 66, this.y - 108, this.facing);
        break;
      case 'chad-flex':
        if (index === 3 && this.flexStun) {
          this.flexStun = false;
          this.play.flexStun(this.x);
        }
        break;
      case 'chad-throw':
        if (index === 3 && this.carrying) {
          const crate = this.carrying;
          this.carrying = null;
          this.play.throwCrate(crate, this.x + this.facing * 30, this.y - 140, this.facing);
          this.play.roast('throw');
        }
        break;
    }
  }

  private kickStrike(): void {
    this.strike('kick');
    if (this.finisher) {
      this.stamina -= HERO.cost.comboShot;
      this.play.spawnEnergy('kick-combo', this.x + this.facing * 66, this.y - 90, this.facing);
    }
  }

  private strike(kind: StrikeKind): void {
    const f = this.facing;
    let near = 20, far = 112, top = 128, bottom = 58;
    if (kind === 'kick') { far = 132; top = 118; bottom = 24; }
    if (kind === 'jumpKick') { near = 0; far = 120; top = 120; bottom = -10; }
    const x0 = f > 0 ? this.x + near : this.x - far;
    const rect = new Phaser.Geom.Rectangle(x0, this.y - top, far - near, top - bottom);
    const dmg = kind === 'punch' ? HERO.damage.punch : kind === 'kick' ? HERO.damage.kick : HERO.damage.jumpKick;
    const hits = this.play.heroStrike(rect, dmg, {
      melee: true,
      launch: kind === 'jumpKick' || (kind === 'kick' && this.finisher),
      dir: f,
    });
    if (hits > 0) {
      if (kind === 'punch') sfx.punch();
      else sfx.kick();
      this.combo += hits;
      if (kind === 'punch') this.play.roast('punch');
      else this.play.roast('kick');
    }
  }

  private onComplete(key: string): void {
    if (this.state === 'dead') {
      if (key === 'chad-death') this.play.onHeroDeathAnimDone();
      return;
    }
    if (this.state === 'cutscene') {
      if (key === 'chad-reveal') this.anim('chad-idle');
      return;
    }
    this.sprite.anims.timeScale = 1;
    if (key === 'chad-power-punch' || key === 'chad-power-kick') this.stopChargeFx();
    if (key === 'chad-land') {
      this.currentClip = '';
      return;
    }
    if (this.state === 'squat' || this.state === 'legday') return;
    const next = this.queued;
    this.queued = null;
    this.toNormal();
    if (next === 'punch') this.startPunch(this.play.time.now);
    else if (next === 'kick' && this.grounded) this.startKick(this.play.time.now);
  }

  toNormal(): void {
    this.state = 'normal';
    this.idlePose = false;
    this.sprite.anims.timeScale = 1;
    this.currentClip = '';
    this.anim(this.grounded ? 'chad-idle' : 'chad-jump');
  }

  // --------------------------------------------------------- damage

  /** dot = damage-over-time tick (dragon flame): ignores and sets no invulnerability. */
  takeHit(pct: number, fromX: number, heavy = false, dot = false): boolean {
    const now = this.play.time.now;
    if (!this.alive || this.state === 'cutscene' || this.invincible) return false;
    if (!dot && now < this.invulnUntil) return false;
    this.hp = Math.max(0, this.hp - pct);
    if (!dot) this.invulnUntil = now + HERO.invulnMs;
    this.play.fx.flash(this.sprite, 0xff4040);
    this.play.fx.spark(this.x, this.y - 90, 1.2);
    this.play.cameras.main.shake(heavy ? 380 : dot ? 80 : 160, heavy ? 0.018 : dot ? 0.004 : 0.008);
    this.play.fx.floatText(this.x, this.y - 160, `-${Math.round(pct)}%`, '#ff5a5a');
    sfx.hurt();
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    const armored = this.state === 'cast' || this.state === 'legday' || this.state === 'legland' || (dot && this.state === 'hurt');
    if (!armored) {
      this.stopChargeFx();
      if (this.carrying) {
        this.play.dropCrate(this.carrying);
        this.carrying = null;
      }
      this.state = 'hurt';
      this.queued = null;
      const away = this.x >= fromX ? 1 : -1;
      this.body.setVelocity(away * (heavy ? 360 : dot ? 120 : 220), heavy ? -380 : dot ? 0 : -160);
      this.anim('chad-hit', false);
    }
    this.play.onHeroHurt(pct);
    return true;
  }

  heal(hpPct: number, staminaPct: number): void {
    this.hp = Math.min(100, this.hp + hpPct);
    this.stamina = Math.min(100, this.stamina + staminaPct);
  }

  private die(): void {
    this.state = 'dead';
    this.stopChargeFx();
    if (this.carrying) {
      this.play.dropCrate(this.carrying);
      this.carrying = null;
    }
    this.sprite.setAlpha(1);
    this.body.setVelocity(0, -200);
    this.anim('chad-death', false);
  }

  enterCutscene(): void {
    this.stopChargeFx();
    this.state = 'cutscene';
    this.queued = null;
    this.body.setVelocityX(0);
    this.sprite.anims.timeScale = 1;
    this.anim(this.grounded ? 'chad-idle' : 'chad-jump');
  }

  reveal(): void {
    this.anim('chad-reveal', false);
  }

  exitCutscene(): void {
    if (this.state === 'cutscene') this.toNormal();
  }
}
