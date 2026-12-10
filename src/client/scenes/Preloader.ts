import * as Phaser from 'phaser';
import { FONT_TITLE, H, W } from '../config';
import { createAnims, preloadAll } from '../systems/assets';

export class Preloader extends Phaser.Scene {
  constructor() {
    super('Preloader');
  }

  init(): void {
    this.cameras.main.setBackgroundColor('#10201a');
    const title = this.add.text(W / 2, H / 2 - 60, 'MEGA CHAD CHAOS', {
      fontFamily: FONT_TITLE,
      fontSize: '28px',
      color: '#ffd34a',
      stroke: '#1b1f1d',
      strokeThickness: 8,
    }).setOrigin(0.5);
    const tip = this.add.text(W / 2, H / 2 + 60, 'Loading the gains...', {
      fontFamily: FONT_TITLE,
      fontSize: '10px',
      color: '#cfe8d6',
    }).setOrigin(0.5);
    const frame = this.add.rectangle(W / 2, H / 2 + 10, 420, 26).setStrokeStyle(3, 0xffd34a);
    const bar = this.add.rectangle(W / 2 - 205, H / 2 + 10, 4, 16, 0xffd34a).setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => {
      bar.width = 4 + 406 * p;
    });
    void title;
    void tip;
    void frame;
  }

  preload(): void {
    preloadAll(this);
  }

  create(): void {
    createAnims(this);
    this.scene.start('Title');
  }
}
