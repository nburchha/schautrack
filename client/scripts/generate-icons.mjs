// One-off helper: derives the whole icon set from public/logo.svg (a full-bleed
// square; the mark sits inside the central ~60 %, which is what a maskable icon
// needs because Android crops to a circle/squircle).
// Run from client/: `node scripts/generate-icons.mjs`. The output is committed,
// so this is not part of the build. `sharp` is not a direct dependency
// (package.json pins it via `overrides`), it resolves from the transitive install.
import { copyFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public');
const svg = await readFile(path.join(publicDir, 'logo.svg'));
const render = (size) => sharp(svg, { density: Math.ceil((72 * size) / 512) * 2 }).resize(size, size);

for (const size of [192, 512]) {
  await render(size).png({ compressionLevel: 9 }).toFile(path.join(publicDir, `icon-${size}.png`));
}
await copyFile(path.join(publicDir, 'icon-512.png'), path.join(publicDir, 'icon-maskable-512.png'));
await render(180).png({ compressionLevel: 9 }).toFile(path.join(publicDir, 'apple-touch-icon.png'));
await render(32).png().toFile(path.join(publicDir, 'favicon-32.png'));
await render(16).png().toFile(path.join(publicDir, 'favicon-16.png'));
await render(512).png({ compressionLevel: 9 }).toFile(path.join(publicDir, 'logo.png'));
await render(128).webp({ quality: 92 }).toFile(path.join(publicDir, 'logo-128.webp'));
console.log('icons written to', publicDir);
