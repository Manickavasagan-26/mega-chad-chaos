// Standalone web build: plain static site, no server. Deploys to Vercel and GitHub Pages as is.
// base './' keeps every URL relative, so the same build works at / and at /mega-chad-chaos/.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('./src/client', import.meta.url)),
  publicDir: fileURLToPath(new URL('./public', import.meta.url)),
  base: './',
  server: { port: 5173, open: true },
  preview: { port: 4173, open: true },
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    sourcemap: false,
  },
});
