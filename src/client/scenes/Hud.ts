import * as Phaser from 'phaser';
import { FONT_BODY, FONT_TITLE, H, W } from '../config';
import { SPEAKER_INFO, type ScriptLine, type Speaker } from '../data/script';
import type { Action } from '../systems/controls';
import { createCheatBuffer } from '../systems/cheats';
import { sfx } from '../systems/sfx';
import type { PlayScene } from './Play';

type Line = {
  who: Speaker;
  text: string;
  blocking: boolean;
  onShow?: (() => void) | undefined;
  onDone?: (() => void) | undefined;
};

export class HudScene extends Phaser.Scene {
  private play!: PlayScene;
  private g!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private phaseText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private bossName!: Phaser.GameObjects.Text;
  private bossVisible = false;
  private shownHp = 100;
  private shownBoss = 100;

  // dialogue
  private box!: Phaser.GameObjects.Container;
  private portrait!: Phaser.GameObjects.Image;
  private nameText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private queue: Line[] = [];
  private current: Line | null = null;
  private typed = 0;
  private holdUntil = 0;
  private dialogueY = 128;

  // overlays
  private pauseLayer!: Phaser.GameObjects.Container;
  private help: Phaser.GameObjects.Container | null = null;
  private touch = false;
  /** Touch RUN is a toggle: tap once to keep sprinting, tap again to walk. */
  private runOn = false;
  private bossBarY = H - 34;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.play = this.scene.get('Play') as PlayScene;
    this.touch = this.sys.game.device.input.touch;
    if (this.touch) {
      this.bossBarY = 74;
      this.dialogueY = 170;
    }
    this.queue = [];
    this.current = null;
    this.runOn = false;
    this.bossVisible = false;
    this.g = this.add.graphics();

    // Portrait frame + bars (drawn each frame in update()).
    this.add.image(42, 40, 'profile/chad-revealed').setDisplaySize(60, 60);
    this.add.text(84, 12, 'HP', { fontFamily: FONT_TITLE, fontSize: '10px', color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 4 });
    this.add.text(84, 42, 'PWR', { fontFamily: FONT_TITLE, fontSize: '8px', color: '#ffe14d', stroke: '#1b1f1d', strokeThickness: 4 });

    const style = { fontFamily: FONT_TITLE, color: '#ffffff', stroke: '#1b1f1d', strokeThickness: 6 };
    this.scoreText = this.add.text(W - 16, 12, '', { ...style, fontSize: '16px' }).setOrigin(1, 0);
    this.infoText = this.add.text(W - 16, 38, '', { ...style, fontSize: '10px', color: '#cfe8d6', strokeThickness: 4 }).setOrigin(1, 0);
    this.phaseText = this.add.text(84, 60, '', { ...style, fontSize: '8px', color: '#cfe8d6', strokeThickness: 4 }).setOrigin(0, 0);
    this.comboText = this.add.text(W - 20, 150, '', { ...style, fontSize: '18px', color: '#ffd34a' }).setOrigin(1, 0).setAlpha(0);
    this.bossName = this.add.text(W / 2, this.bossBarY - 22, 'DARK GIGA CHAD', { ...style, fontSize: '12px', color: '#e2b6ff', strokeThickness: 5 })
      .setOrigin(0.5).setVisible(false);

    this.buildDialogue();
    this.buildPause();
    if (this.touch) this.buildTouchPad();

    const ev = this.play.events;
    const onSay = (who: Speaker, text: string) => this.enqueue({ who, text, blocking: false });
    const onScript = (lines: ScriptLine[], blocking: boolean, onLine?: (l: ScriptLine, i: number) => void, onDone?: () => void) =>
      this.runScript(lines, blocking, onLine, onDone);
    const onBanner = (title: string, sub: string, hint: string) => this.banner(title, sub, hint);
    const onCombo = (n: number) => this.showCombo(n);
    const onBossBar = (v: boolean, name?: string) => {
      this.bossVisible = v;
      this.bossName.setVisible(v);
      if (name) this.bossName.setText(name);
    };
    const onToast = (t: string) => this.toast(t);
    ev.on('say', onSay);
    ev.on('script', onScript);
    ev.on('banner', onBanner);
    ev.on('combo', onCombo);
    ev.on('bossbar', onBossBar);
    ev.on('toast', onToast);
    this.events.once('shutdown', () => {
      ev.off('say', onSay);
      ev.off('script', onScript);
      ev.off('banner', onBanner);
      ev.off('combo', onCombo);
      ev.off('bossbar', onBossBar);
      ev.off('toast', onToast);
    });

    const kb = this.input.keyboard;
    kb?.on('keydown-P', () => this.togglePause());
    kb?.on('keydown-ESC', () => this.togglePause());
    // M / H are ignored while paused so cheat codes can be typed there safely.
    kb?.on('keydown-M', () => {
      if (!this.scene.isPaused('Play')) this.toast(sfx.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
    });
    kb?.on('keydown-H', () => {
      if (this.scene.isPaused('Play')) return;
      if (this.help) this.hideHelp();
      else this.showHelp();
    });
    const cheat = createCheatBuffer((code) => this.play.toggleCheat(code));
    kb?.on('keydown', (e: KeyboardEvent) => cheat(e.key));
    const advance = () => this.advance();
    kb?.on('keydown-ENTER', advance);
    kb?.on('keydown-Z', advance);
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      sfx.unlock();
      if (!over.length) advance();
    });
  }

  // ------------------------------------------------------------ dialogue

  private buildDialogue(): void {
    const bw = 600;
    const bh = 92;
    const bg = this.add.nineslice(0, 0, 'obj/dialogue-box', undefined, bw, bh, 6, 6, 6, 6).setAlpha(0.96);
    const frame = this.add.rectangle(-bw / 2 + 50, 0, 76, 76, 0x1b1f1d).setStrokeStyle(3, 0xd9d9d9);
    this.portrait = this.add.image(-bw / 2 + 50, 0, 'profile/chad-revealed').setDisplaySize(70, 70);
    this.nameText = this.add.text(-bw / 2 + 100, -bh / 2 + 10, '', { fontFamily: FONT_TITLE, fontSize: '11px', color: '#ffcf4a' });
    this.bodyText = this.add.text(-bw / 2 + 100, -bh / 2 + 28, '', {
      fontFamily: FONT_BODY, letterSpacing: 1,
      fontSize: '18px',
      color: '#fafafa',
      wordWrap: { width: bw - 118 },
      lineSpacing: 2,
    });
    this.prompt = this.add.text(bw / 2 - 14, bh / 2 - 10, '▼', { fontFamily: FONT_TITLE, fontSize: '10px', color: '#ffcf4a' }).setOrigin(1, 1);
    this.tweens.add({ targets: this.prompt, y: '+=4', yoyo: true, repeat: -1, duration: 300 });
    this.box = this.add.container(W / 2, this.dialogueY, [bg, frame, this.portrait, this.nameText, this.bodyText, this.prompt])
      .setVisible(false).setDepth(50);
  }

  private enqueue(line: Line): void {
    if (this.current?.blocking || this.queue.some((l) => l.blocking)) {
      if (!line.blocking) return; // the cutscene owns the box
    }
    if (!line.blocking) {
      // keep chatter fresh: only one waiting line
      this.queue = this.queue.filter((l) => l.blocking).concat(line).slice(-2);
    } else this.queue.push(line);
    if (!this.current) this.nextLine();
  }

  private runScript(lines: ScriptLine[], blocking: boolean, onLine?: (l: ScriptLine, i: number) => void, onDone?: () => void): void {
    const entries: Line[] = lines.map((l, i) => ({
      who: l.who,
      text: l.text,
      blocking,
      onShow: onLine ? () => onLine(l, i) : undefined,
      onDone: i === lines.length - 1 ? onDone : undefined,
    }));
    // A cutscene owns the box; non-blocking exchanges never interrupt it.
    if (!blocking && (this.current?.blocking || this.queue.some((l) => l.blocking))) {
      onDone?.();
      return;
    }
    this.queue = entries;
    this.current = null;
    this.nextLine();
  }

  private nextLine(): void {
    const line = this.queue.shift() ?? null;
    this.current = line;
    if (!line) {
      this.tweens.add({ targets: this.box, alpha: 0, y: this.dialogueY - 10, duration: 180, onComplete: () => this.box.setVisible(false) });
      return;
    }
    const info = SPEAKER_INFO[line.who];
    this.portrait.setTexture(info.profile).setDisplaySize(70, 70);
    this.nameText.setText(info.name).setColor(info.color);
    this.bodyText.setText('');
    this.prompt.setVisible(line.blocking);
    this.typed = 0;
    this.holdUntil = 0;
    if (!this.box.visible || this.box.alpha < 1) {
      this.box.setVisible(true).setAlpha(0).setY(this.dialogueY - 10);
      this.tweens.add({ targets: this.box, alpha: 1, y: this.dialogueY, duration: 160 });
    }
    // shake portrait for the boss
    if (line.who === 'boss') this.tweens.add({ targets: this.portrait, x: this.portrait.x + 3, yoyo: true, repeat: 3, duration: 40 });
    line.onShow?.();
  }

  private advance(): void {
    const line = this.current;
    if (!line || !line.blocking) return;
    if (this.typed < line.text.length) {
      this.typed = line.text.length;
      this.bodyText.setText(line.text);
      return;
    }
    this.finishLine();
  }

  private finishLine(): void {
    const done = this.current?.onDone;
    this.nextLine();
    done?.();
  }

  private updateDialogue(now: number, dt: number): void {
    const line = this.current;
    if (!line) return;
    if (this.typed < line.text.length) {
      const before = Math.floor(this.typed);
      this.typed = Math.min(line.text.length, this.typed + dt * 0.055);
      const after = Math.floor(this.typed);
      if (after !== before) {
        this.bodyText.setText(line.text.slice(0, after));
        if (after % 3 === 0) {
          if (line.who === 'boss') sfx.bossBlip();
          else sfx.blip();
        }
      }
      if (this.typed >= line.text.length) this.holdUntil = now + (line.blocking ? 6000 : Math.max(2200, line.text.length * 45));
      return;
    }
    if (now > this.holdUntil) this.finishLine();
  }

  // -------------------------------------------------------------- update

  override update(time: number, delta: number): void {
    const hero = this.play.hero;
    if (!hero) return;
    this.updateDialogue(time, delta);
    this.shownHp = Phaser.Math.Linear(this.shownHp, hero.hp, 0.08);
    const g = this.g;
    g.clear();
    // portrait frame
    g.lineStyle(3, 0xffcf4a).strokeRect(11, 9, 62, 62);
    // HP bar
    this.bar(g, 112, 12, 230, 16, hero.hp / 100, this.shownHp / 100, hero.hp > 30 ? 0xe43b44 : (Math.floor(time / 200) % 2 ? 0xff2d3a : 0xff9aa0));
    // Power/stamina bar
    this.bar(g, 112, 40, 180, 10, hero.stamina / 100, hero.stamina / 100, 0xffd23f);
    // power thresholds markers
    g.fillStyle(0x1b1f1d, 0.8);
    for (const mark of [12, 22, 30]) g.fillRect(112 + (180 * mark) / 100, 40, 2, 10);

    const p = this.play;
    const secs = Math.floor(p.elapsedMs / 1000);
    this.scoreText.setText(`SCORE ${String(p.score).padStart(7, '0')}`);
    this.infoText.setText(`$${p.cash}  KO ${p.kills}  ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
    const c = p.cheats;
    const badges = [c.mightchad ? 'MIGHTCHAD' : '', c.allofone ? 'ALLOFONE x10' : ''].filter(Boolean).join(' + ');
    this.phaseText.setText(`LV${p.phaseDef.level}-${p.phaseDef.stage}: ${p.phaseDef.name} [${p.phaseDef.difficulty}]${badges ? '   CHEAT: ' + badges : ''}`);
    this.phaseText.setColor(badges ? '#ffd34a' : '#cfe8d6');

    if (this.bossVisible) {
      this.shownBoss = Phaser.Math.Linear(this.shownBoss, p.bossHp, 0.05);
      const bw = 560;
      const bx = (W - bw) / 2;
      this.bar(g, bx, this.bossBarY - 8, bw, 18, p.bossHp / 100, this.shownBoss / 100, 0x9b45e0, 0x2a0f3d);
      g.fillStyle(0x1b1f1d, 1);
      for (let i = 1; i < 10; i++) g.fillRect(bx + (bw * i) / 10, this.bossBarY - 8, 2, 18);
    }
  }

  private bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, value: number, trail: number, color: number, back = 0x3b2233): void {
    g.fillStyle(0x1b1f1d, 1).fillRect(x - 3, y - 3, w + 6, h + 6);
    g.fillStyle(back, 1).fillRect(x, y, w, h);
    g.fillStyle(0xffffff, 0.9).fillRect(x, y, w * Phaser.Math.Clamp(trail, 0, 1), h);
    g.fillStyle(color, 1).fillRect(x, y, w * Phaser.Math.Clamp(value, 0, 1), h);
    g.fillStyle(0xffffff, 0.3).fillRect(x, y, w * Phaser.Math.Clamp(value, 0, 1), Math.max(2, h / 4));
  }

  // ------------------------------------------------------------ banners

  private banner(title: string, sub: string, hint: string): void {
    const t = this.add.text(W / 2, 250, title, {
      fontFamily: FONT_TITLE,
      fontSize: '38px',
      color: '#ffd34a',
      stroke: '#1b1f1d',
      strokeThickness: 10,
    }).setOrigin(0.5).setShadow(4, 4, '#7a3b00', 0, true, true);
    const s = this.add.text(W / 2, 296, sub, {
      fontFamily: FONT_TITLE,
      fontSize: '14px',
      color: '#ffffff',
      stroke: '#1b1f1d',
      strokeThickness: 6,
    }).setOrigin(0.5);
    const h = this.add.text(W / 2, 324, hint, {
      fontFamily: FONT_BODY, letterSpacing: 1,
      fontSize: '20px',
      color: '#cfe8d6',
      stroke: '#1b1f1d',
      strokeThickness: 5,
    }).setOrigin(0.5);
    const items = [t, s, h];
    t.setScale(2.4).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 320, ease: 'Back.out' });
    s.setAlpha(0);
    h.setAlpha(0);
    this.tweens.add({ targets: [s, h], alpha: 1, delay: 220, duration: 260 });
    this.tweens.add({
      targets: items,
      alpha: 0,
      y: '-=20',
      delay: 2600,
      duration: 400,
      onComplete: () => items.forEach((i) => i.destroy()),
    });
  }

  private toast(text: string): void {
    const t = this.add.text(W / 2, 330, text, {
      fontFamily: FONT_TITLE,
      fontSize: '12px',
      color: '#ffffff',
      backgroundColor: '#1b1f1dcc',
      padding: { x: 10, y: 8 },
    }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 150, yoyo: true, hold: 1300, onComplete: () => t.destroy() });
  }

  private showCombo(n: number): void {
    if (n < 3) return;
    this.comboText.setText(`${n} HIT COMBO!`).setAlpha(1).setScale(1.4);
    this.tweens.killTweensOf(this.comboText);
    this.tweens.add({ targets: this.comboText, scale: 1, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: this.comboText, alpha: 0, delay: 1800, duration: 400 });
  }

  // -------------------------------------------------------------- help

  private showHelp(): void {
    if (this.help) return;
    const lines = [
      ['ARROWS', 'Move   UP: Jump (or lift a crate)'],
      ['C + ARROW', 'Sprint'],
      ['Z', 'Punch (mash: 4th hit fires a fist)'],
      ['X', 'Kick (mash) / in air: jump kick'],
      ['HOLD Z / X', 'Power punch / power kick'],
      ['SPACE', 'Tap: jump. Hold: LEG DAY leap'],
      ['Z (carrying)', 'Throw the crate'],
      ['S', 'Flex: stun nearby enemies'],
      ['P  M  H', 'Pause  Mute  This help'],
    ];
    const panel = this.add.container(W - 320, 232);
    const bg = this.add.nineslice(0, 0, 'obj/dialogue-box', undefined, 600, 236, 6, 6, 6, 6).setAlpha(0.9).setOrigin(0.5);
    panel.add(bg);
    panel.add(this.add.text(0, -100, 'HOW TO PLAY', { fontFamily: FONT_TITLE, fontSize: '12px', color: '#ffcf4a' }).setOrigin(0.5));
    lines.forEach(([k, v], i) => {
      panel.add(this.add.text(-280, -78 + i * 20, k ?? '', { fontFamily: FONT_TITLE, fontSize: '10px', color: '#ffe14d' }));
      panel.add(this.add.text(-130, -82 + i * 20, v ?? '', { fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '17px', color: '#ffffff' }));
    });
    panel.setScale(0.6).setPosition(W - 196, 300).setAlpha(0);
    this.tweens.add({ targets: panel, alpha: 1, duration: 300 });
    this.help = panel;
    this.time.delayedCall(14000, () => this.hideHelp());
  }

  private hideHelp(): void {
    const h = this.help;
    if (!h) return;
    this.help = null;
    this.tweens.add({ targets: h, alpha: 0, duration: 300, onComplete: () => h.destroy() });
  }

  // ------------------------------------------------------------- pause

  private buildPause(): void {
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x0b0f0d, 0.72);
    const title = this.add.text(W / 2, H / 2 - 40, 'PAUSED', { fontFamily: FONT_TITLE, fontSize: '36px', color: '#ffd34a', stroke: '#1b1f1d', strokeThickness: 8 }).setOrigin(0.5);
    const sub = this.add.text(W / 2, H / 2 + 20, 'P / ESC / TAP to resume\nM to mute', { fontFamily: FONT_BODY, letterSpacing: 1, fontSize: '20px', color: '#ffffff', align: 'center' }).setOrigin(0.5);
    this.pauseLayer = this.add.container(0, 0, [shade, title, sub]).setDepth(100).setVisible(false);
    shade.setInteractive().on('pointerdown', () => this.togglePause());
    if (this.touch) {
      const btn = this.add.text(W - 16, 60, 'II', { fontFamily: FONT_TITLE, fontSize: '16px', color: '#ffffff', backgroundColor: '#1b1f1d99', padding: { x: 10, y: 8 } })
        .setOrigin(1, 0).setInteractive().setDepth(90);
      btn.on('pointerdown', () => this.togglePause());
    }
  }

  private togglePause(): void {
    const play = this.scene.get('Play');
    if (!play) return;
    if (this.scene.isPaused('Play')) {
      this.scene.resume('Play');
      this.pauseLayer.setVisible(false);
      if (this.runOn) this.play.controls.setVirtual('sprint', true);
    } else if (this.scene.isActive('Play')) {
      this.scene.pause('Play');
      this.play.controls.clearVirtual();
      this.pauseLayer.setVisible(true);
    }
  }

  // ---------------------------------------------------------- touch pad

  private buildTouchPad(): void {
    this.input.addPointer(4);
    const IDLE = 0x10201a;
    // Each button: dark disc, coloured ring, big glyph and a small caption under it.
    const make = (x: number, y: number, r: number, glyph: string, caption: string, action: Action, color = 0xffffff) => {
      const ring = Phaser.Display.Color.IntegerToColor(color).rgba;
      const c = this.add.circle(0, 0, r, IDLE, 0.5).setStrokeStyle(4, color, 0.9);
      const text = { fontFamily: FONT_TITLE, color: '#ffffff', stroke: '#10201a', strokeThickness: 5, align: 'center' };
      const g = this.add.text(0, caption ? -8 : 0, glyph, { ...text, fontSize: caption ? '20px' : '24px' }).setOrigin(0.5);
      const parts: Phaser.GameObjects.GameObject[] = [c, g];
      if (caption) {
        parts.push(this.add.text(0, 16, caption, { ...text, fontSize: caption.length > 5 ? '8px' : '10px', color: ring, strokeThickness: 4 }).setOrigin(0.5));
      }
      const btn = this.add.container(x, y, parts).setDepth(80);
      // Hit area a little larger than the disc so fast thumbs still land.
      c.setInteractive(new Phaser.Geom.Circle(r, r, r + 12), Phaser.Geom.Circle.Contains);
      const press = () => {
        sfx.unlock();
        this.play.controls.setVirtual(action, true);
        c.setFillStyle(color, 0.55);
        btn.setScale(0.92);
        if (action === 'punch') this.advance();
      };
      const release = () => {
        this.play.controls.setVirtual(action, false);
        c.setFillStyle(IDLE, 0.5);
        btn.setScale(1);
      };
      if (action === 'sprint') {
        // Holding RUN and an arrow at once is awkward on glass, so RUN toggles.
        c.on('pointerdown', () => {
          this.runOn = !this.runOn;
          if (this.runOn) press();
          else release();
          btn.setScale(1);
        });
        return;
      }
      c.on('pointerdown', press);
      c.on('pointerup', release);
      c.on('pointerout', release);
    };
    // Left thumb: arrow-key cross. ▲ sits between ◀ and ▶; RUN beside ▶ is a toggle.
    make(76, H - 80, 46, '◀', '', 'left');
    make(196, H - 80, 46, '▶', '', 'right');
    make(136, H - 178, 42, '▲', 'LIFT', 'up');
    make(286, H - 64, 32, '»', 'RUN', 'sprint', 0x9be89b);
    // Right thumb: fight. Punch sits where the thumb rests.
    make(W - 84, H - 84, 50, 'Z', 'PUNCH', 'punch', 0xffd34a);
    make(W - 202, H - 84, 44, 'X', 'KICK', 'kick', 0x6ee7ff);
    make(W - 84, H - 200, 42, '▼', 'LEG DAY', 'legday', 0xff8a3d);
    make(W - 202, H - 200, 40, 'S', 'FLEX', 'flex', 0xd59bff);
  }
}
