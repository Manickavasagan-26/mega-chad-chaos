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

/**
 * Register the service worker (src/sw/sw.js) so game files are stored on the device.
 * On a first visit, wait briefly until it controls the page, so this visit's downloads get stored too.
 * Returns true when this visit already had the worker, i.e. files come from the device.
 */
async function setupOfflineCache(): Promise<boolean> {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return false;
  const returning = !!navigator.serviceWorker.controller;
  try {
    await navigator.serviceWorker.register('./sw.js');
    if (!navigator.serviceWorker.controller) {
      await Promise.race([
        new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    }
  } catch {
    // no worker: the game still works, it just downloads every visit
  }
  return returning;
}

async function boot(): Promise<void> {
  // Make sure the pixel fonts are ready before Phaser rasterises any text.
  const [returning] = await Promise.all([
    setupOfflineCache(),
    Promise.all([
      document.fonts.load('16px "Press Start 2P"'),
      document.fonts.load('16px "Pixelify Sans"'),
    ]).catch(() => {
      // fonts are cosmetic; continue with fallbacks
    }),
  ]);
  const hint = document.querySelector<HTMLElement>('[data-hint]');
  if (hint) {
    hint.textContent = returning
      ? '⚡ Game saved on your device: it loads fast and even works offline.'
      : 'First visit: the game downloads once and is saved on your device, so next time it loads fast.';
  }
  const game = new Phaser.Game(config);
  if (import.meta.env.DEV) (window as unknown as { __mcc: Phaser.Game }).__mcc = game;
  const unlock = () => sfx.unlock();
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
  // Keep arrow keys / space from scrolling the page.
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  });
  setupPage();
}

/** Landing-page extras around the canvas: fullscreen button and live GitHub star count. */
function setupPage(): void {
  const app = document.getElementById('app');
  const touch = window.matchMedia('(pointer: coarse)');
  // Phones play sideways: full screen, then lock to landscape where the browser allows it.
  const playLandscape = async () => {
    try {
      if (!document.fullscreenElement) await app?.requestFullscreen?.();
    } catch {
      /* iPhone Safari has no element fullscreen; the rotate prompt stays until the phone turns. */
    }
    try {
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    } catch {
      /* lock is only allowed in fullscreen on some browsers */
    }
  };
  document.querySelector('[data-landscape]')?.addEventListener('click', () => void playLandscape());
  document.querySelector('[data-fullscreen]')?.addEventListener('click', () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (touch.matches) void playLandscape();
    else void app?.requestFullscreen?.();
  });
  // Turned sideways without fullscreen: bring the whole game into view.
  window.matchMedia('(orientation: landscape) and (pointer: coarse)').addEventListener('change', (e) => {
    if (e.matches && !document.fullscreenElement) app?.scrollIntoView({ block: 'center' });
  });

  const starEl = document.querySelector<HTMLElement>('[data-stars]');
  if (!starEl) return;
  fetch('https://api.github.com/repos/Manickavasagan-26/mega-chad-chaos')
    .then((r) => (r.ok ? r.json() : null))
    .then((repo: { stargazers_count?: number } | null) => {
      if (typeof repo?.stargazers_count !== 'number') return;
      starEl.textContent = repo.stargazers_count.toLocaleString();
      starEl.hidden = false;
    })
    .catch(() => {
      // star count is cosmetic
    });
}

void boot();
