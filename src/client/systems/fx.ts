import * as Phaser from 'phaser';
import { FONT_BODY, FONT_TITLE, GROUND_Y } from '../config';
import { sfx } from './sfx';

/** One-shot visual effects shared by the play scene and its entities. */
export class Fx {
  constructor(private scene: Phaser.Scene) {}

  private oneShot(x: number, y: number, key: string, anim: string, scale: number, depth: number, originY = 0.5) {
    const s = this.scene.add.sprite(x, y, key, 0).setScale(scale).setDepth(depth).setOrigin(0.5, originY);
    s.play(anim);
    s.once('animationcomplete', () => s.destroy());
    return s;
  }

  spark(x: number, y: number, scale = 1): void {
    this.oneShot(x, y, 'fx/spark', 'fx-spark', 1.6 * scale, 45).setRotation(Math.random() * Math.PI);
  }

  dust(x: number, y: number, scale = 1): void {
    this.oneShot(x, y + 2, 'fx/dust', 'fx-dust', 1.4 * scale, 18, 1).setFlipX(Math.random() < 0.5);
  }

  /** Rising vapor that plays after any character dies. */
  vapor(x: number, y: number, scale = 1.3): void {
    this.oneShot(x, y + 10, 'fx/vapor', 'fx-vapor', scale * 1.6, 44, 1);
    this.scene.time.delayedCall(140, () => this.oneShot(x - 26 * scale, y + 6, 'fx/vapor', 'fx-vapor', scale, 43, 1));
    this.scene.time.delayedCall(260, () => this.oneShot(x + 28 * scale, y + 6, 'fx/vapor', 'fx-vapor', scale * 1.1, 43, 1));
    sfx.vapor();
  }

  flash(target: Phaser.GameObjects.Sprite, color: number): void {
    target.setTint(color).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(110, () => {
      if (target.active) target.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    });
  }

  floatText(x: number, y: number, text: string, color: string, size = 14): void {
    const t = this.scene.add.text(x, y, text, {
      fontFamily: FONT_TITLE,
      fontSize: `${size}px`,
      color,
      stroke: '#1b1f1d',
      strokeThickness: 5,
    }).setOrigin(0.5).setDepth(60);
    this.scene.tweens.add({
      targets: t,
      y: y - 46,
      alpha: { from: 1, to: 0 },
      duration: 900,
      ease: 'Cubic.out',
      onComplete: () => t.destroy(),
    });
  }

  /** Small speech bubble above an enemy. */
  shout(x: number, y: number, text: string): void {
    const t = this.scene.add.text(x, y, text, {
      fontFamily: FONT_BODY, letterSpacing: 1,
      fontSize: '16px',
      color: '#1b1f1d',
      backgroundColor: '#fffbe9',
      padding: { x: 6, y: 3 },
    }).setOrigin(0.5, 1).setDepth(58);
    t.setScale(0.2);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.out' });
    this.scene.tweens.add({
      targets: t,
      alpha: 0,
      y: y - 16,
      delay: 1500,
      duration: 400,
      onComplete: () => t.destroy(),
    });
  }

  /** Red target ring under the hero before the boss stomps. */
  warning(x: number): void {
    const ring = this.scene.add.ellipse(x, GROUND_Y + 2, 150, 26).setStrokeStyle(4, 0xff3355).setDepth(8);
    const mark = this.scene.add.text(x, GROUND_Y - 200, '!', {
      fontFamily: FONT_TITLE,
      fontSize: '40px',
      color: '#ff3355',
      stroke: '#1b1f1d',
      strokeThickness: 8,
    }).setOrigin(0.5).setDepth(60);
    this.scene.tweens.add({ targets: ring, scaleX: { from: 1.4, to: 0.8 }, alpha: { from: 1, to: 0.2 }, yoyo: true, repeat: 2, duration: 260 });
    this.scene.tweens.add({ targets: mark, y: GROUND_Y - 230, yoyo: true, repeat: 2, duration: 260 });
    this.scene.time.delayedCall(1600, () => {
      ring.destroy();
      mark.destroy();
    });
  }

  debris(x: number, y: number, color: number, count = 10): void {
    const p = this.scene.add.particles(x, y, 'px', {
      speed: { min: 120, max: 320 },
      angle: { min: 200, max: 340 },
      gravityY: 900,
      scale: { min: 1, max: 2.2 },
      lifespan: 900,
      tint: color,
      emitting: false,
    }).setDepth(30);
    p.explode(count);
    this.scene.time.delayedCall(1000, () => p.destroy());
  }
}
