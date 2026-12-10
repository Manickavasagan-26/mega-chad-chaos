// Standalone web build: plain static site, no server. Deploys to Vercel and GitHub Pages as is.
// base './' keeps every URL relative, so the same build works at / and at /mega-chad-chaos/.
import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const outDir = fileURLToPath(new URL('./dist', import.meta.url));
const swTemplate = fileURLToPath(new URL('./src/sw/sw.js', import.meta.url));

/** Files the service worker never stores on the device. */
const SKIP = new Set(['sw.js', 'robots.txt', 'sitemap.xml', '.nojekyll']);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/**
 * After the build, write dist/sw.js with a { path: contentHash } map of every file.
 * The worker uses it to keep unchanged files on the device across deploys and to
 * re-download only the files whose content changed.
 */
function serviceWorker(): Plugin {
  return {
    name: 'mcc-service-worker',
    apply: 'build',
    closeBundle() {
      const manifest: Record<string, string> = {};
      for (const file of walk(outDir)) {
        const path = relative(outDir, file).split(sep).join('/');
        if (SKIP.has(path)) continue;
        manifest[path] = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 10);
      }
      const version = createHash('sha1').update(JSON.stringify(manifest)).digest('hex').slice(0, 10);
      const code = readFileSync(swTemplate, 'utf8')
        .replace('__MANIFEST__', JSON.stringify(manifest))
        .replace('__VERSION__', version);
      writeFileSync(join(outDir, 'sw.js'), code);
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('./src/client', import.meta.url)),
  publicDir: fileURLToPath(new URL('./public', import.meta.url)),
  base: './',
  plugins: [serviceWorker()],
  server: { port: 5173, open: true },
  preview: { port: 4173, open: true },
  build: {
    outDir,
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    sourcemap: false,
  },
});
