import fs from 'node:fs';
import sharp from 'sharp';

const site = JSON.parse(fs.readFileSync('src/data/site.json', 'utf8'));
const siteHost = new URL(site.siteUrl).host;
const width = 1200;
const height = 630;

const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0.6">
      <stop offset="0" stop-color="#06332b" stop-opacity="0.96"/>
      <stop offset="0.58" stop-color="#0b4a3f" stop-opacity="0.88"/>
      <stop offset="1" stop-color="#0b4a3f" stop-opacity="0.30"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8fe0cd"/>
      <stop offset="1" stop-color="#129a7c"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#shade)"/>
  <rect x="0" y="0" width="14" height="${height}" fill="url(#accent)"/>
  <g transform="translate(78 62)">
    <rect x="0" y="0" width="46" height="46" rx="13" fill="#06332b" stroke="#8fe0cd" stroke-opacity="0.6" stroke-width="2"/>
    <path d="M28 8 14.5 28h9.6L21.2 42 36 23.5h-9.7L28 8Z" fill="#8fe0cd"/>
    <text x="60" y="22" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="25" font-weight="800" letter-spacing="3" fill="#ffffff">OLITER</text>
    <text x="61" y="39" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="9.5" font-weight="700" letter-spacing="3.4" fill="#8fe0cd">ENERGY TECHNOLOGY</text>
  </g>
  <text x="78" y="200" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="18" font-weight="700" letter-spacing="3.2" fill="#8fe0cd">ENERGY STORAGE AND BATTERIES</text>
  <text x="78" y="276" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="60" font-weight="800" fill="#ffffff">Energy storage built for</text>
  <text x="78" y="344" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="60" font-weight="800" fill="#ffffff">the zero-carbon factory.</text>
  <text x="80" y="400" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" fill="#d9ebe5">LiFePO4 storage and batteries from 5.12 kWh to 2 MWh.</text>
  <g font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="700" fill="#ffffff">
    <rect x="80" y="448" width="160" height="44" rx="22" fill="#129a7c"/>
    <text x="160" y="476" text-anchor="middle">Since ${site.foundedYear}</text>
    <rect x="256" y="448" width="196" height="44" rx="22" fill="#ffffff" fill-opacity="0.12" stroke="#ffffff" stroke-opacity="0.25"/>
    <text x="354" y="476" text-anchor="middle">12 core models</text>
    <rect x="468" y="448" width="214" height="44" rx="22" fill="#ffffff" fill-opacity="0.12" stroke="#ffffff" stroke-opacity="0.25"/>
    <text x="575" y="476" text-anchor="middle">50,000 m2 production base</text>
  </g>
  <text x="80" y="566" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="20" font-weight="600" fill="#a9c9bf">${siteHost}</text>
</svg>`);

await sharp('public/images/hero-storage-site.jpg')
  .resize(width, height, { fit: 'cover', position: 'attention' })
  .composite([{ input: overlay, top: 0, left: 0 }])
  .png({ compressionLevel: 9 })
  .toFile('public/images/og-default.png');

console.log('public/images/og-default.png 1200x630 generated');
