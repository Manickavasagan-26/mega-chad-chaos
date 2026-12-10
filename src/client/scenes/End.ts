import * as Phaser from 'phaser';
import { FONT_BODY, FONT_TITLE, GROUND_Y, H, PHASES, W, isMountain } from '../config';
import { submitRun } from '../systems/api';
import { sfx } from '../systems/sfx';
import type { PlayData } from './Play';

type EndData = {
  won: boolean;
  score: number;
  kills: number;
  cash: number;
  phase: number;
  elapsedMs: number;
  retry: PlayData;
  cheated?: boolean;
};

export class EndScene extends Phaser.Scene {
  private data0!: EndData;
  private leaving = false;

  constructor() {
    super('End');
  }

  init(data: EndData): void {
    this.data0 = data;
    this.leaving = false;
  }

  create(): void {
    const d = this.data0;
    const env = PHASES[d.phase]?.env ?? 'least-jungle';
    this.cameras.main.fadeIn(500);
    // Jungle backdrops are 480x240 pixel art (shown 2x); mountain ones are painted at 540 px.
    const bg = isMountain(env) ? this.add.tileSprite(0, 0, W, H, `env/${env}/bg`) : this.add.tileSprite(0, 0, 480, 240, `env/${env}/bg`).setScale(2);
    bg.setOrigin(0).setTint(d.won ? 0xffffff : 0x8a7a9a);
    this.add.tileSprite(0, GROUND_Y, W / 2, 36, `env/${env}/block`).setOrigin(0).setScale(2);
    this.add.rectangle(W / 2, H / 2, W, H, 0x0b0f0d, 0.45);

    const chad = this.add.sprite(W / 2 - 400, GROUND_Y, 'chad/idle').setOrigin(0.5, 152 / 160).setScale(1.4);
    if (d.won) {
      chad.play('chad-flex');
      this.time.addEvent({ delay: 1400, loop: true, callback: () => chad.play('chad-flex') });
      this.add.particles(W / 2, -10, 'px', {
        x: { min: -W / 2, max: W / 2 },
        speedY: { min: 80, max: 200 },
        speedX: { min: -40, max: 40 },
        rotate: { min: 0, max: 360 },
        scale: { min: 1, max: 2 },
        lifespan: 4000,
        frequency: 40,
        tint: [0xffd34a, 0xff6a3d, 0x6ee7ff, 0x7dff8a, 0xe2b6ff],
      });
      sfx.fanfare();
    } else {
      chad.setTexture('chad/death', 7);
    }

    const title = this.add.text(W / 2, 90, d.won ? 'VICTORY!' : 'K.O.', {
      fontFamily: FONT_TITLE, fontSize: '54px', color: d.won ? '#ffd34a' : '#ff5a5a', stroke: '#1b1f1d', strokeThickness: 12,
    }).setOrigin(0.5).setShadow(6, 6, '#3a1400', 0, true, true).setScale(0);
    this.tweens.add({ targets: title, scale: 1, duration: 500, ease: 'Back.out' });
    const lose = PHASES[d.phase]?.level === 2 ? 'K.O. on a mountain. The goats will never let you forget this.' : 'Even legends need a rest day. Not a long one.';
    this.add.text(W / 2, 150, d.won ? 'The Hunter got hunted. Mountain conquered. Go touch grass, player.' : lose, {
      fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '22px', color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 5,
    }).setOrigin(0.5);

    if (d.won) {
      this.add.text(W / 2, 182, 'LEVEL 3 only gets made if this game HITS. Upvote + comment!', {
        fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '18px', color: '#ffd34a', stroke: '#1b1f1d', strokeThickness: 5,
      }).setOrigin(0.5);
    }

    const secs = Math.floor(d.elapsedMs / 1000);
    const lines = [
      `SCORE   ${d.score}`,
      `KOs     ${d.kills}`,
      `CASH    $${d.cash}`,
      `LEVEL   ${PHASES[d.phase]?.level ?? 1}-${PHASES[d.phase]?.stage ?? 1}`,
      `TIME    ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
    ];
    this.add.text(W / 2 - 120, 214, lines.join('\n'), {
      fontFamily: FONT_TITLE, fontSize: '14px', color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 5, lineSpacing: 10,
    });
    const status = this.add.text(W / 2 + 150, 214, 'Saving run...', {
      fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '18px', color: '#cfe8d6', stroke: '#1b1f1d', strokeThickness: 4,
    });
    if (d.cheated) {
      status.setText(['CHEATS USED', 'Score not posted.', 'Chad saw that.'].join('\n')).setColor('#ffd34a');
    } else void submitRun({ score: d.score, kills: d.kills, phase: d.phase, won: d.won, timeMs: d.elapsedMs }).then((res) => {
      if (!this.scene.isActive()) return;
      const top = res.leaderboard.filter((e) => e.score > 0).slice(0, 5).map((e, i) => `${i + 1}. ${e.name}  ${e.score}`);
      status.setText([res.newBest ? 'NEW PERSONAL BEST!' : `Best: ${res.stats.best}`, `Lifetime KOs: ${res.stats.totalKills}`, '', 'TOP CHADS', ...top].join('\n'));
      if (res.newBest) status.setColor('#ffd34a');
    });

    // Buttons.
    const buttons: { label: string; act: () => void }[] = [];
    if (!d.won) buttons.push({ label: `RETRY PHASE ${d.phase + 1}`, act: () => this.go('Play', d.retry) });
    buttons.push({ label: d.won ? 'PLAY AGAIN' : 'RESTART', act: () => this.go('Play', { phase: 0, score: 0, kills: 0, cash: 0, elapsedMs: 0 }) });
    buttons.push({ label: 'TITLE', act: () => this.go('Title') });
    buttons.forEach((b, i) => {
      const x = W / 2 + (i - (buttons.length - 1) / 2) * 250;
      const btn = this.add.text(x, H - 110, b.label, {
        fontFamily: FONT_TITLE, fontSize: '13px', color: i === 0 ? '#1b1f1d' : '#ffffff',
        backgroundColor: i === 0 ? '#ffd34a' : '#1b1f1dcc', padding: { x: 14, y: 12 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      btn.on('pointerover', () => btn.setScale(1.08));
      btn.on('pointerout', () => btn.setScale(1));
      btn.on('pointerdown', () => b.act());
    });
    this.add.text(W / 2, H - 60, 'ENTER: first option', { fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '16px', color: '#cfe8d6' }).setOrigin(0.5);
    this.input.keyboard?.on('keydown-ENTER', () => buttons[0]?.act());
  }

  private go(scene: string, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    // A fresh attempt only counts as cheated if a cheat is still on.
    const cheats = this.registry.get('cheats') as { mightchad: boolean; allofone: boolean; used: boolean } | undefined;
    if (cheats) cheats.used = cheats.mightchad || cheats.allofone;
    sfx.unlock();
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene, data));
  }
}
