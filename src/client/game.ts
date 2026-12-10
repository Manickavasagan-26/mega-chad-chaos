import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import * as Phaser from 'phaser';
import { H, W } from './config';
import { Preloader } from './scenes/Preloader';
import { TitleScene } from './scenes/Title';
import { PlayScene } from './scenes/Play';
import { HudScene } from './scenes/Hud';
import { EndScene } from './scenes/End';
import { sfx } from './systems/sfx';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#10201a',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: W,
    height: H,
  },
  physics: {
    default: 'arcade',
    // fixedStep off: physics steps once per rendered frame, so Chad moves smoothly on
    // 120/144 Hz screens instead of every other frame (which made him shake).
    arcade: { gravity: { x: 0, y: 1900 }, debug: false, fixedStep: false },
  },
  input: { activePointers: 5 },
  scene: [Preloader, TitleScene, PlayScene, HudScene, EndScene],
};

async function boot(): Promise<void> {
  // Make sure the pixel fonts are ready before Phaser rasterises any text.
  try {
    await Promise.all([
      document.fonts.load('16px "Press Start 2P"'),
      document.fonts.load('16px "Pixelify Sans"'),
    ]);
  } catch {
    // fonts are cosmetic; continue with fallbacks
  }
  const game = new Phaser.Game(config);
  if (import.meta.env.DEV) (window as unknown as { __mcc: Phaser.Game }).__mcc = game;
  const unlock = () => sfx.unlock();
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
  // Keep arrow keys / space from scrolling the Reddit page around the iframe.
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  });
}

void boot();
