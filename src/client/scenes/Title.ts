import * as Phaser from 'phaser';
import { FONT_BODY, FONT_TITLE, GROUND_Y, H, PHASES, W } from '../config';
import { fetchInit } from '../systems/api';
import { sfx } from '../systems/sfx';
import type { PlayData } from './Play';

export const REACHED_KEY = 'mega-chad-chaos/reached';

export function readReached(): number {
  try {
    return Number(localStorage.getItem(REACHED_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function markReached(phase: number): void {
  try {
    if (phase > readReached()) localStorage.setItem(REACHED_KEY, String(phase));
  } catch {
    // ignore
  }
}

export class TitleScene extends Phaser.Scene {
  private bg!: Phaser.GameObjects.TileSprite;
  private starting = false;
  private howTo: Phaser.GameObjects.Container | null = null;
  private pickedPhase = 0;
  private howToReady = false;

  constructor() {
    super('Title');
  }

  create(): void {
    this.starting = false;
    this.howTo = null;
    this.howToReady = false;
    this.cameras.main.fadeIn(400);
    this.bg = this.add.tileSprite(0, 0, 480, 240, 'env/least-jungle/bg').setOrigin(0).setScale(2);
    for (let x = -40; x < W + 100; x += 130) {
      this.add.image(x, GROUND_Y + 6, 'obj/bushes', (x / 130) % 3 | 0).setOrigin(0.5, 1).setScale(2.4).setTint(0x4f8c66);
    }
    this.add.tileSprite(0, GROUND_Y, W / 2, 36, 'env/least-jungle/block').setOrigin(0).setScale(2);
    for (let x = 20; x < W; x += 90) this.add.sprite(x, GROUND_Y + 4, 'obj/fern').setOrigin(0.5, 1).setScale(2).play('obj-fern');

    // Foreshadowing boss silhouette.
    const ghost = this.add.image(W - 170, GROUND_Y + 10, 'boss/body', 0).setOrigin(0.5, 0.95).setScale(1.5).setTint(0x1a0b26).setAlpha(0.35);
    this.tweens.add({ targets: ghost, alpha: 0.18, yoyo: true, repeat: -1, duration: 1600 });

    // Chad flexing on the left, enemies trembling on the right.
    const chad = this.add.sprite(230, GROUND_Y, 'chad/idle').setOrigin(0.5, 152 / 160).setScale(1.5).play('chad-idle');
    this.time.addEvent({
      delay: 2600,
      loop: true,
      callback: () => {
        chad.play('chad-flex');
        chad.once('animationcomplete', () => chad.play('chad-idle'));
      },
    });
    const tent = this.add.sprite(620, GROUND_Y, 'enemy/tentacle-alien-idle').setOrigin(0.5, 184 / 192).play('tentacle-alien-idle');
    const knight = this.add.sprite(740, GROUND_Y, 'enemy/horse-knight-idle').setOrigin(0.5, 184 / 192).play('horse-knight-idle');
    this.tweens.add({ targets: [tent, knight], x: '+=3', yoyo: true, repeat: -1, duration: 60 });
    this.time.addEvent({
      delay: 1900,
      loop: true,
      callback: () => {
        const e = Math.random() < 0.5 ? tent : knight;
        const kind = e === tent ? 'tentacle-alien' : 'horse-knight';
        e.play(`${kind}-jump`);
        this.tweens.add({ targets: e, y: GROUND_Y - 50, yoyo: true, duration: 260, ease: 'Quad.out' });
        e.once('animationcomplete', () => e.play(`${kind}-idle`));
      },
    });

    // Title.
    const t1 = this.add.text(W / 2, 92, 'MEGA CHAD', {
      fontFamily: FONT_TITLE, fontSize: '56px', color: '#ffd34a', stroke: '#1b1f1d', strokeThickness: 12,
    }).setOrigin(0.5).setShadow(6, 6, '#7a3b00', 0, true, true);
    const t2 = this.add.text(W / 2, 160, 'CHAOS', {
      fontFamily: FONT_TITLE, fontSize: '48px', color: '#ff6a3d', stroke: '#1b1f1d', strokeThickness: 12,
    }).setOrigin(0.5).setShadow(6, 6, '#5a1400', 0, true, true);
    t1.setScale(0).setAngle(-8);
    t2.setScale(0).setAngle(6);
    this.tweens.add({ targets: t1, scale: 1, angle: -3, duration: 600, ease: 'Back.out' });
    this.tweens.add({ targets: t2, scale: 1, angle: 2, duration: 600, delay: 200, ease: 'Back.out' });
    this.tweens.add({ targets: [t1, t2], y: '+=6', yoyo: true, repeat: -1, duration: 1400, ease: 'Sine.inOut', delay: 800 });
    this.add.text(W / 2, 212, 'He never skipped leg day. The forest is NOT ready.', {
      fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '20px', color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 5,
    }).setOrigin(0.5);

    const touch = this.sys.game.device.input.touch;
    const start = this.add.text(W / 2, 268, touch ? 'TAP TO START' : 'PRESS ENTER TO START', {
      fontFamily: FONT_TITLE, fontSize: '18px', color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 7,
    }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.25, yoyo: true, repeat: -1, duration: 520 });

    const stats = this.add.text(W / 2, 306, '', {
      fontFamily: FONT_TITLE, fontSize: '10px', color: '#cfe8d6', stroke: '#1b1f1d', strokeThickness: 4, align: 'center',
    }).setOrigin(0.5);
    const board = this.add.text(W - 20, 20, '', {
      fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '16px', color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 4, align: 'right',
    }).setOrigin(1, 0);
    void fetchInit().then((init) => {
      if (!this.scene.isActive()) return;
      stats.setText(`BEST ${init.stats.best}   TOTAL KOs ${init.stats.totalKills}   WINS ${init.stats.wins}`);
      if (init.leaderboard.length) {
        board.setText(['TOP CHADS', ...init.leaderboard.slice(0, 5).map((e, i) => `${i + 1}. ${e.name}  ${e.score}`)].join('\n'));
      }
    });

    // Phase select for phases already reached.
    const reached = readReached();
    if (reached > 0) {
      const labels = PHASES.map((_, i) => String(i + 1)).slice(0, reached + 1);
      const sel = this.add.text(20, 20, `PHASE SELECT: ${labels.join(" ")}  (4-5 = LEVEL 2)`, {
        fontFamily: FONT_TITLE, fontSize: '10px', color: '#ffe14d', stroke: '#1b1f1d', strokeThickness: 4,
      });
      void sel;
      labels.forEach((l, i) => {
        this.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][i]}`, () => this.begin(Number(l) - 1));
      });
    }
    this.input.keyboard?.on('keydown-ENTER', () => this.begin(0));
    this.input.keyboard?.on('keydown-Z', () => this.begin(0));
    this.input.keyboard?.on('keydown-SPACE', () => this.begin(0));
    // A tap on the title opens the card; on the card only PLAY NOW starts.
    this.input.on('pointerdown', () => {
      if (!this.howTo) this.begin(0);
    });
  }

  override update(_t: number, dt: number): void {
    this.bg.tilePositionX += dt * 0.006;
  }

  /** First input opens the How to Play card; PLAY NOW on the card starts the run. */
  private begin(phase: number): void {
    if (this.starting) return;
    if (!this.howTo) {
      this.showHowTo(phase);
      return;
    }
    if (!this.howToReady) return;
    this.starting = true;
    // A new run is only marked as cheated if a cheat is still switched on.
    const cheats = this.registry.get('cheats') as { mightchad: boolean; allofone: boolean; used: boolean } | undefined;
    if (cheats) cheats.used = cheats.mightchad || cheats.allofone;
    sfx.unlock();
    sfx.fanfare();
    this.cameras.main.fadeOut(450, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      const data: PlayData = { phase, score: 0, kills: 0, cash: 0, elapsedMs: 0 };
      this.scene.start('Play', data);
    });
  }

  private showHowTo(phase: number): void {
    this.pickedPhase = phase;
    sfx.unlock();
    sfx.pickup();
    const touch = this.sys.game.device.input.touch;
    const card = this.add.container(W / 2, H / 2).setDepth(100);
    this.howTo = card;
    const dim = this.add.rectangle(0, 0, W, H, 0x000000, 0.65).setInteractive();
    const bg = this.add.nineslice(0, 0, 'obj/dialogue-box', undefined, 660, 440, 6, 6, 6, 6).setOrigin(0.5);
    card.add([dim, bg]);
    card.add(this.add.text(0, -186, 'HOW TO PLAY', {
      fontFamily: FONT_TITLE, fontSize: '22px', color: '#ffd34a', stroke: '#1b1f1d', strokeThickness: 6,
    }).setOrigin(0.5));
    card.add(this.add.text(0, -150, 'Smash through 3 forests, then beat Dark Giga Chad.', {
      fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '18px', color: '#cfe8d6',
    }).setOrigin(0.5));

    const rows: [string, string][] = touch
      ? [
          ['◀ ▶', 'Move'],
          ['▲ LIFT', 'Jump, or lift a crate'],
          ['RUN', 'Sprint (uses power)'],
          ['Z / X', 'Punch / kick. Hold for a power move'],
          ['LEG DAY', 'Hold for the Leg Day quake leap'],
          ['S FLEX', 'Stun nearby enemies'],
        ]
      : [
          ['ARROWS', 'Move. UP: jump, or lift a crate'],
          ['C + ARROW', 'Sprint (uses power)'],
          ['Z  /  X', 'Punch / kick. Hold for a power move'],
          ['SPACE', 'Tap: jump. Hold: Leg Day quake leap'],
          ['S', 'Flex: stun nearby enemies'],
          ['P  /  H', 'Pause / show controls'],
        ];
    rows.forEach(([k, v], i) => {
      const y = -108 + i * 34;
      card.add(this.add.text(-280, y, k, { fontFamily: FONT_TITLE, fontSize: '12px', color: '#ffe14d' }).setOrigin(0, 0.5));
      card.add(this.add.text(-110, y, v, { fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '19px', color: '#ffffff' }).setOrigin(0, 0.5));
    });
    card.add(this.add.text(0, 102, 'Every move costs power. Eat rice and bananas to refill.', {
      fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '17px', color: '#ffb36b',
    }).setOrigin(0.5));

    const btn = this.add.container(0, 162);
    const btnBg = this.add.rectangle(0, 0, 260, 56, 0xff6a3d).setStrokeStyle(4, 0x1b1f1d).setInteractive({ useHandCursor: true });
    const btnText = this.add.text(0, 0, 'PLAY NOW', {
      fontFamily: FONT_TITLE, fontSize: '20px', color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 6,
    }).setOrigin(0.5);
    btn.add([btnBg, btnText]);
    card.add(btn);
    this.tweens.add({ targets: btn, scale: 1.06, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.inOut' });
    btnBg.on('pointerover', () => btnBg.setFillStyle(0xffd34a));
    btnBg.on('pointerout', () => btnBg.setFillStyle(0xff6a3d));
    btnBg.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.begin(this.pickedPhase);
    });
    if (!touch) {
      card.add(this.add.text(0, 202, 'or press ENTER', { fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '15px', color: '#cfe8d6' }).setOrigin(0.5));
    }

    card.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 220, ease: 'Back.out' });
    // Ignore the click/key that opened the card, so it does not instantly start.
    this.time.delayedCall(250, () => (this.howToReady = true));
  }
}
