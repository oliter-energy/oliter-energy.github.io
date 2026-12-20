import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// One-off asset pipeline. Source photos live outside the repository; point
// OLITER_RESEARCH_DIR at them when re-running (defaults to ../research beside the site).
const SITE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const research = process.env.OLITER_RESEARCH_DIR || path.resolve(SITE_ROOT, '..', 'research');
fs.mkdirSync('public/images/products', { recursive: true });

// 1. Oliter wordmark: crop the Latin "OLITER" part from the official logo.
const logoSrc = path.join(research, 'oliter-logo.png');
const logoMeta = await sharp(logoSrc).metadata();
const cropW = Math.round((logoMeta.width ?? 9301) * 0.676);
await sharp(logoSrc)
  .extract({ left: 0, top: 0, width: cropW, height: logoMeta.height ?? 1051 })
  .resize({ height: 112 })
  .png({ compressionLevel: 9 })
  .toFile('public/images/logo.png');
console.log('logo.png', (await sharp('public/images/logo.png').metadata()).width, 112);

// 2. Hero: clean aerial photo of the Oliter factory with rooftop solar (no watermark).
await sharp(path.join(research, 'oliter-img/1792722955022-76326388.png'))
  .resize(1600, 900, { fit: 'cover', position: 'attention' })
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile('public/images/hero-storage-site.jpg');

// 3. About: clean front-gate photo of the Oliter campus (no watermark).
await sharp(path.join(research, 'oliter-img/1794364227475-984291033.png'))
  .resize(1200, 800, { fit: 'cover', position: 'attention' })
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile('public/images/about-factory.jpg');

// 4. New clean studio renders generated in the same visual family as the existing set.
const gen = path.join(research, 'gen');
const jobs = [
  ['prod-dropin-24b.png', 'public/images/products/drop-in-25-6v-100ah.jpg'],
  ['prod-emo-pack.png', 'public/images/products/e-motorcycle-battery.jpg'],
  ['prod-ev-pack.png', 'public/images/products/standard-battery-pack.jpg'],
];
for (const [src, dest] of jobs) {
  await sharp(path.join(gen, src))
    .resize(1200, 900, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(dest);
  console.log(dest, `${(fs.statSync(dest).size / 1024).toFixed(0)} KB`);
}
