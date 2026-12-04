import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const standalone = join(root, '.next', 'standalone');
if (!existsSync(standalone)) {
  console.log('standalone output not found; skipping');
  process.exit(0);
}
const staticSrc = join(root, '.next', 'static');
const staticDest = join(standalone, '.next', 'static');
if (existsSync(staticSrc)) {
  mkdirSync(join(standalone, '.next'), { recursive: true });
  cpSync(staticSrc, staticDest, { recursive: true });
}
const publicSrc = join(root, 'public');
if (existsSync(publicSrc)) {
  cpSync(publicSrc, join(standalone, 'public'), { recursive: true });
}
console.log('standalone static + public prepared');
