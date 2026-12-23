import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vite';
// `npm run preview` serves the build with the same security headers as production
const headers = Object.fromEntries((JSON.parse(readFileSync(join(import.meta.dirname, 'vercel.json'), 'utf8')).headers[0].headers as { key: string; value: string }[]).map(h => [h.key, h.value]));
// browsers keep the bodies for a day: the address carries a fingerprint, so a new sculpture shows at once
const print = createHash('sha256'); const at = (p: string) => join(import.meta.dirname, p);
for (const s of ['male.glb', 'female.glb', ...readdirSync(at('public/models/head')).sort().map(f => `head/${f}`)]) print.update(readFileSync(at(`public/models/${s}`)));
process.env.VITE_BODY = print.digest('hex').slice(0, 10);
// the face detector runs in the browser: its two small networks are served by our own site
mkdirSync(at('public/face'), { recursive: true }); for (const f of ['blazeface.json', 'blazeface.bin', 'facemesh.json', 'facemesh.bin']) copyFileSync(at(`node_modules/@vladmandic/human/models/${f}`), at(`public/face/${f}`));
export default defineConfig({
  cacheDir: join(tmpdir(), 'fonte-vite'),
  optimizeDeps: { include: ['three', 'three/examples/jsm/environments/RoomEnvironment.js', 'meshoptimizer', '@vladmandic/human'] },
  preview: { headers },
  build: { target: 'es2022', rollupOptions: { input: { main: 'index.html' }, output: { manualChunks: (id: string) => id.includes('node_modules/three') ? 'three' : undefined } } },
  worker: { format: 'es' },
});
