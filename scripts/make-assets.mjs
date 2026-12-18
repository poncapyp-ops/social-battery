import fs from 'node:fs';
import sharp from 'sharp';

fs.mkdirSync('assets', { recursive: true });

const svg = (size, bg, scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#8b7cff"/><stop offset="1" stop-color="#2dd4bf"/></linearGradient></defs>
  ${bg ? '<rect width="1024" height="1024" fill="#0f172a"/>' : ''}
  <g transform="translate(512 512) scale(${scale})">
    <rect x="-250" y="-145" width="450" height="290" rx="66" fill="none" stroke="#34d399" stroke-width="40"/>
    <rect x="216" y="-58" width="54" height="116" rx="24" fill="#34d399"/>
    <path d="M 40 -110 L -95 25 L -15 25 L -45 115 L 95 -25 L 15 -25 Z" fill="url(#b)"/>
  </g></svg>`;

await sharp(Buffer.from(svg(1024, true, 0.92))).png().toFile('assets/icon-only.png');
await sharp(Buffer.from(svg(1024, false, 0.62))).png().toFile('assets/icon-foreground.png');
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#0f172a' } }).png().toFile('assets/icon-background.png');
await sharp(Buffer.from(svg(2732, true, 0.55))).png().toFile('assets/splash.png');
await sharp(Buffer.from(svg(2732, true, 0.55))).png().toFile('assets/splash-dark.png');

console.log('ikonki gotovy');
