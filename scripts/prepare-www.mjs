import fs from 'node:fs';
import path from 'node:path';

const SRC = 'web', OUT = 'www';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(SRC, OUT, { recursive: true });

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');

try {
  const url = 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap';
  const res = await fetch(url, { headers: { 'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' } });
  if (res.ok) {
    let css = await res.text();
    fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
    const urls = [...new Set([...css.matchAll(/url\((https:\/\/[^)]+)\)/g)].map(m => m[1]))];
    let i = 0;
    for (const u of urls) {
      const name = 'nunito-' + (i++) + '.woff2';
      const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
      fs.writeFileSync(path.join(OUT, 'fonts', name), buf);
      css = css.split(u).join('fonts/' + name);
    }
    fs.writeFileSync(path.join(OUT, 'fonts', 'nunito.css'), css);
    html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>/g, '<link rel="stylesheet" href="fonts/nunito.css">');
    html = html.replace(/<link[^>]+fonts\.gstatic\.com[^>]*>/g, '');
    console.log('shrift vlozhen:', urls.length);
  }
} catch (e) {
  console.log('shrift ne skachan, ostaetsya CDN');
}

if (!html.includes('native-bridge.js')) {
  const pub = process.env.PUBLIC_URL || '';
  html = html.replace('</body>',
    `<script>window.SB_PUBLIC_URL=${JSON.stringify(pub)};</script>\n<script src="native-bridge.js"></script>\n</body>`);
}

fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('www gotov');
