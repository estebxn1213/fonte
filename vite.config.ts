import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vite';
// `npm run preview` serves the build with the same security headers as production
const headers = Object.fromEntries((JSON.parse(readFileSync(join(import.meta.dirname, 'vercel.json'), 'utf8')).headers[0].headers as { key: string; value: string }[]).map(h => [h.key, h.value]));
export default defineConfig({
  cacheDir: join(tmpdir(), 'fonte-vite'),
  optimizeDeps: { include: ['three', 'three/examples/jsm/environments/RoomEnvironment.js', 'meshoptimizer'] },
  preview: { headers },
  build: { target: 'es2022', rollupOptions: { input: { main: 'index.html' }, output: { manualChunks: (id: string) => id.includes('node_modules/three') ? 'three' : undefined } } },
  worker: { format: 'es' },
});
