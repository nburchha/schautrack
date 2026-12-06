// One-off helper: derives the installable-PWA icon set from public/logo.png.
// Run from client/: `node scripts/generate-icons.mjs`. The output is committed,
// so this is not part of the build. logo.png is a full-bleed square with the
// mark inside the central ~60 %, which is exactly what a maskable icon needs
// (Android crops to a circle/squircle), so the "maskable" file is the same art.
// `sharp` is not a direct dependency (package.json pins it via `overrides`),
// it resolves from the transitive install.
import { copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public');
const source = path.join(publicDir, 'logo.png');

for (const size of [192, 512]) {
  await sharp(source)
    .resize(size, size)
    .flatten({ background: '#070d1a' })
    .png({ compressionLevel: 9 })
    .toFile(path.join(publicDir, `icon-${size}.png`));
}
await copyFile(path.join(publicDir, 'icon-512.png'), path.join(publicDir, 'icon-maskable-512.png'));
await sharp(source)
  .resize(180, 180)
  .flatten({ background: '#070d1a' })
  .png({ compressionLevel: 9 })
  .toFile(path.join(publicDir, 'apple-touch-icon.png'));
console.log('icons written to', publicDir);
