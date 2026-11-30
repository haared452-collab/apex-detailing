import { copyFileSync, cpSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = realpathSync(fileURLToPath(new URL('.', import.meta.url)));
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const name of ['index.html', 'style.css', 'config.js', 'studio.js']) {
  copyFileSync(join(root, name), join(dist, name));
}
cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
console.log('APEX production build is ready in dist/.');
