/**
 * Scans public/ for raster and SVG images and writes src/data/image-manifest.json
 * with the intrinsic width/height of every asset. Components read this manifest
 * to emit explicit width/height attributes (CLS-safe) even after images are
 * swapped by the admin tool. Runs automatically in `prebuild`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const outFile = path.join(root, 'src', 'data', 'image-manifest.json');

const EXTS = new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif']);

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (EXTS.has(path.extname(entry.name).toLowerCase())) acc.push(full);
  }
  return acc;
}

function svgDimensions(file) {
  const text = fs.readFileSync(file, 'utf8');
  const tag = text.match(/<svg\b[^>]*>/i)?.[0] ?? '';
  const read = (name) => {
    const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']\\s*([0-9.]+)(px)?\\s*["']`, 'i'));
    return m ? Number(m[1]) : null;
  };
  let width = read('width');
  let height = read('height');
  if ((!width || !height) && /\bviewBox\s*=/.test(tag)) {
    const vb = tag.match(/viewBox\s*=\s*["']\s*([-0-9.]+)[ ,]+([-0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)\s*["']/i);
    if (vb) {
      width = width ?? Number(vb[3]);
      height = height ?? Number(vb[4]);
    }
  }
  return { width: Math.round(width ?? 0), height: Math.round(height ?? 0) };
}

const manifest = {};
const files = fs.existsSync(pub) ? walk(pub).sort() : [];
for (const file of files) {
  const rel = '/' + path.relative(pub, file).split(path.sep).join('/');
  const bytes = fs.statSync(file).size;
  let width = 0;
  let height = 0;
  if (path.extname(file).toLowerCase() === '.svg') {
    ({ width, height } = svgDimensions(file));
  } else {
    const meta = await sharp(file).metadata();
    width = meta.width ?? 0;
    height = meta.height ?? 0;
  }
  manifest[rel] = { width, height, bytes };
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`image-manifest: ${Object.keys(manifest).length} assets -> src/data/image-manifest.json`);
