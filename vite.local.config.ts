// Local preview: runs the game in a normal browser without Reddit/Devvit.
// The client falls back to localStorage when /api is unavailable.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./src/client', import.meta.url));
const publicDir = fileURLToPath(new URL('./public', import.meta.url));

export default defineConfig({
  root,
  publicDir,
  server: {
    port: 5173,
    open: '/game.html',
  },
  preview: {
    port: 4173,
    open: '/game.html',
  },
  build: {
    outDir: fileURLToPath(new URL('./dist/local', import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        game: fileURLToPath(new URL('./src/client/game.html', import.meta.url)),
      },
    },
  },
});
