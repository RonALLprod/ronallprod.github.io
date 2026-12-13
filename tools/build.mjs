import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const S = new Function('window', fs.readFileSync(R + '/config/site-config.js', 'utf8') + ';return window.SITE')({});
const cat = JSON.parse(fs.readFileSync(R + '/data/catalog.json', 'utf8'));
const BUILD = 'V100.0';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const live = cat.beats.filter(b => b.visibility === 'public' && b.active !== false);

fs.writeFileSync(R + '/data/beats.public.json', JSON.stringify({ beats: live }));
const bd = R + '/beats';
fs.mkdirSync(bd, { recursive: true });
for (const d of fs.readdirSync(bd)) {
  if (!live.some(b => b.slug === d)) fs.rmSync(path.join(bd, d), { recursive: true, force: true });
}

for (const b of live) {
  const url = `${S.url}/beats/${b.slug}/`;
  const img = `${S.url}/${b.cover}`;
  const target = `../../index.html?beat=${encodeURIComponent(b.slug)}`;
  const canonical = `${S.url}/?beat=${encodeURIComponent(b.slug)}`;
  const title = `${b.name}${b.type ? ' · ' + b.type : ''} | ${S.brand.name}`;
  const desc = `${b.name}${b.type ? ' — ' + b.type : ''}${b.genre ? ' (' + b.genre + ')' : ''}.${b.bpm ? ' ' + b.bpm + ' BPM.' : ''}${b.key ? ' ' + b.key + '.' : ''} Escucha el preview y elige tu licencia en la tienda de ${S.brand.name}.`;
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="music.song"><meta property="og:site_name" content="${esc(S.brand.name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="1200">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${img}">
<meta http-equiv="refresh" content="0;url=${target}">
<script>location.replace(${JSON.stringify(target)})</script></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#050505;color:#fff;font:15px system-ui">
<p>Abriendo <a style="color:#fff" href="${target}">${esc(b.name)}</a> en RONALL PROD…</p>
</body></html>`;
  const dir = path.join(bd, b.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(R + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${S.url}/</loc><lastmod>${today}</lastmod></url>\n${live.map(b => `<url><loc>${S.url}/beats/${b.slug}/</loc><lastmod>${b.created || today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(R + '/robots.txt', `User-agent: *\nAllow: /\nDisallow: /private.html\nDisallow: /panel.html\nSitemap: ${S.url}/sitemap.xml\n`);
console.log(`OK · ${live.length} beat(s) redirigen a la app completa:`, live.map(b => `${S.url}/beats/${b.slug}/`).join('\n  '));
